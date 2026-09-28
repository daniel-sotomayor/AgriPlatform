from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class RusleFactors(BaseModel):
    R: float = Field(..., description="Erosividad lluvia (MJ·mm·ha⁻¹·h⁻¹·año⁻¹)")
    K: float = Field(..., description="Erodabilidad suelo (t·ha·h·ha⁻¹·MJ⁻¹·mm⁻¹)")
    LS: float = Field(..., description="Factor topográfico")
    C: float = Field(..., description="Cobertura/manejo")
    P: float = Field(..., description="Prácticas de conservación")


class RusleInputs(BaseModel):
    slope_pct: Optional[float] = None
    length_m: float = 10.0
    annual_precip_mm: Optional[float] = None
    sand_pct: Optional[float] = None
    silt_pct: Optional[float] = None
    clay_pct: Optional[float] = None
    organic_matter_pct: Optional[float] = None
    crop_id: Optional[str] = None
    practice: str = "none"


class RusleResponse(BaseModel):
    latitude: float
    longitude: float
    factors: RusleFactors
    soil_loss_t_ha_yr: float
    classification: str
    tolerable_t_ha_yr: float
    inputs: RusleInputs
    recommendations: List[str]
    sources: Dict[str, str]
    cached: bool = False


class CapabilityResponse(BaseModel):
    latitude: float
    longitude: float
    land_capability_class: str = Field(..., description="Clase USDA I–VIII")
    subclasses: List[str] = Field(..., description="Limitaciones: e=erosión, s=suelo, c=clima")
    soil_loss_t_ha_yr: float
    tolerable_t_ha_yr: float
    slope_pct: Optional[float] = None
    annual_precip_mm: Optional[float] = None
    permitted_uses: str
    measures: List[str] = Field(..., description="2.1 medidas prácticas de conservación")
    limitations: List[str] = Field(..., description="2.4 limitantes y condiciones de manejo")
    factors: RusleFactors
    sources: Dict[str, str]
    cached: bool = False


class HealthResponse(BaseModel):
    status: str
    agent: str
    service: str
