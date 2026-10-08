from fastapi import APIRouter, Query, HTTPException
from typing import List, Optional
from datetime import date

from app.schemas.irrigation import (
    ET0Request,
    ET0Response,
    EtcRequest,
    EtcResponse,
    IrrigationScheduleRequest,
    IrrigationScheduleResponse,
    SoilWaterBalanceRequest,
    SoilWaterBalanceResponse,
    CropKcResponse,
)
from app.services.fao56 import FAO56Service, get_crop_kc, CROP_KC_DATABASE
from app.services.irrigation_engine import IrrigationEngine
from app.services.cache import CacheService

router = APIRouter()
fao56 = FAO56Service()
irrigation_engine = IrrigationEngine()
cache = CacheService()


@router.get("/crops", response_model=List[CropKcResponse])
async def list_crops():
    """List all available crops with their Kc values."""
    crops = []
    for crop_id, crop_data in CROP_KC_DATABASE.items():
        crops.append(CropKcResponse(
            crop_id=crop_id,
            name=crop_data["name"],
            kc_initial=crop_data["kc_initial"],
            kc_mid=crop_data["kc_mid"],
            kc_late=crop_data["kc_late"],
            cycle_days=crop_data["cycle_days"],
        ))
    return crops


@router.get("/crops/{crop_id}/kc")
async def get_crop_coefficient(
    crop_id: str,
    day_of_cycle: Optional[int] = Query(None, ge=1, description="Day in growth cycle"),
):
    """Get crop coefficient (Kc) for a specific crop and growth stage."""
    try:
        return get_crop_kc(crop_id, day_of_cycle)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/et0", response_model=ET0Response)
async def calculate_et0(request: ET0Request):
    """
    Calculate FAO-56 Penman-Monteith reference evapotranspiration (ET0).

    This is the core calculation for the irrigation module.
    """
    cache_key = f"et0:{request.temperature}:{request.humidity}:{request.solar_radiation}:{request.wind_speed}"
    try:
        result, cached = await cache.get_or_set(
            cache_key,
            lambda: _compute_et0(request),
            ttl_seconds=3600,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"ET0 calculation error: {str(e)}")
    return ET0Response(**result, cached=cached)


async def _compute_et0(request: ET0Request) -> dict:
    return fao56.calculate_et0(
        temperature=request.temperature,
        humidity=request.humidity,
        solar_radiation=request.solar_radiation,
        wind_speed=request.wind_speed,
        wind_height=request.wind_height,
        altitude_m=request.altitude_m,
        temperature_max=request.temperature_max,
        temperature_min=request.temperature_min,
    )


@router.post("/etc", response_model=EtcResponse)
async def calculate_etc(request: EtcRequest):
    """
    Calculate crop evapotranspiration (ETc).

    ETc = Kc * ET0 (single crop coefficient)
    """
    try:
        result = fao56.calculate_etc(
            et0=request.et0,
            kc=request.kc,
            ke=request.ke,
        )
        return EtcResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"ETc calculation error: {str(e)}")


@router.post("/irrigation/schedule", response_model=IrrigationScheduleResponse)
async def generate_irrigation_schedule(request: IrrigationScheduleRequest):
    """
    Generate irrigation schedule based on ETc forecast and weather predictions.

    This is the main product of the water module - tells the farmer
    exactly when and how much to irrigate.
    """
    cache_key = f"schedule:{request.crop_id}:{len(request.etc_daily)}"
    try:
        result, cached = await cache.get_or_set(
            cache_key,
            lambda: _compute_schedule(request),
            ttl_seconds=1800,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Schedule generation error: {str(e)}")
    return IrrigationScheduleResponse(**result, cached=cached)


async def _compute_schedule(request: IrrigationScheduleRequest) -> dict:
    return irrigation_engine.generate_irrigation_schedule(
        etc_daily=request.etc_daily,
        rainfall_forecast=request.rainfall_forecast,
        field_capacity=request.field_capacity,
        wilting_point=request.wilting_point,
        current_moisture=request.current_moisture,
        root_depth_m=request.root_depth_m,
        irrigation_method=request.irrigation_method,
        crop_id=request.crop_id,
    )


@router.post("/irrigation/water-balance", response_model=SoilWaterBalanceResponse)
async def calculate_water_balance(request: SoilWaterBalanceRequest):
    """
    Calculate soil water balance for a specific parcel.

    Shows current soil moisture status and irrigation recommendation.
    """
    try:
        result = irrigation_engine.soil_water_balance(
            field_capacity=request.field_capacity,
            wilting_point=request.wilting_point,
            current_moisture=request.current_moisture,
            etc_mm=request.etc_mm,
            rainfall_mm=request.rainfall_mm,
            irrigation_mm=request.irrigation_mm,
            root_depth_m=request.root_depth_m,
        )
        return SoilWaterBalanceResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Water balance error: {str(e)}")


@router.get("/irrigation/volume")
async def calculate_irrigation_volume(
    gir_mm: float = Query(..., description="Gross irrigation requirement in mm"),
):
    """Convert irrigation depth to volume per hectare."""
    return irrigation_engine.water_volume_per_hectare(gir_mm)


@router.get("/irrigation/efficiency")
async def get_irrigation_efficiencies():
    """Get application efficiencies for different irrigation methods."""
    return irrigation_engine.IRRIGATION_EFFICIENCY
