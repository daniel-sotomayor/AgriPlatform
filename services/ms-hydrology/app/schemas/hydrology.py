from pydantic import BaseModel, Field
from typing import Dict, List, Optional
from datetime import date


class FlowStatisticsResponse(BaseModel):
    """Flow statistics response."""
    site_id: str
    site_name: Optional[str]
    count: int
    mean_cfs: float
    median_cfs: float
    std_cfs: float
    min_cfs: float
    max_cfs: float
    range_cfs: float
    coefficient_of_variation: float
    percentiles: dict
    l7q10_cfs: float


class FlowDurationResponse(BaseModel):
    """Flow duration analysis response."""
    site_id: str
    site_name: Optional[str]
    exceedance_flows: dict
    flow_duration_curve: List[dict]
    total_days: int


class FlowProjectionRequest(BaseModel):
    """Request for flow projections."""
    years_forward: int = Field(5, ge=1, le=50, description="Years to project")
    scenario: str = Field("baseline", description="Climate scenario (baseline, optimistic, pessimistic)")


class FlowProjectionResponse(BaseModel):
    """Flow projection response."""
    site_id: str
    site_name: Optional[str]
    projection_years: int
    scenario: str
    current: dict
    projected: dict
    seasonal_projections: List[dict]


class IrrigationClassificationResponse(BaseModel):
    """Irrigation classification response."""
    site_name: Optional[str]
    current_flow_cfs: float
    mean_flow_cfs: float
    ratio_to_mean: float
    status: str
    irrigation_availability: str
    restriction_level: int
    recommendation: str


class SiteInfoResponse(BaseModel):
    """Site information response."""
    site_id: str
    site_name: str
    coordinates: dict
    drainage_area_sq_mi: Optional[float]


# --- Productos del PDF: 4.5/4.6/5.4 ---

class RunoffDay(BaseModel):
    date: str
    precip_mm: float
    runoff_mm: float
    classification: str


class RunoffResponse(BaseModel):
    """4.6/5.4 - Escurrimiento superficial SCS-CN."""
    latitude: float
    longitude: float
    curve_number: float
    hydrologic_group: str
    method: str
    days: List[RunoffDay]
    max_runoff_mm: float
    total_runoff_mm: float
    recommendations: List[str]
    sources: Dict[str, str]


class BalancePeriod(BaseModel):
    precip_mm: float
    et0_mm: float
    balance_mm: float


class ReservoirBalanceResponse(BaseModel):
    """4.5 - Balance precipitación-ET0 y tendencia de nivel."""
    latitude: float
    longitude: float
    past30: BalancePeriod
    next7: BalancePeriod
    trend: str
    interpretation: str
    method: str
    sources: Dict[str, str]


class FloodRiskResponse(BaseModel):
    """5.2 — Riesgo de inundación/encharcamiento por cuadrícula + P95."""

    latitude: float
    longitude: float
    elevation_min_m: float
    elevation_max_m: float
    slope_pct: float
    p95_precip_mm: float
    wet_days_frac: float
    curve_number: float
    hydrologic_group: str
    runoff_at_p95_mm: float
    probability_pct: float
    classification: str
    interpretation: str
    recommendations: List[str]
    sources: Dict[str, str]


class RunoffModuleMonth(BaseModel):
    """Escurrimiento mensual bajo una condición de humedad del suelo (5.4)."""

    month: int
    label: str
    precip_mm: float
    runoff_i_mm: float
    runoff_ii_mm: float
    runoff_iii_mm: float


class RunoffModulesResponse(BaseModel):
    """5.4 — Módulos de escurrimiento mensuales AMC I/II/III."""

    latitude: float
    longitude: float
    soil_type: str
    hydrologic_group: str
    cn_i: float
    cn_ii: float
    cn_iii: float
    months: List[RunoffModuleMonth]
    method: str
    sources: Dict[str, str]


class FlowScenario(BaseModel):
    """Escenario de escurrimiento anual (presente o futuro)."""

    annual_precip_mm: float
    annual_runoff_mm: float
    specific_l_s_km2: float


class FutureFlowResponse(BaseModel):
    """5.6 — Caudal específico presente vs futuro (CMIP6 ≈2040)."""

    latitude: float
    longitude: float
    horizon: str
    present: FlowScenario
    future: FlowScenario
    precip_delta_pct: float
    tmax_delta_c: float
    cn: float
    method: str
    sources: Dict[str, str]
