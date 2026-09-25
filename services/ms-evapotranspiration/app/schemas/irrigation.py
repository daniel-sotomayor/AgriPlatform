from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date


class ET0Request(BaseModel):
    """Request for ET0 calculation."""
    temperature: float = Field(..., description="Mean daily air temperature (°C)")
    humidity: float = Field(..., description="Mean daily relative humidity (%)")
    solar_radiation: float = Field(..., description="Solar radiation (MJ/m2/day)")
    wind_speed: float = Field(..., description="Wind speed at measurement height (m/s)")
    wind_height: float = Field(10.0, description="Height of wind measurement (m)")
    altitude_m: float = Field(0.0, description="Station altitude (m)")
    temperature_max: Optional[float] = Field(None, description="Maximum temperature (°C)")
    temperature_min: Optional[float] = Field(None, description="Minimum temperature (°C)")


class ET0Response(BaseModel):
    """Response for ET0 calculation."""
    et0_mm_day: float
    inputs: dict
    intermediate: dict
    method: str
    cached: bool = False


class EtcRequest(BaseModel):
    """Request for ETc calculation."""
    et0: float = Field(..., description="Reference evapotranspiration (mm/day)")
    kc: float = Field(..., description="Crop coefficient")
    ke: float = Field(1.0, description="Evaporation coefficient")


class EtcResponse(BaseModel):
    """Response for ETc calculation."""
    etc_mm_day: float
    et0_mm_day: float
    kc: float
    ke: float
    method: str


class IrrigationScheduleRequest(BaseModel):
    """Request for irrigation schedule generation."""
    crop_id: str = Field(..., description="Crop identifier")
    etc_daily: List[float] = Field(..., description="Daily ETc values (mm/day)")
    rainfall_forecast: List[float] = Field(..., description="Forecasted rainfall (mm/day)")
    field_capacity: float = Field(..., description="Field capacity (%)")
    wilting_point: float = Field(..., description="Wilting point (%)")
    current_moisture: float = Field(..., description="Current soil moisture (%)")
    root_depth_m: float = Field(1.0, description="Root zone depth (m)")
    irrigation_method: str = Field("drip", description="Irrigation method")


class ScheduleDay(BaseModel):
    """Single day irrigation recommendation."""
    day: int
    etc_mm: float
    rainfall_mm: float
    soil_moisture_mm: float
    depletion_mm: float
    irrigation_needed: bool
    irrigation_mm: float
    irrigation_liters_ha: float


class ScheduleSummary(BaseModel):
    """Irrigation schedule summary."""
    total_days: int
    irrigation_days: int
    total_etc_mm: float
    total_rainfall_mm: float
    total_irrigation_mm: float
    total_irrigation_m3_ha: float
    total_irrigation_liters_ha: float
    application_efficiency: float
    irrigation_method: str


class IrrigationScheduleResponse(BaseModel):
    """Response for irrigation schedule."""
    schedule: List[ScheduleDay]
    summary: ScheduleSummary
    cached: bool = False


class SoilWaterBalanceRequest(BaseModel):
    """Request for soil water balance calculation."""
    field_capacity: float = Field(..., description="Field capacity (%)")
    wilting_point: float = Field(..., description="Wilting point (%)")
    current_moisture: float = Field(..., description="Current soil moisture (%)")
    etc_mm: float = Field(..., description="Crop evapotranspiration (mm)")
    rainfall_mm: float = Field(0, description="Rainfall (mm)")
    irrigation_mm: float = Field(0, description="Irrigation applied (mm)")
    root_depth_m: float = Field(1.0, description="Root zone depth (m)")


class SoilWaterBalanceResponse(BaseModel):
    """Response for soil water balance."""
    current_moisture_mm: float
    new_moisture_mm: float
    field_capacity_mm: float
    wilting_point_mm: float
    depletion_mm: float
    available_water_mm: float
    rainfall_mm: float
    irrigation_mm: float
    etc_mm: float
    stress_factor: float
    irrigation_needed: bool


class CropKcResponse(BaseModel):
    """Crop coefficient information."""
    crop_id: str
    name: str
    kc_initial: float
    kc_mid: float
    kc_late: float
    cycle_days: int
