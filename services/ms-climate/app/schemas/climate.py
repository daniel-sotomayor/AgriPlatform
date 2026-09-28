from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date, datetime


class WeatherData(BaseModel):
    temperature_2m: float = Field(..., description="Temperature at 2m in Celsius")
    humidity_2m: float = Field(..., description="Relative humidity at 2m in %")
    precipitation_mm: float = Field(0, description="Precipitation in mm")
    solar_radiation: float = Field(0, description="Solar radiation in MJ/m2/day")
    wind_speed_2m: float = Field(0, description="Wind speed at 2m in m/s")
    wind_direction: Optional[float] = Field(None, description="Wind direction in degrees")
    soil_temperature_6cm: Optional[float] = Field(None, description="Soil temperature at 6cm")


class DailyWeather(BaseModel):
    date: str
    weather: WeatherData


class WeatherResponse(BaseModel):
    latitude: float
    longitude: float
    current: WeatherData
    source: str = "open-meteo"
    cached: bool = False
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class ForecastDay(BaseModel):
    date: str
    temperature_max: float
    temperature_min: float
    precipitation_probability: float
    precipitation_mm: float
    humidity: float
    wind_speed: float


class ForecastResponse(BaseModel):
    latitude: float
    longitude: float
    forecasts: List[ForecastDay]
    source: str = "open-meteo"
    cached: bool = False
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class HistoricalDay(BaseModel):
    date: str
    temperature_2m: float
    humidity_2m: float
    precipitation_mm: float
    solar_radiation_wm2: float
    wind_speed_2m: float


class HistoricalResponse(BaseModel):
    latitude: float
    longitude: float
    data: List[HistoricalDay]
    source: str = "nasa_power"
    cached: bool = False
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class SoilMoistureDay(BaseModel):
    """4.4 - Humedad volumétrica diaria promedio por capa (%)."""
    date: str
    sm_0_1cm_pct: Optional[float] = None
    sm_1_3cm_pct: Optional[float] = None
    sm_3_9cm_pct: Optional[float] = None


class SoilMoistureResponse(BaseModel):
    latitude: float
    longitude: float
    current_pct: Optional[float] = None
    current_time: Optional[str] = None
    days: List[SoilMoistureDay]
    source: str = "open-meteo"
    cached: bool = False
