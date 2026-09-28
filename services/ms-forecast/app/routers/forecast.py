import logging
import os

import httpx
from fastapi import APIRouter, HTTPException, Query

from app.schemas.forecast import (
    GddResponse,
    MonthlyForecastResponse,
    MonthlyPoint,
    NicheCrop,
    NicheResponse,
    ScenariosResponse,
    SpiCurrent,
    SpiPoint,
    SpiResponse,
)
from app.services.gdd import compute_gdd
from app.services.monthly import build_monthly
from app.services.niche import evaluate_niche
from app.services.power import fetch_climatology
from app.services.scenarios import get_scenarios
from app.services.sources import fetch_forecast_days, fetch_precip_history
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


@router.get("/niche", response_model=NicheResponse)
async def niche(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    limit: int = Query(10, ge=1, le=10, description="Cultivos a devolver (ordenados)"),
):
    """5.5 — Aptitud agroclimática: climatología NASA POWER vs rangos de10
    cultivos; score 0–100 (≥80 Muy adecuado, ≥60 Adecuado, ≥40 Limitado)."""
    try:
        clim = await fetch_climatology(lat, lon)
    except Exception as e:  # noqa: BLE001 - degradar con 502 claro
        raise HTTPException(status_code=502, detail=f"Sin climatología NASA POWER: {e}")

    crops = [NicheCrop(**c) for c in evaluate_niche(clim, limit=limit)]
    return NicheResponse(
        latitude=lat,
        longitude=lon,
        annual_tmean_c=float(clim.get("annual_tmean_c") or 0.0),
        annual_precip_mm=float(clim.get("annual_precip_mm") or 0.0),
        crops=crops,
        method="Score = promedio(temp, lluvia) sobre rangos indicativos por cultivo",
        sources={
            "climatologia": "nasa-power-climatology",
            "rangos": "FAO-rangos-indicativos",
        },
    )


@router.get("/monthly", response_model=MonthlyForecastResponse)
async def monthly(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    """3.1/3.2 — Pronóstico mensual a12 meses: corto con previsión real
    (Open-Meteo ≤16 días) + climatología, medio con climatología y largo
    con deltas CMIP6 ≈2040 (NASA POWER)."""
    try:
        clim = await fetch_climatology(lat, lon)
    except Exception as e:  # noqa: BLE001 - sin POWER no hay producto
        raise HTTPException(status_code=502, detail=f"Sin climatología NASA POWER: {e}")

    fc_days = None
    try:
        fc_days = await fetch_forecast_days(lat, lon, 16)
    except Exception as e:  # noqa: BLE001 - degradar a climatología
        logger.warning("Previsión diaria no disponible: %s", e)

    scen = None
    try:
        scen = await get_scenarios(lat, lon)
    except Exception as e:  # noqa: BLE001 - degradar a climatología
        logger.warning("Escenario CMIP6 no disponible: %s", e)

    data = build_monthly(clim, fc_days, scen)
    return MonthlyForecastResponse(
        latitude=lat,
        longitude=lon,
        short=[MonthlyPoint(**p) for p in data["short"]],
        medium=[MonthlyPoint(**p) for p in data["medium"]],
        long=[MonthlyPoint(**p) for p in data["long"]],
        sources={
            "short": "open-meteo-forecast+nasa-power" if fc_days else "nasa-power-climatology",
            "medium": "nasa-power-climatology",
            "long": "cmip6-best-match+nasa-power" if scen else "nasa-power-climatology",
        },
    )
