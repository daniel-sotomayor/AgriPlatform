import asyncio
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query
import httpx

from app.schemas.crop_health import HistoryMeta, HistoryResponse, NdvPoint
from app.services import ndvi as ndvi_mod
from app.services import stac
from app.services.cache import TTLCache

logger = logging.getLogger(__name__)

router = APIRouter()
cache = TTLCache(default_ttl=12 * 3600.0)


def _empty(reason: str) -> dict:
    return {
        "data": [],
        "meta": {
            "source": "sentinel-2",
            "scene_count": 0,
            "reason": reason,
            "cached": False,
            "computed_at": datetime.now(timezone.utc).isoformat(),
        },
    }


def _build_history(bbox_raw: str, days: int, max_scenes: int, max_cloud: float) -> dict:
    bbox = ndvi_mod.parse_bbox(bbox_raw)
    scenes = stac.search_scenes(bbox, days=days, max_cloud=max_cloud)
    if not scenes:
        logger.info("[crop-health] sin escenas sin nubes para %s", bbox_raw)
        return _empty("sin_escenas_sin_nubes")

    points = ndvi_mod.compute_history(scenes, bbox, max_scenes)
    if not points:
        return _empty("sin_pixeles_validos")

    last = points[-1]
    return {
        "data": [
            NdvPoint(date=p["date"], ndvi=p["ndvi"], ndwi=p["ndwi"]).model_dump()
            for p in points
        ],
        "meta": {
            "source": "sentinel-2",
            "scene_count": len(points),
            "scene_date": last["date"],
            "cloud_cover": last["cloud"],
            "reason": None,
            "cached": False,
            "computed_at": datetime.now(timezone.utc).isoformat(),
        },
    }


async def _history_with_cache(bbox: str, days: int, max_scenes: int, max_cloud: float) -> dict:
    try:
        ndvi_mod.parse_bbox(bbox)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    key = f"{bbox}|{days}|{max_scenes}|{max_cloud}"
    cached = cache.get(key)
    if cached is not None:
        cached = {**cached, "meta": {**cached["meta"], "cached": True}}
        return cached

    async with cache.lock(key):
        cached = cache.get(key)
        if cached is not None:
            return {**cached, "meta": {**cached["meta"], "cached": True}}
        try:
            payload = await asyncio.to_thread(_build_history, bbox, days, max_scenes, max_cloud)
        except httpx.HTTPError as e:  # STAC caído o timeout
            logger.warning("[crop-health] STAC no disponible: %s", e)
            raise HTTPException(status_code=502, detail="Catálogo STAC no disponible")
        cache.set(key, payload)
        return payload


@router.get("/history", response_model=HistoryResponse)
async def history(
    bbox: str = Query(..., description="minx,miny,maxx,maxy en WGS84"),
    days: int = Query(60, ge=7, le=120, description="Ventana de búsqueda en días"),
    max_scenes: int = Query(6, ge=1, le=10, description="Máximo de escenas a procesar"),
    max_cloud: float = Query(30.0, ge=0, le=100, description="Nube máxima (%)"),
):
    """Serie NDVI/NDWI real de Sentinel-2 para el bbox de una parcela."""
    return await _history_with_cache(bbox, days, max_scenes, max_cloud)


@router.get("/latest", response_model=HistoryResponse)
async def latest(
    bbox: str = Query(..., description="minx,miny,maxx,maxy en WGS84"),
    days: int = Query(45, ge=7, le=120),
    max_cloud: float = Query(30.0, ge=0, le=100),
):
    """Última escena con NDVI/NDWI de la parcela."""
    return await _history_with_cache(bbox, days, 1, max_cloud)
