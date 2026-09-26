from typing import Optional
from pydantic import BaseModel


class TextureInfo(BaseModel):
    sand_pct: Optional[float] = None
    silt_pct: Optional[float] = None
    clay_pct: Optional[float] = None
    usda_class: str
    label_es: str


class PropertiesResponse(BaseModel):
    lat: float
    lon: float
    source: str
    texture: TextureInfo
    ph: Optional[float] = None
    organic_carbon_pct: Optional[float] = None
    field_capacity: float
    wilting_point: float
    available_water_mm_per_m: float


class MoistureLayer(BaseModel):
    layer: str
    moisture_pct: float


class MoistureResponse(BaseModel):
    lat: float
    lon: float
    source: str
    timestamp: Optional[str] = None
    layers: list[MoistureLayer]
    root_zone_moisture_pct: float


class BalanceResponse(BaseModel):
    lat: float
    lon: float
    soil_type: str
    usda_class: str
    label_es: str
    field_capacity: float
    wilting_point: float
    current_moisture: float
    available_water_mm_per_m: float
    deficit_mm: float
    depletion_pct: float
    status: str  # optimal | dry | critical | saturated
    kc: float
    root_depth_m: float
    sources: dict


class CropRequirementsResponse(BaseModel):
    crop_id: str
    name: str
    kc: float
    root_depth_m: float
    depletion: float
