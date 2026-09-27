from typing import List, Optional

from pydantic import BaseModel, Field


class SpiPoint(BaseModel):
    month: str
    precip_mm: float
    spi: Optional[float] = None


class SpiCurrent(BaseModel):
    spi: Optional[float] = None
    label: str


class SpiResponse(BaseModel):
    latitude: float
    longitude: float
    scale: int
    months: int
    series: List[SpiPoint]
    current: SpiCurrent
    source: str = "open-meteo-archive"
    cached: bool = False


class GddDay(BaseModel):
    date: str
    tmax: float
    tmin: float
    gdd: float
    accumulated: float


class GddResponse(BaseModel):
    latitude: float
    longitude: float
    base: float
    days: List[GddDay]
    accumulated: float
    source: str = "ms-climate"
    cached: bool = False


class PeriodStats(BaseModel):
    period: str
    tmax_mean_c: float
    tmin_mean_c: float
    precip_annual_mm: float


class ScenarioDelta(BaseModel):
    tmax_c: float
    tmin_c: float
    precip_annual_mm: float
    precip_pct: Optional[float] = None


class ScenariosResponse(BaseModel):
    latitude: float
    longitude: float
    baseline: PeriodStats
    future: PeriodStats
    delta: ScenarioDelta
    source: str = "cmip6_best_match"
    cached: bool = False
