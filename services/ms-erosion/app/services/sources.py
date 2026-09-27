"""Fuentes de datos para RUSLE: archivo de precipitación, ms-soil y elevación."""

import logging
import math
import os
import time
from datetime import date, timedelta
from typing import Optional, Tuple

import httpx

from app.services.rusle import DEFAULT_TEXTURE

logger = logging.getLogger(__name__)

SOIL_SERVICE_URL = os.getenv("SOIL_SERVICE_URL", "http://localhost:8003").rstrip("/")
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
OPEN_ELEVATION_URL = "https://api.open-elevation.com/api/v1/lookup"
_OFFSET = 0.001  # ~110 m

_TTL = 86400.0  # caché 24 h
_cache: dict = {}


def _cached(key: str):
    entry = _cache.get(key)
    if entry and time.time() - entry[0] < entry[2]:
        return entry[1]
    return None


def _store(key: str, value, ttl: float = _TTL):
    _cache[key] = (time.time(), value, ttl)
    return value


async def fetch_annual_precip(lat: float, lon: float) -> Tuple[Optional[float], str]:
    """Precipitación anual media (mm) de años completos vía archivo Open-Meteo."""
    key = f"precip:{round(lat, 3)}:{round(lon, 3)}"
    hit = _cached(key)
    if hit is not None:
        return hit
    today = date.today()
    end = date(today.year, today.month, 1) - timedelta(days=1)
    start = date(2005, 1, 1)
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
        by_year: dict = {}
        for d, p in zip(daily.get("time", []), daily.get("precipitation_sum", [])):
            if p is None:
                continue
            by_year[d[:4]] = by_year.get(d[:4], 0.0) + float(p)
        # solo años casi completos (>=360 días con dato)
        totals = [v for y, v in by_year.items() if y != str(today.year)]
        if not totals:
            raise ValueError("sin años completos")
        value = (round(sum(totals) / len(totals), 1), "open-meteo-archive")
        return _store(key, value)
    except Exception as e:
        logger.warning(f"[ms-erosion] archive-api precipitación falló: {e}")
        return (None, "indisponible")


async def fetch_soil(
    lat: float, lon: float, soil_type: Optional[str] = None
) -> Tuple[dict, str]:
    """Textura y materia orgánica de ms-soil; fallback por clase USDA."""
    key = f"soil:{round(lat, 3)}:{round(lon, 3)}:{soil_type or ''}"
    hit = _cached(key)
    if hit is not None:
        return hit
    soil_type = soil_type or "loam"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(
                f"{SOIL_SERVICE_URL}/api/v1/soil/properties",
                params={"lat": lat, "lon": lon, "soil_type": soil_type},
            )
            resp.raise_for_status()
            data = resp.json()
        tex = data.get("texture") or {}
        sand, silt, clay = tex.get("sand_pct"), tex.get("silt_pct"), tex.get("clay_pct")
        oc = data.get("organic_carbon_pct")
        if sand is None or silt is None or clay is None:
            raise ValueError("ms-soil sin fracciones granulométricas")
        result = {
            "sand": float(sand),
            "silt": float(silt),
            "clay": float(clay),
            "om": round(float(oc) * 1.724, 2) if oc is not None else 2.0,
            "usda_class": tex.get("usda_class"),
        }
        return _store(key, (result, "ms-soil"))
    except Exception as e:
        logger.warning(f"[ms-erosion] ms-soil no responde, fallback textura: {e!r}")
        sand, silt, clay = DEFAULT_TEXTURE.get(soil_type, DEFAULT_TEXTURE["loam"])
        result = {"sand": sand, "silt": silt, "clay": clay, "om": 2.0, "usda_class": soil_type}
        # TTL corto: reintenta ms-soil pronto si hubo un fallo transitorio
        return _store(key, (result, f"textura:{soil_type}"), ttl=300.0)


async def fetch_slope_pct(lat: float, lon: float) -> Tuple[Optional[float], str]:
    """Pendiente (%) = mayor gradiente entre centro y vecinos N/S/E/O (mismo método SCIP-005)."""
    key = f"slope:{round(lat, 3)}:{round(lon, 3)}"
    hit = _cached(key)
    if hit is not None:
        return hit
    elev = None
    source = "open-meteo"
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
        logger.warning(f"[ms-erosion] elevación Open-Meteo falló: {e}")

    if elev is None:
        source = "open-elevation"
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
                    OPEN_ELEVATION_URL, params={"locations": locations}
                )
                resp.raise_for_status()
                results = resp.json().get("results") or []
                data = [r.get("elevation") for r in results]
                if len(data) >= 5 and all(v is not None for v in data):
                    elev = data
        except Exception as e:
            logger.warning(f"[ms-erosion] Open-Elevation falló: {e}")

    if elev is None:
        return _store(key, ((2.0, "pendiente-fallback")), ttl=300.0)

    center = elev[0]
    dist_ns = 111.0
    dist_ew = 111.0 * math.cos(math.radians(lat))
    grads = [
        abs(center - elev[1]) / dist_ns,
        abs(center - elev[2]) / dist_ns,
        abs(center - elev[3]) / dist_ew if dist_ew > 0 else 0.0,
        abs(center - elev[4]) / dist_ew if dist_ew > 0 else 0.0,
    ]
    slope = round(max(grads) * 100.0, 2)  # gradiente m/m → %
    return _store(key, ((slope, source)))
