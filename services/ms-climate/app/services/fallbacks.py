"""Respaldos cuando Open-Meteo no está disponible (p.ej. 429 por IP compartida).

- current  → NASA POWER (dato diario con retraso de 1-2 días)
- forecast → met.no Locationforecast 2.0 (serie horaria ~48-90 h agregada a días)
"""

import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

logger = logging.getLogger(__name__)

METNO_URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact"
METNO_USER_AGENT = "AgriPlatform/1.0 (https://github.com/daniel-sotomayor/AgriPlatform)"
DEFAULT_UTC_OFFSET = -5  # Colombia (America/Bogota)


def nasa_current_from_daily(lat: float, lon: float, daily: Dict[str, Any], date_label: str) -> Dict[str, Any]:
    """Convierte el dato diario de NASA POWER al shape 'current' de WeatherResponse."""
    temp = daily.get("temperature_2m")
    if temp is None:
        raise ValueError(f"NASA POWER sin datos para {date_label}")
    mj = daily.get("solar_radiation") or 0.0
    return {
        "latitude": lat,
        "longitude": lon,
        "current": {
            "temperature_2m": temp,
            "humidity_2m": daily.get("humidity_2m") or 0,
            "precipitation_mm": daily.get("precipitation_mm") or 0,
            "solar_radiation": mj / 0.0864,  # MJ/m²/día → W/m² (equivalente diario)
            "wind_speed_2m": daily.get("wind_speed_2m") or 0,
            "wind_direction": None,
            "soil_temperature_6cm": None,
        },
        "source": f"nasa_power ({date_label})",
    }


def _precip_mm(entry: Dict[str, Any]) -> float:
    """Precipitación horaria estimada de una entrada de met.no."""
    data = entry.get("data", {})
    for key, hours in (("next_1_hours", 1), ("next_6_hours", 6), ("next_12_hours", 12)):
        block = data.get(key)
        if block:
            amount = block.get("details", {}).get("precipitation_amount")
            if amount is not None:
                return amount / hours
    return 0.0


def parse_metno_forecast(
    timeseries: List[Dict[str, Any]],
    days: int,
    utc_offset_hours: int = DEFAULT_UTC_OFFSET,
) -> List[Dict[str, Any]]:
    """Agrega la serie horaria de met.no a días calendario (hora local)."""
    buckets: Dict[str, Dict[str, Any]] = {}

    for entry in timeseries:
        instant = entry.get("data", {}).get("instant", {}).get("details", {})
        temp = instant.get("air_temperature")
        if temp is None:
            continue
        t_utc = datetime.fromisoformat(entry["time"].replace("Z", "+00:00"))
        local = t_utc + timedelta(hours=utc_offset_hours)
        key = local.date().isoformat()
        b = buckets.setdefault(
            key,
            {"temps": [], "humidity": [], "wind": [], "precip": 0.0, "wet_hours": 0, "hours": 0},
        )
        b["temps"].append(temp)
        if instant.get("relative_humidity") is not None:
            b["humidity"].append(instant["relative_humidity"])
        if instant.get("wind_speed") is not None:
            b["wind"].append(instant["wind_speed"])
        p = _precip_mm(entry)
        b["precip"] += p
        b["hours"] += 1
        if p > 0.2:
            b["wet_hours"] += 1

    forecasts: List[Dict[str, Any]] = []
    for date_str in sorted(buckets.keys()):
        b = buckets[date_str]
        if b["hours"] < 4:  # ignorar días casi vacíos al final de la serie
            continue
        precip = round(b["precip"], 1)
        forecasts.append(
            {
                "date": date_str,
                "temperature_max": round(max(b["temps"]), 1),
                "temperature_min": round(min(b["temps"]), 1),
                "precipitation_probability": round(b["wet_hours"] / b["hours"] * 100),
                "precipitation_mm": precip,
                "humidity": round(sum(b["humidity"]) / len(b["humidity"])) if b["humidity"] else 0,
                "wind_speed": round(max(b["wind"]), 1) if b["wind"] else 0,
            }
        )
        if len(forecasts) >= days:
            break

    return forecasts
