"""Clientes a servicios reales con fallback documentado.

- Suelo  → ms-soil (SoilGrids)          fallback: pedotransfer (textura declarada)
- Clima  → ms-climate (Open-Meteo)      fallback: neutro 70
- Pendiente → API de elevación Open-Meteo (5 puntos: centro + N/S/E/O)
              fallback: neutro 70
"""

import logging
import math
import os
import time
from typing import Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

SOIL_SERVICE_URL = os.getenv("SOIL_SERVICE_URL", "http://localhost:8003").rstrip("/")
CLIMATE_SERVICE_URL = os.getenv("CLIMATE_SERVICE_URL", "http://localhost:8001").rstrip("/")
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"

_OFFSET = 0.001  # ~110 m
_TTL = 600.0  # caché 10 min por punto

_cache: dict[str, Tuple[float, tuple]] = {}


def _cached(key: str):
    entry = _cache.get(key)
    if entry and time.time() - entry[0] < _TTL:
        return entry[1]
    return None


def _store(key: str, value: tuple):
    _cache[key] = (time.time(), value)


def _key(prefix: str, lat: float, lon: float) -> str:
    return f"{prefix}:{round(lat, 3)}:{round(lon, 3)}"


async def fetch_soil(lat: float, lon: float, soil_type: Optional[str]) -> Tuple[Optional[dict], str]:
    """Propiedades reales de suelo desde ms-soil. Fallback: (None, 'pedotransfer')."""
    key = _key("soil", lat, lon)
    hit = _cached(key)
    if hit is not None:
        return hit
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(
                f"{SOIL_SERVICE_URL}/api/v1/soil/properties",
                params={"lat": lat, "lon": lon, "soil_type": soil_type or "loam"},
            )
            resp.raise_for_status()
            value = (resp.json(), "ms-soil")
    except Exception as e:
        logger.warning(f"[ms-planning] ms-soil no responde: {e}")
        value = (None, "pedotransfer")
    _store(key, value)
    return value


async def fetch_climate(lat: float, lon: float) -> Tuple[Optional[dict], str]:
    """Clima actual desde ms-climate. Fallback: (None, 'fallback')."""
    key = _key("clim", lat, lon)
    hit = _cached(key)
    if hit is not None:
        return hit
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(
                f"{CLIMATE_SERVICE_URL}/api/v1/weather/current",
                params={"lat": lat, "lon": lon},
            )
            resp.raise_for_status()
            value = (resp.json().get("current"), "ms-climate")
    except Exception as e:
        logger.warning(f"[ms-planning] ms-climate no responde: {e}")
        value = (None, "fallback")
    _store(key, value)
    return value


async def fetch_slope(lat: float, lon: float) -> Tuple[Optional[float], str]:
    """Pendiente real (%) = mayor gradiente entre centro y vecinos N/S/E/O.

    Elevación: API de Open-Meteo (5 puntos en una llamada); si falla (p.ej. 429
    por IP compartida en Render) → Open-Elevation. Fallback final: (None, 'neutro').
    """
    key = _key("slope", lat, lon)
    hit = _cached(key)
    if hit is not None:
        return hit
    elev = None
    source_label = "open-meteo"
    try:
        lats = f"{lat},{lat + _OFFSET},{lat - _OFFSET},{lat},{lat}"
        lons = f"{lon},{lon},{lon},{lon + _OFFSET},{lon - _OFFSET}"
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.get(ELEVATION_URL, params={"latitude": lats, "longitude": lons})
            resp.raise_for_status()
            data = resp.json().get("elevation") or []
            if len(data) >= 5:
                elev = data
    except Exception as e:
        logger.warning(f"[ms-planning] API de elevación Open-Meteo no responde: {e}")

    if elev is None:
        # Respaldo: Open-Elevation (mismo orden de puntos: centro, N, S, E, O)
        source_label = "open-elevation"
        locations = "|".join(
            [
                f"{lat},{lon}",
                f"{lat + _OFFSET},{lon}",
                f"{lat - _OFFSET},{lon}",
                f"{lat},{lon + _OFFSET}",
                f"{lat},{lon - _OFFSET}",
            ]
        )
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get(
                    "https://api.open-elevation.com/api/v1/lookup",
                    params={"locations": locations},
                )
                resp.raise_for_status()
                results = resp.json().get("results") or []
                data = [r.get("elevation") for r in results]
                if len(data) >= 5 and all(v is not None for v in data):
                    elev = data
        except Exception as e:
            logger.warning(f"[ms-planning] Open-Elevation no responde: {e}")

    if elev is None:
        value = (None, "neutro")
    else:
        center = elev[0]
        dist_ns = 111.0  # metros por 0.001° de latitud
        dist_ew = 111.0 * math.cos(math.radians(lat))
        grads = [
            abs(center - elev[1]) / dist_ns,
            abs(center - elev[2]) / dist_ns,
            abs(center - elev[3]) / dist_ew if dist_ew > 0 else 0.0,
            abs(center - elev[4]) / dist_ew if dist_ew > 0 else 0.0,
        ]
        value = (round(max(grads) * 100, 2), source_label)
    _store(key, value)
    return value
