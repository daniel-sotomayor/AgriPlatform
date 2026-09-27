import httpx
import logging
from datetime import date
from typing import Dict, Any

logger = logging.getLogger(__name__)

NASA_POWER_BASE_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"

_NO_DATA = -999.0


def _clean(value):
    """NASA POWER marca días sin dato con -999; devolver None en ese caso."""
    if value is None or value == _NO_DATA:
        return None
    return value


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
                "temperature_2m": _clean(properties.get("T2M", {}).get(date_key)),
                "humidity_2m": _clean(properties.get("RH2M", {}).get(date_key)),
                "solar_radiation": _clean(properties.get("ALLSKY_SFC_SW_DWN", {}).get(date_key)),
                "wind_speed_2m": _clean(properties.get("WS2M", {}).get(date_key)),
                "precipitation_mm": _clean(properties.get("PRECTOTCORR", {}).get(date_key)),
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
                temp = _clean(properties.get("T2M", {}).get(d))
                if temp is None:
                    continue  # día sin datos (retraso de NASA POWER)
                result.append({
                    "date": f"{d[:4]}-{d[4:6]}-{d[6:8]}",
                    "temperature_2m": temp,
                    "humidity_2m": _clean(properties.get("RH2M", {}).get(d)) or 0,
                    "solar_radiation_wm2": _clean(properties.get("ALLSKY_SFC_SW_DWN", {}).get(d)) or 0,
                    "wind_speed_2m": _clean(properties.get("WS2M", {}).get(d)) or 0,
                    "precipitation_mm": _clean(properties.get("PRECTOTCORR", {}).get(d)) or 0,
                })

            return {"latitude": lat, "longitude": lon, "data": result}
        except httpx.HTTPError as e:
            logger.error(f"NASA POWER API error: {e}")
            raise
