"""Cliente al archivo histórico de Open-Meteo (host distinto del limitado api.open-meteo.com)."""

import logging
import time
from datetime import date, timedelta
from typing import List, Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"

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
