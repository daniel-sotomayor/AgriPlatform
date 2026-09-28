from fastapi import APIRouter, Query, HTTPException
from typing import Optional
from datetime import date, timedelta

from app.schemas.climate import (
    WeatherResponse,
    ForecastResponse,
    HistoricalResponse,
    SoilMoistureResponse,
    WeatherData,
)
from app.services.nasa_power import NASAPowerService
from app.services.open_meteo import OpenMeteoService
from app.services.cache import CacheService

router = APIRouter()
nasa_power = NASAPowerService()
open_meteo = OpenMeteoService()
cache = CacheService()


def _to_dict(data):
    """Los servicios devuelven dicts planos (open_meteo) o modelos pydantic (nasa_power)."""
    return data.dict() if hasattr(data, "dict") else data


@router.get("/current", response_model=WeatherResponse)
async def get_current_weather(
    lat: float = Query(..., ge=-90, le=90, description="Latitude"),
    lon: float = Query(..., ge=-180, le=180, description="Longitude"),
):
    cache_key = f"weather:current:{lat}:{lon}"
    cached = await cache.get(cache_key)
    if cached:
        return WeatherResponse(**cached, cached=True)

    try:
        data = await open_meteo.get_current_weather(lat, lon)
        await cache.set(cache_key, _to_dict(data), ttl_seconds=3600)
        return WeatherResponse(**_to_dict(data), cached=False)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Error fetching weather data: {str(e)}")


@router.get("/forecast", response_model=ForecastResponse)
async def get_forecast(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    days: int = Query(7, ge=1, le=16, description="Forecast days"),
):
    cache_key = f"weather:forecast:{lat}:{lon}:{days}"
    cached = await cache.get(cache_key)
    if cached:
        return ForecastResponse(**cached, cached=True)

    try:
        data = await open_meteo.get_forecast(lat, lon, days)
        await cache.set(cache_key, _to_dict(data), ttl_seconds=1800)
        return ForecastResponse(**_to_dict(data), cached=False)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Error fetching forecast: {str(e)}")


@router.get("/historical", response_model=HistoricalResponse)
async def get_historical(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    start_date: date = Query(default=date.today() - timedelta(days=30)),
    end_date: date = Query(default=date.today()),
):
    cache_key = f"weather:historical:{lat}:{lon}:{start_date}:{end_date}"
    cached = await cache.get(cache_key)
    if cached:
        return HistoricalResponse(**cached, cached=True)

    try:
        data = await nasa_power.get_historical_data(lat, lon, start_date, end_date)
        await cache.set(cache_key, _to_dict(data), ttl_seconds=86400)
        return HistoricalResponse(**_to_dict(data), cached=False)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Error fetching historical data: {str(e)}")


@router.get("/soil-moisture", response_model=SoilMoistureResponse)
async def get_soil_moisture(
    lat: float = Query(..., ge=-90, le=90, description="Latitude"),
    lon: float = Query(..., ge=-180, le=180, description="Longitude"),
    days: int = Query(7, ge=1, le=16, description="Días de pronóstico"),
):
    """4.4 - Monitoreo de humedad superficial (capas0-1,1-3,3-9 cm)."""
    cache_key = f"weather:soil-moisture:{lat}:{lon}:{days}"
    cached = await cache.get(cache_key)
    if cached:
        return SoilMoistureResponse(**cached, cached=True)

    try:
        data = await open_meteo.get_soil_moisture(lat, lon, days)
        await cache.set(cache_key, data, ttl_seconds=10800)
        return SoilMoistureResponse(**data, cached=False)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Error fetching soil moisture: {str(e)}")


@router.get("/et0")
async def get_et0(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    date: date = Query(default=date.today()),
):
    cache_key = f"weather:et0:{lat}:{lon}:{date}"
    cached = await cache.get(cache_key)
    if cached:
        return {"et0_mm": cached["et0_mm"], "date": str(date), "cached": True}

    try:
        weather_data = await nasa_power.get_daily_data(lat, lon, date)
        requeridos = ("temperature_2m", "humidity_2m", "solar_radiation", "wind_speed_2m")
        if any(weather_data.get(k) is None for k in requeridos):
            raise HTTPException(
                status_code=502,
                detail=f"NASA POWER sin datos aún para {date} (retraso habitual de 1-2 días)",
            )
        et0 = calculate_et0_penman_monteith(weather_data)
        await cache.set(cache_key, {"et0_mm": et0}, ttl_seconds=86400)
        return {"et0_mm": et0, "date": str(date), "cached": False}
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Error calculating ET0: {str(e)}")


def calculate_et0_penman_monteith(data: dict) -> float:
    """
    FAO-56 Penman-Monteith reference evapotranspiration (ET0)
    ET0 = [0.408*Delta*(Rn-G) + gamma*(900/(T+273))*u2*(es-ea)] / [Delta+gamma*(1+0.34*u2)]
    """
    import numpy as np

    T = data.get("temperature_2m", 25.0)
    RH = data.get("humidity_2m", 60.0)
    Rn = data.get("solar_radiation", 15.0)
    u2 = data.get("wind_speed_2m", 2.0)

    Delta = 4098 * (0.6108 * np.exp(17.27 * T / (T + 237.3))) / (T + 237.3) ** 2

    gamma = 0.0665

    es = 0.6108 * np.exp(17.27 * T / (T + 237.3))
    ea = es * RH / 100

    et0 = (0.408 * Delta * Rn + gamma * (900 / (T + 273)) * u2 * (es - ea)) / (
        Delta + gamma * (1 + 0.34 * u2)
    )

    return round(max(et0, 0), 2)
