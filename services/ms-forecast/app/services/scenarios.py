"""Proyecciones climáticas CMIP6 (Open-Meteo Climate API, sin API key).

Compara normales del período reciente con la proyección ~2040 usando el
modelo "best match" del Climate API (CMIP6 downscaling).
"""

import logging
import time
from typing import Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

CLIMATE_API_URL = "https://climate-api.open-meteo.com/v1/climate"
BASELINE = ("2015-01-01", "2024-12-31")
FUTURE = ("2036-01-01", "2045-12-31")

_TTL = 86400.0  # caché 24 h
_cache: dict = {}


async def _fetch_normals(lat: float, lon: float, start: str, end: str) -> Optional[dict]:
    key = f"{round(lat, 3)}:{round(lon, 3)}:{start[:4]}"
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < _TTL:
        return hit[1]
    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            resp = await client.get(
                CLIMATE_API_URL,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "start_date": start,
                    "end_date": end,
                    "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum",
                },
            )
            resp.raise_for_status()
            data = resp.json()
        daily = data.get("daily", {})
        tmax = [v for v in daily.get("temperature_2m_max", []) if v is not None]
        tmin = [v for v in daily.get("temperature_2m_min", []) if v is not None]
        pr = [v for v in daily.get("precipitation_sum", []) if v is not None]
        if not tmax or not tmin or not pr:
            raise ValueError("respuesta CMIP6 incompleta")
        result = {
            "period": f"{start[:4]}-{end[:4]}",
            "tmax_mean_c": round(sum(tmax) / len(tmax), 2),
            "tmin_mean_c": round(sum(tmin) / len(tmin), 2),
            "precip_annual_mm": round(sum(pr) / (len(pr) / 365.25), 0),
        }
        _cache[key] = (time.time(), result)
        return result
    except Exception as e:
        logger.warning(f"[ms-forecast] Climate API falló ({start}-{end}): {e}")
        return None


async def get_scenarios(lat: float, lon: float) -> Optional[dict]:
    """Normales 2015-2024 vs proyección 2036-2045 (≈2040) con deltas."""
    baseline = await _fetch_normals(lat, lon, *BASELINE)
    future = await _fetch_normals(lat, lon, *FUTURE)
    if baseline is None or future is None:
        return None
    return {
        "baseline": baseline,
        "future": future,
        "delta": {
            "tmax_c": round(future["tmax_mean_c"] - baseline["tmax_mean_c"], 2),
            "tmin_c": round(future["tmin_mean_c"] - baseline["tmin_mean_c"], 2),
            "precip_annual_mm": round(future["precip_annual_mm"] - baseline["precip_annual_mm"], 0),
            "precip_pct": round(
                (future["precip_annual_mm"] - baseline["precip_annual_mm"])
                / baseline["precip_annual_mm"]
                * 100,
                1,
            )
            if baseline["precip_annual_mm"]
            else None,
        },
        "source": "cmip6_best_match",
    }
