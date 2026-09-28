from typing import Dict, List, Optional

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


class NicheCrop(BaseModel):
    """Aptitud de un cultivo (5.5)."""

    crop_id: str
    name: str
    tmean_c: float
    tmean_min: float
    tmean_max: float
    precip_mm: float
    precip_min: float
    precip_max: float
    score: int
    classification: str
    notes: List[str]


class NicheResponse(BaseModel):
    """5.5 — Aptitud agroclimática de10 cultivos, ordenada por score."""

    latitude: float
    longitude: float
    annual_tmean_c: float
    annual_precip_mm: float
    crops: List[NicheCrop]
    method: str
    sources: Dict[str, str]


class MonthlyPoint(BaseModel):
    """Punto del pronóstico mensual (3.1): basis indica la fuente."""

    month: int
    calendar_month: int
    label: str
    precip_mm: float
    tmean_c: float
    tmax_c: float
    tmin_c: float
    basis: str


class MonthlyForecastResponse(BaseModel):
    """3.1/3.2 — Serie mensual a12 meses: short (1–2), medium (3–6), long (7–12)."""

    latitude: float
    longitude: float
    short: List[MonthlyPoint]
    medium: List[MonthlyPoint]
    long: List[MonthlyPoint]
    sources: Dict[str, str]
