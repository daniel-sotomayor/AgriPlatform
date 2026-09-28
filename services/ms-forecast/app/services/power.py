"""Climatología mensual NASA POWER (PRECTOTCORR, T2M).

Punto único de acceso a POWER para el Módulo 3: alimenta la aptitud de
cultivos (5.5) y el pronóstico mensual (3.1/3.2). PRECTOTCORR llega en
mm/día y se convierte a mm/mes; T2M en °C. Estática por ubicación: se
memoriza en proceso para no repetir llamadas.
"""

import asyncio
import logging
from typing import Any, Dict

import httpx

logger = logging.getLogger(__name__)

POWER_URL = "https://power.larc.nasa.gov/api/temporal/climatology/point"
MONTH_CODES = ("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC")
MONTH_LABELS = ("Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic")
MONTH_DAYS = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)

_cache: Dict[str, Dict[str, Any]] = {}


async def fetch_climatology(lat: float, lon: float) -> Dict[str, Any]:
    """Climatología mensual: meses[12], annual_precip_mm, annual_tmean_c."""
    key = f"{float(lat):.2f},{float(lon):.2f}"
    if key in _cache:
        return _cache[key]

    last_error: Exception | None = None
    payload: Dict[str, Any] | None = None
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.get(
                    POWER_URL,
                    params={
                        "parameters": "PRECTOTCORR,T2M,T2M_MAX,T2M_MIN",
                        "community": "AG",
                        "longitude": lon,
                        "latitude": lat,
                        "format": "JSON",
                    },
                )
                response.raise_for_status()
                payload = response.json()
            break
        except Exception as exc:  # noqa: BLE001 - reintentos NASA
            last_error = exc
            logger.warning("NASA POWER intento %s falló: %s", attempt + 1, exc)
            await asyncio.sleep(2.0 * (attempt + 1))
    if payload is None:
        raise RuntimeError(f"NASA POWER no responde: {last_error}")

    params = payload.get("properties", {}).get("parameter", {})
    precip_d = params.get("PRECTOTCORR", {})
    t2m = params.get("T2M", {})
    tmax_d = params.get("T2M_MAX", {})
    tmin_d = params.get("T2M_MIN", {})
    months = []
    for i, code in enumerate(MONTH_CODES):
        p_day = float(precip_d.get(code) or 0.0)
        tmean = round(float(t2m.get(code) or 0.0), 1)
        months.append(
            {
                "month": i + 1,
                "label": MONTH_LABELS[i],
                "precip_mm": round(max(p_day, 0.0) * MONTH_DAYS[i], 1),
                "tmean_c": tmean,
                "tmax_c": round(float(tmax_d.get(code) or 0.0) or (tmean + 6.0), 1),
                "tmin_c": round(float(tmin_d.get(code) or 0.0) or (tmean - 6.0), 1),
            }
        )
    result: Dict[str, Any] = {
        "latitude": lat,
        "longitude": lon,
        "months": months,
        "annual_precip_mm": round(sum(m["precip_mm"] for m in months), 1),
        "annual_tmean_c": round(sum(m["tmean_c"] for m in months) / 12.0, 1),
        "annual_tmax_c": round(sum(m["tmax_c"] for m in months) / 12.0, 1),
        "annual_tmin_c": round(sum(m["tmin_c"] for m in months) / 12.0, 1),
        "source": "nasa-power-climatology",
    }
    _cache[key] = result
    return result
