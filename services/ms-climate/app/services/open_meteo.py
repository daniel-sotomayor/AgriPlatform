import httpx
import logging
from typing import Dict, Any, List

logger = logging.getLogger(__name__)

OPEN_METEO_BASE_URL = "https://api.open-meteo.com/v1/forecast"
OPEN_METEO_HISTORICAL_URL = "https://archive-api.open-meteo.com/v1/archive"


class OpenMeteoService:
    def __init__(self):
        self.client = httpx.AsyncClient(timeout=30.0)

    async def close(self):
        await self.client.aclose()

    async def get_current_weather(self, lat: float, lon: float) -> Dict[str, Any]:
        params = {
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,precipitation,shortwave_radiation,wind_speed_10m,wind_direction_10m,soil_temperature_6cm",
            "timezone": "auto",
        }

        try:
            response = await self.client.get(OPEN_METEO_BASE_URL, params=params)
            response.raise_for_status()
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
            logger.error(f"Open-Meteo API error: {e}")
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
            response = await self.client.get(OPEN_METEO_BASE_URL, params=params)
            response.raise_for_status()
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
            logger.error(f"Open-Meteo forecast error: {e}")
            raise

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
