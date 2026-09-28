"""Cliente Open-Meteo para productos hidrológicos (4.5/4.6/5.4).

Series diarias: archivo (pasado) y pronóstico (futuro) con las mismas
variables (tmax/tmin/precipitación) para que el balance y el SCS-CN
hablen el mismo idioma. Open-Meteo con reintentos ante 429.
"""

import asyncio
import logging
from datetime import date, timedelta
from typing import Any, Dict, Optional

import httpx

logger = logging.getLogger(__name__)

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
OPEN_ELEVATION_URL = "https://api.open-elevation.com/api/v1/lookup"
POWER_URL = "https://power.larc.nasa.gov/api/temporal/climatology/point"
DAILY_VARS = "temperature_2m_max,temperature_2m_min,precipitation_sum"

MONTH_CODES = ("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC")
MONTH_LABELS = ("Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic")
MONTH_DAYS = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
_climatology_cache: Dict[str, Dict[str, Any]] = {}

_client = httpx.AsyncClient(timeout=30.0)


async def _get(url: str, params: Dict[str, Any]) -> Dict[str, Any]:
    delay = 1.5
    last: httpx.Response | None = None
    for attempt in range(3):
        response = await _client.get(url, params=params)
        last = response
        if response.status_code == 429 or response.status_code >= 500:
            if attempt < 2:
                retry_after = response.headers.get("retry-after")
                try:
                    wait = min(float(retry_after), 10.0) if retry_after else delay
                except ValueError:
                    wait = delay
                logger.warning(f"Open-Meteo HTTP {response.status_code}, reintento en {wait}s")
                await asyncio.sleep(wait)
                delay *= 2
                continue
        response.raise_for_status()
        return response.json()
    last.raise_for_status()  # pragma: no cover
    return {}  # pragma: no cover


def _parse_days(payload: Dict[str, Any]) -> list[Dict[str, Any]]:
    daily = payload.get("daily", {})
    times = daily.get("time", [])
    tmax = daily.get("temperature_2m_max", [])
    tmin = daily.get("temperature_2m_min", [])
    precip = daily.get("precipitation_sum", [])
    out = []
    for i, d in enumerate(times):
        out.append(
            {
                "date": d,
                "tmax_c": tmax[i] if i < len(tmax) and tmax[i] is not None else None,
                "tmin_c": tmin[i] if i < len(tmin) and tmin[i] is not None else None,
                "precip_mm": round(float(precip[i]), 1)
                if i < len(precip) and precip[i] is not None
                else 0.0,
            }
        )
    return out


async def fetch_archive_days(lat: float, lon: float, days: int = 30) -> list[Dict[str, Any]]:
    """Serie diaria pasada (archivo Open-Meteo)."""
    end = date.today() - timedelta(days=1)
    start = end - timedelta(days=days - 1)
    payload = await _get(
        ARCHIVE_URL,
        {
            "latitude": lat,
            "longitude": lon,
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "daily": DAILY_VARS,
            "timezone": "auto",
        },
    )
    return _parse_days(payload)


async def fetch_forecast_days(lat: float, lon: float, days: int = 7) -> list[Dict[str, Any]]:
    """Serie diaria futura (pronóstico Open-Meteo)."""
    payload = await _get(
        FORECAST_URL,
        {
            "latitude": lat,
            "longitude": lon,
            "forecast_days": days,
            "daily": DAILY_VARS,
            "timezone": "auto",
        },
    )
    return _parse_days(payload)


async def fetch_elevation_grid(lat: float, lon: float) -> list[list[float]]:
    """Cuadrícula de elevaciones 3×3 (±0.01°) para pendiente media (5.2).

    Open-Meteo primero (con reintentos); si responde 429 desde las IPs de
    Render se cae a Open-Elevation (mismo respaldo que erosión/planning).
    """
    offs = (-0.01, 0.0, 0.01)
    lats = [f"{lat + d:.4f}" for d in offs for _ in offs]
    lons = [f"{lon + d:.4f}" for _ in offs for d in offs]
    try:
        payload = await _get(
            ELEVATION_URL,
            {"latitude": ",".join(lats), "longitude": ",".join(lons)},
        )
        elev = payload.get("elevation") or []
        if len(elev) < 9:
            raise RuntimeError("respuesta de elevación incompleta")
        return [[float(elev[r * 3 + c]) for c in range(3)] for r in range(3)]
    except Exception as e:  # noqa: BLE001 - respaldo Open-Elevation
        logger.warning("Open-Meteo elevación falló (%s); probando Open-Elevation", e)

    locations = "|".join(
        f"{round(lat + da, 4)},{round(lon + db, 4)}" for da in offs for db in offs
    )
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.get(OPEN_ELEVATION_URL, params={"locations": locations})
        resp.raise_for_status()
        results = resp.json().get("results") or []
    elev = [r.get("elevation") for r in results]
    if len(elev) < 9 or any(v is None for v in elev):
        raise RuntimeError("Open-Elevation devolvió datos incompletos")
    return [[float(elev[r * 3 + c]) for c in range(3)] for r in range(3)]


async def fetch_power_climatology(lat: float, lon: float) -> Dict[str, Any]:
    """Climatología mensual NASA POWER (PRECTOTCORR mm/día → mm/mes, T2M °C).

    Estática por ubicación: se memoriza en proceso para no repetir llamadas.
    """
    key = f"{float(lat):.2f},{float(lon):.2f}"
    if key in _climatology_cache:
        return _climatology_cache[key]

    last_error: Exception | None = None
    payload: Dict[str, Any] | None = None
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.get(
                    POWER_URL,
                    params={
                        "parameters": "PRECTOTCORR,T2M",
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
    months = []
    for i, code in enumerate(MONTH_CODES):
        p_day = float(precip_d.get(code) or 0.0)
        months.append(
            {
                "month": i + 1,
                "label": MONTH_LABELS[i],
                "precip_mm": round(max(p_day, 0.0) * MONTH_DAYS[i], 1),
                "tmean_c": round(float(t2m.get(code) or 0.0), 1),
            }
        )
    annual = round(sum(m["precip_mm"] for m in months), 1)
    tmean = round(sum(m["tmean_c"] for m in months) / 12.0, 1)
    result: Dict[str, Any] = {
        "latitude": lat,
        "longitude": lon,
        "months": months,
        "annual_precip_mm": annual,
        "annual_tmean_c": tmean,
        "source": "nasa-power-climatology",
    }
    _climatology_cache[key] = result
    return result
