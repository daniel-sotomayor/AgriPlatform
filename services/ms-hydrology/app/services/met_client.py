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
DAILY_VARS = "temperature_2m_max,temperature_2m_min,precipitation_sum"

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
