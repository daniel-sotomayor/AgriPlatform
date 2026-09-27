import logging
import os

import httpx
from fastapi import APIRouter, HTTPException, Query

from app.schemas.forecast import (
    GddResponse,
    ScenariosResponse,
    SpiCurrent,
    SpiPoint,
    SpiResponse,
)
from app.services.gdd import compute_gdd
from app.services.scenarios import get_scenarios
from app.services.sources import fetch_precip_history
from app.services.spi import compute_spi, label_for_spi

logger = logging.getLogger(__name__)
router = APIRouter()

CLIMATE_SERVICE_URL = os.getenv("CLIMATE_SERVICE_URL", "http://localhost:8001").rstrip("/")


@router.get("/spi", response_model=SpiResponse)
async def spi(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    scale: int = Query(1, ge=1, le=12, description="Escala en meses (SPI-1, SPI-3...)"),
    months: int = Query(24, ge=3, le=60, description="Meses de historia a devolver"),
):
    """SPI mensual calculado del archivo histórico de Open-Meteo (gamma MLE por mes)."""
    data = await fetch_precip_history(lat, lon)
    if data is None:
        raise HTTPException(status_code=502, detail="Archivo histórico de precipitación no disponible")
    dates, precip = data
    series = compute_spi(dates, precip, scale=scale, months=months)
    if not series:
        raise HTTPException(status_code=502, detail="Serie insuficiente para calcular SPI")

    last = series[-1]
    current = SpiCurrent(spi=last["spi"], label=label_for_spi(last["spi"]))
    return SpiResponse(
        latitude=lat,
        longitude=lon,
        scale=scale,
        months=months,
        series=[SpiPoint(**p) for p in series],
        current=current,
    )


@router.get("/gdd", response_model=GddResponse)
async def gdd(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    base: float = Query(10.0, ge=0, le=30, description="Base térmica (°C)"),
):
    """Grados-día de los próximos 7 días usando el pronóstico de ms-climate."""
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(
                f"{CLIMATE_SERVICE_URL}/api/v1/weather/forecast",
                params={"lat": lat, "lon": lon, "days": 7},
            )
            resp.raise_for_status()
            payload = resp.json()
    except Exception as e:
        logger.warning(f"[ms-forecast] ms-climate no responde: {e}")
        raise HTTPException(status_code=502, detail="Pronóstico no disponible (ms-climate)")

    days = compute_gdd(payload.get("forecasts", []), base=base)
    if not days:
        raise HTTPException(status_code=502, detail="Pronóstico vacío")
    return GddResponse(
        latitude=lat,
        longitude=lon,
        base=base,
        days=days,
        accumulated=days[-1]["accumulated"],
        source=payload.get("source") or "ms-climate",
    )


@router.get("/scenarios", response_model=ScenariosResponse)
async def scenarios(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    """Anomalía climática ≈2040 vs 2015-2024 (CMIP6 best match, Open-Meteo Climate API)."""
    out = await get_scenarios(lat, lon)
    if out is None:
        raise HTTPException(status_code=502, detail="Proyecciones CMIP6 no disponibles")
    return ScenariosResponse(latitude=lat, longitude=lon, **out)
