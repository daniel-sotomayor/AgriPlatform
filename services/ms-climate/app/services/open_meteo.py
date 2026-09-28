import asyncio
import logging
from datetime import date, timedelta
from typing import Any, Dict, List

import httpx

from app.services.fallbacks import (
    METNO_URL,
    METNO_USER_AGENT,
    nasa_current_from_daily,
    parse_metno_forecast,
)
from app.services.nasa_power import NASAPowerService

logger = logging.getLogger(__name__)

OPEN_METEO_BASE_URL = "https://api.open-meteo.com/v1/forecast"
OPEN_METEO_HISTORICAL_URL = "https://archive-api.open-meteo.com/v1/archive"

_nasa = NASAPowerService()


class OpenMeteoService:
    def __init__(self):
        self.client = httpx.AsyncClient(timeout=30.0)

    async def close(self):
        await self.client.aclose()

    async def _get_with_retry(self, url: str, params: Dict[str, Any]) -> httpx.Response:
        """GET con reintentos ante 429/5xx (Open-Meteo limita IPs compartidas)."""
        delay = 1.5
        last: httpx.Response | None = None
        for attempt in range(3):
            response = await self.client.get(url, params=params)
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
            return response
        last.raise_for_status()  # pragma: no cover
        return last  # pragma: no cover

    async def get_current_weather(self, lat: float, lon: float) -> Dict[str, Any]:
        params = {
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,precipitation,shortwave_radiation,wind_speed_10m,wind_direction_10m,soil_temperature_6cm",
            "timezone": "auto",
        }

        try:
            response = await self._get_with_retry(OPEN_METEO_BASE_URL, params)
            data = response.json()

            current = data.get("current", {})

            return {
                "latitude": lat,
                "longitude": lon,
                "current": {
                    "temperature_2m": current.get("temperature_2m", 0),
                    "humidity_2m": current.get("relative_humidity_2m", 0),
                    "precipitation_mm": current.get("precipitation", 0),
                    "solar_radiation": current.get("shortwave_radiation", 0) / 0.0864,
                    "wind_speed_2m": current.get("wind_speed_10m", 0) / 3.6,
                    "wind_direction": current.get("wind_direction_10m", 0),
                    "soil_temperature_6cm": current.get("soil_temperature_6cm", None),
                },
                "source": "open-meteo",
            }
        except httpx.HTTPError as e:
            logger.warning(f"Open-Meteo no disponible ({e}); fallback NASA POWER")
            today = date.today()
            for offset in (0, 1, 2, 3):  # NASA POWER puede atrasarse hasta ~3 días
                day = today - timedelta(days=offset)
                daily = await _nasa.get_daily_data(lat, lon, day)
                if daily.get("temperature_2m") is not None:
                    return nasa_current_from_daily(lat, lon, daily, str(day))
            raise

    async def get_forecast(self, lat: float, lon: float, days: int) -> Dict[str, Any]:
        params = {
            "latitude": lat,
            "longitude": lon,
            "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,relative_humidity_2m_mean,wind_speed_10m_max",
            "timezone": "auto",
            "forecast_days": days,
        }

        try:
            response = await self._get_with_retry(OPEN_METEO_BASE_URL, params)
            data = response.json()

            daily = data.get("daily", {})
            dates = daily.get("time", [])

            forecasts: List[Dict[str, Any]] = []
            for i, d in enumerate(dates):
                forecasts.append({
                    "date": d,
                    "temperature_max": daily.get("temperature_2m_max", [0])[i],
                    "temperature_min": daily.get("temperature_2m_min", [0])[i],
                    "precipitation_probability": daily.get("precipitation_probability_max", [0])[i],
                    "precipitation_mm": daily.get("precipitation_sum", [0])[i],
                    "humidity": daily.get("relative_humidity_2m_mean", [0])[i],
                    "wind_speed": daily.get("wind_speed_10m_max", [0])[i],
                })

            return {
                "latitude": lat,
                "longitude": lon,
                "forecasts": forecasts,
                "source": "open-meteo",
            }
        except httpx.HTTPError as e:
            logger.warning(f"Open-Meteo pronóstico no disponible ({e}); fallback met.no")
            resp = await self.client.get(
                METNO_URL,
                params={"lat": lat, "lon": lon},
                headers={"User-Agent": METNO_USER_AGENT},
            )
            resp.raise_for_status()
            timeseries = resp.json().get("properties", {}).get("timeseries", [])
            forecasts = parse_metno_forecast(timeseries, days)
            if not forecasts:
                raise
            return {
                "latitude": lat,
                "longitude": lon,
                "forecasts": forecasts,
                "source": "met.no",
            }

    async def get_historical(self, lat: float, lon: float, start_date: str, end_date: str) -> Dict[str, Any]:
        params = {
            "latitude": lat,
            "longitude": lon,
            "start_date": start_date,
            "end_date": end_date,
            "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",
            "timezone": "auto",
        }

        try:
            response = await self.client.get(OPEN_METEO_HISTORICAL_URL, params=params)
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            logger.error(f"Open-Meteo historical error: {e}")
            raise

    async def get_soil_moisture(self, lat: float, lon: float, days: int = 7) -> Dict[str, Any]:
        """4.4 - Humedad superficial horaria (Open-Meteo, capas0-1/1-3/3-9 cm).

        Open-Meteo solo expone soil_moisture_* en series HORARIAS; se promedia
        por día y se devuelve además el último valor horario como 'actual'.
        """
        params = {
            "latitude": lat,
            "longitude": lon,
            "hourly": "soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,soil_moisture_3_to_9cm",
            "past_days": 3,
            "forecast_days": days,
            "timezone": "auto",
        }
        response = await self._get_with_retry(OPEN_METEO_BASE_URL, params)
        data = response.json()
        hourly = data.get("hourly", {})
        times = hourly.get("time", [])
        layers = {
            "0_1": hourly.get("soil_moisture_0_to_1cm", []),
            "1_3": hourly.get("soil_moisture_1_to_3cm", []),
            "3_9": hourly.get("soil_moisture_3_to_9cm", []),
        }

        per_day: Dict[str, Dict[str, List[float]]] = {}
        for i, iso in enumerate(times):
            bucket = per_day.setdefault(iso[:10], {"0_1": [], "1_3": [], "3_9": []})
            for key, values in layers.items():
                if i < len(values) and values[i] is not None:
                    bucket[key].append(float(values[i]))

        def _avg(vals: List[float]) -> float | None:
            return round(sum(vals) / len(vals) * 100, 1) if vals else None

        out_days = [
            {
                "date": day,
                "sm_0_1cm_pct": _avg(b["0_1"]),
                "sm_1_3cm_pct": _avg(b["1_3"]),
                "sm_3_9cm_pct": _avg(b["3_9"]),
            }
            for day, b in sorted(per_day.items())
        ]

        current_pct: float | None = None
        current_time: str | None = None
        for i in range(len(times) - 1, -1, -1):
            vals = layers["0_1"]
            if i < len(vals) and vals[i] is not None:
                current_pct = round(float(vals[i]) * 100, 1)
                current_time = times[i]
                break

        return {
            "latitude": lat,
            "longitude": lon,
            "current_pct": current_pct,
            "current_time": current_time,
            "days": out_days,
            "source": "open-meteo",
        }
