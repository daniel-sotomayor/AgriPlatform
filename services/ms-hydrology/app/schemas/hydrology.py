from pydantic import BaseModel, Field
from typing import List, Optional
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
