"""Humedad de suelo real vía Open-Meteo (ERA5-Land), sin API key."""

import logging
import time

import httpx

logger = logging.getLogger(__name__)

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
_LAYERS = [
    "soil_moisture_0_to_1cm",
    "soil_moisture_1_to_3cm",
    "soil_moisture_3_to_9cm",
    "soil_moisture_9_to_27cm",
    "soil_moisture_27_to_81cm",
]
_CACHE_TTL = 3600  # 1 h


class OpenMeteoSoilClient:
    def __init__(self):
        self._cache: dict[str, tuple[float, dict]] = {}

    async def get_moisture(self, lat: float, lon: float) -> dict | None:
        key = f"{round(lat, 3)}:{round(lon, 3)}"
        hit = self._cache.get(key)
        if hit and time.time() - hit[0] < _CACHE_TTL:
            return hit[1]

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(
                    OPEN_METEO_URL,
                    params={
                        "latitude": lat,
                        "longitude": lon,
                        "current": ",".join(_LAYERS),
                    },
                )
                if resp.status_code != 200:
                    logger.warning(f"[OpenMeteo-Soil] HTTP {resp.status_code}")
                    return None
                current = resp.json().get("current", {})
        except Exception as e:
            logger.warning(f"[OpenMeteo-Soil] error: {e}")
            return None

        layers, values = [], []
        for layer in _LAYERS:
            v = current.get(layer)
            if v is None:
                continue
            pct = round(v * 100, 1)  # m³/m³ → % v/v
            layers.append({"layer": layer, "moisture_pct": pct})
            values.append(pct)

        if not values:
            return None

        # zona de raíces ≈ 3–27 cm (promedio de las capas medias)
        root_vals = [
            l["moisture_pct"]
            for l in layers
            if l["layer"] in ("soil_moisture_3_to_9cm", "soil_moisture_9_to_27cm")
        ] or values

        result = {
            "source": "open-meteo",
            "timestamp": current.get("time"),
            "layers": layers,
            "root_zone_moisture_pct": round(sum(root_vals) / len(root_vals), 1),
        }
        self._cache[key] = (time.time(), result)
        return result
