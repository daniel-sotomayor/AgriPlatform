from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class SeriesPoint(BaseModel):
    year: int
    value: float


class CountryYield(BaseModel):
    code: str
    name: str
    series: List[SeriesPoint]
    latest_year: Optional[int] = None
    latest_value: Optional[float] = None
    trend_per_year: Optional[float] = Field(
        None, description="Pendiente lineal (unidades/año)"
    )
    trend_pct_per_year: Optional[float] = Field(
        None, description="Tendencia relativa (%/año de la media)"
    )
    anomaly_z: Optional[float] = Field(
        None, description="z-score del último valor vs la serie"
    )


class YieldResponse(BaseModel):
    indicator: str
    indicator_name: str
    unit: str
    start: int
    end: int
    countries: List[CountryYield]
    source: str = "world-bank"
    cached: bool = False


class IndicatorPoint(BaseModel):
    year: int
    value: float


class CountryIndicator(BaseModel):
    code: str
    name: str
    unit: str
    series: List[IndicatorPoint]


class IndicatorsResponse(BaseModel):
    country: str
    codes: List[str]
    indicators: List[CountryIndicator]
    source: str = "world-bank"
    cached: bool = False
