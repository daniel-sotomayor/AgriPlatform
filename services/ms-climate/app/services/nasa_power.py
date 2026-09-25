import httpx
import logging
from datetime import date
from typing import Dict, Any

logger = logging.getLogger(__name__)

NASA_POWER_BASE_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"


class NASAPowerService:
    def __init__(self):
        self.client = httpx.AsyncClient(timeout=30.0)

    async def close(self):
        await self.client.aclose()

    async def get_daily_data(
        self, lat: float, lon: float, target_date: date
    ) -> Dict[str, Any]:
        params = {
            "parameters": "T2M,RH2M,ALLSKY_SFC_SW_DWN,WS2M,PRECTOTCORR",
            "community": "AG",
            "longitude": lon,
            "latitude": lat,
            "start": target_date.strftime("%Y%m%d"),
            "end": target_date.strftime("%Y%m%d"),
            "format": "JSON",
        }

        try:
            response = await self.client.get(NASA_POWER_BASE_URL, params=params)
            response.raise_for_status()
            data = response.json()

            properties = data.get("properties", {}).get("parameter", {})
            date_key = target_date.strftime("%Y%m%d")

            return {
                "temperature_2m": properties.get("T2M", {}).get(date_key, 25.0),
                "humidity_2m": properties.get("RH2M", {}).get(date_key, 60.0),
                "solar_radiation": properties.get("ALLSKY_SFC_SW_DWN", {}).get(date_key, 15.0),
                "wind_speed_2m": properties.get("WS2M", {}).get(date_key, 2.0),
                "precipitation_mm": properties.get("PRECTOTCORR", {}).get(date_key, 0.0),
            }
        except httpx.HTTPError as e:
            logger.error(f"NASA POWER API error: {e}")
            raise

    async def get_historical_data(
        self, lat: float, lon: float, start: date, end: date
    ) -> Dict[str, Any]:
        params = {
            "parameters": "T2M,RH2M,ALLSKY_SFC_SW_DWN,WS2M,PRECTOTCORR",
            "community": "AG",
            "longitude": lon,
            "latitude": lat,
            "start": start.strftime("%Y%m%d"),
            "end": end.strftime("%Y%m%d"),
            "format": "JSON",
        }

        try:
            response = await self.client.get(NASA_POWER_BASE_URL, params=params)
            response.raise_for_status()
            data = response.json()

            properties = data.get("properties", {}).get("parameter", {})
            dates = sorted(properties.get("T2M", {}).keys())

            result = []
            for d in dates:
                result.append({
                    "date": f"{d[:4]}-{d[4:6]}-{d[6:8]}",
                    "temperature_2m": properties.get("T2M", {}).get(d, 0),
                    "humidity_2m": properties.get("RH2M", {}).get(d, 0),
                    "solar_radiation_wm2": properties.get("ALLSKY_SFC_SW_DWN", {}).get(d, 0),
                    "wind_speed_2m": properties.get("WS2M", {}).get(d, 0),
                    "precipitation_mm": properties.get("PRECTOTCORR", {}).get(d, 0),
                })

            return {"data": result}
        except httpx.HTTPError as e:
            logger.error(f"NASA POWER API error: {e}")
            raise
