"""Cliente al archivo histórico de Open-Meteo (host distinto del limitado api.open-meteo.com)."""

import logging
import time
from datetime import date, timedelta
from typing import List, Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"

_TTL = 86400.0  # caché 24 h
_cache: dict = {}


async def fetch_precip_history(
    lat: float, lon: float, years: int = 21
) -> Optional[Tuple[List[str], List[Optional[float]]]]:
    """Serie diaria de precipitación de los últimos `years` años (2005 en adelante)."""
    key = f"{round(lat, 3)}:{round(lon, 3)}:{years}"
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < _TTL:
        return hit[1]

    # hasta el último mes completo (el mes en curso está a medio cargar → sesga el SPI)
    today = date.today()
    end = date(today.year, today.month, 1) - timedelta(days=1)
    start = date(2005, 1, 1)
    min_start = end - timedelta(days=int(365.25 * years))
    if min_start > start:
        start = min_start
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.get(
                ARCHIVE_URL,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "start_date": start.isoformat(),
                    "end_date": end.isoformat(),
                    "daily": "precipitation_sum",
                    "timezone": "auto",
                },
            )
            resp.raise_for_status()
            daily = resp.json().get("daily", {})
        dates = daily.get("time", [])
        precip = daily.get("precipitation_sum", [])
        if not dates:
            raise ValueError("serie vacía")
        value = (dates, precip)
        _cache[key] = (time.time(), value)
        return value
    except Exception as e:
        logger.warning(f"[ms-forecast] archive-api falló: {e}")
        return None


async def fetch_forecast_days(
    lat: float, lon: float, days: int = 16
) -> Optional[List[dict]]:
    """Pronóstico diario Open-Meteo (precipitación, tmax/tmin) para el
    tramo corto del pronóstico mensual (3.1). None si no hay servicio."""
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.get(
                FORECAST_URL,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "forecast_days": max(1, min(days, 16)),
                    "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum",
                    "timezone": "auto",
                },
            )
            resp.raise_for_status()
            daily = resp.json().get("daily", {})
        times = daily.get("time") or []
        tmax = daily.get("temperature_2m_max") or []
        tmin = daily.get("temperature_2m_min") or []
        precip = daily.get("precipitation_sum") or []
        out = []
        for i, d in enumerate(times):
            hi = float(tmax[i]) if i < len(tmax) and tmax[i] is not None else None
            lo = float(tmin[i]) if i < len(tmin) and tmin[i] is not None else None
            out.append(
                {
                    "date": d,
                    "precip_mm": round(float(precip[i]), 1) if i < len(precip) and precip[i] is not None else 0.0,
                    "tmax_c": hi,
                    "tmin_c": lo,
                    "tmean_c": round((hi + lo) / 2, 1) if hi is not None and lo is not None else None,
                }
            )
        return out or None
    except Exception as e:
        logger.warning(f"[ms-forecast] forecast-api falló: {e}")
        return None
