import logging

from fastapi import APIRouter, HTTPException, Query

from app.schemas.soil import (
    BalanceResponse,
    CropRequirementsResponse,
    MoistureResponse,
    PropertiesResponse,
)
from app.services import pedotransfer as pt
from app.services.open_meteo_soil import OpenMeteoSoilClient
from app.services.soilgrids_client import SoilGridsClient

logger = logging.getLogger(__name__)

router = APIRouter()
soilgrids = SoilGridsClient()
meteo_soil = OpenMeteoSoilClient()


def _properties_from_grids(lat: float, lon: float, grids: dict) -> dict:
    texture = pt.classify_usda(grids["sand_pct"], grids["silt_pct"], grids["clay_pct"])
    hyd = pt.hydraulics_for_texture(texture)
    awc = round((hyd["fc"] - hyd["wp"]) * 10, 1)  # mm de agua por m de suelo
    return {
        "lat": lat,
        "lon": lon,
        "source": "soilgrids",
        "texture": {
            "sand_pct": grids["sand_pct"],
            "silt_pct": grids["silt_pct"],
            "clay_pct": grids["clay_pct"],
            "usda_class": texture,
            "label_es": pt._TEXTURE_LABELS_ES[texture],
        },
        "ph": grids.get("ph"),
        "organic_carbon_pct": grids.get("organic_carbon_pct"),
        "field_capacity": hyd["fc"],
        "wilting_point": hyd["wp"],
        "available_water_mm_per_m": awc,
    }


def _properties_fallback(lat: float, lon: float, soil_type: str | None) -> dict:
    texture, hyd = pt.hydraulics_for_soil_type(soil_type)
    awc = round((hyd["fc"] - hyd["wp"]) * 10, 1)
    return {
        "lat": lat,
        "lon": lon,
        "source": "pedotransfer",
        "texture": {
            "sand_pct": None,
            "silt_pct": None,
            "clay_pct": None,
            "usda_class": texture,
            "label_es": pt._TEXTURE_LABELS_ES[texture],
        },
        "ph": None,
        "organic_carbon_pct": None,
        "field_capacity": hyd["fc"],
        "wilting_point": hyd["wp"],
        "available_water_mm_per_m": awc,
    }


async def _get_properties(lat: float, lon: float, soil_type: str | None) -> dict:
    grids = await soilgrids.get_properties(lat, lon)
    if grids:
        return _properties_from_grids(lat, lon, grids)
    return _properties_fallback(lat, lon, soil_type)


async def _get_properties_fast(lat: float, lon: float, soil_type: str | None) -> dict:
    """Sin bloquear: usa SoilGrids solo si está cacheado y recalienta en background."""
    grids = soilgrids.get_cached(lat, lon)
    if grids:
        return _properties_from_grids(lat, lon, grids)
    soilgrids.warm(lat, lon)
    return _properties_fallback(lat, lon, soil_type)


@router.get("/soil/properties", response_model=PropertiesResponse)
async def get_properties(
    lat: float = Query(..., description="Latitud"),
    lon: float = Query(..., description="Longitud"),
    soil_type: str | None = Query(None, description="Tipo de suelo de la parcela (fallback)"),
):
    """Textura USDA, pH y materia orgánica (SoilGrids; fallback pedotransfer)."""
    return await _get_properties(lat, lon, soil_type)


@router.get("/soil/moisture", response_model=MoistureResponse)
async def get_moisture(
    lat: float = Query(...),
    lon: float = Query(...),
):
    """Humedad de suelo por capas (Open-Meteo/ERA5-Land, datos reales)."""
    data = await meteo_soil.get_moisture(lat, lon)
    if not data:
        raise HTTPException(status_code=503, detail="Fuente de humedad no disponible")
    return {"lat": lat, "lon": lon, **data}


@router.get("/soil/balance", response_model=BalanceResponse)
async def get_balance(
    lat: float = Query(...),
    lon: float = Query(...),
    soil_type: str | None = Query(None, description="Tipo de suelo declarado en la parcela"),
    crop_id: str | None = Query(None, description="Cultivo (maiz, papa, tomate...)"),
):
    """Balance hídrico del suelo: FC, WP, humedad actual, déficit y estado."""
    props = await _get_properties_fast(lat, lon, soil_type)
    fc, wp = props["field_capacity"], props["wilting_point"]

    moisture_source = "estimated"
    current = round((fc + wp) / 2, 1)
    data = await meteo_soil.get_moisture(lat, lon)
    if data:
        current = data["root_zone_moisture_pct"]
        moisture_source = "open-meteo"

    crop = pt.crop_requirements(crop_id or "maiz")
    root_m = crop["root_depth_m"]
    taw_mm = max(0.0, (fc - wp)) * 10 * root_m  # mm en la profundidad de raíz
    deficit_mm = max(0.0, (fc - current)) * 10 * root_m
    span = max(0.1, fc - wp)
    depletion_pct = round(min(100.0, max(0.0, (fc - current) / span * 100)), 1)

    if current >= fc:
        status = "saturated"
    elif current <= wp:
        status = "critical"
    elif depletion_pct >= crop["depletion"] * 100:
        status = "dry"
    else:
        status = "optimal"

    return {
        "lat": lat,
        "lon": lon,
        "soil_type": soil_type or props["texture"]["usda_class"],
        "usda_class": props["texture"]["usda_class"],
        "label_es": props["texture"]["label_es"],
        "field_capacity": fc,
        "wilting_point": wp,
        "current_moisture": current,
        "available_water_mm_per_m": round(taw_mm, 1),
        "deficit_mm": round(deficit_mm, 1),
        "depletion_pct": depletion_pct,
        "status": status,
        "kc": crop["kc"],
        "root_depth_m": root_m,
        "sources": {"properties": props["source"], "moisture": moisture_source},
    }


@router.get("/soil/crops/{crop_id}/requirements", response_model=CropRequirementsResponse)
async def get_crop_requirements(crop_id: str):
    """Requisitos FAO-56 del cultivo (Kc, profundidad de raíz, agotamiento)."""
    crop = pt.crop_requirements(crop_id)
    return {"crop_id": crop_id, **crop}
