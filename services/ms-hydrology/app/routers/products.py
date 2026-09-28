"""Productos hidrológicos — 4.5 (embalses), 4.6 (escurrimiento) y base
para 5.4 (módulos de escurrimiento)."""

import logging

from fastapi import APIRouter, HTTPException, Query

from app.schemas.hydrology import (
    BalancePeriod,
    ReservoirBalanceResponse,
    RunoffDay,
    RunoffResponse,
)
from app.services import met_client
from app.services.water_products import (
    balance_period,
    classify_runoff,
    classify_trend,
    curve_number,
    runoff_recommendations,
    scs_runoff_mm,
)

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/runoff", response_model=RunoffResponse)
async def runoff(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    soil_type: str = Query("loam", description="Textura USDA de respaldo"),
    days: int = Query(7, ge=1, le=16),
    cn: float | None = Query(None, ge=1, le=99, description="Curve Number manual"),
):
    """4.6 - Monitoreo de escurrimiento superficial (SCS-CN) con la
    precipitación del pronóstico; también alimenta 5.4 (módulos)."""
    try:
        forecast = await met_client.fetch_forecast_days(lat, lon, days)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Sin pronóstico para SCS-CN: {e}")

    if not forecast:
        raise HTTPException(status_code=502, detail="Pronóstico vacío")

    curve, hsg = curve_number(soil_type, cn)
    days_out = []
    for day in forecast:
        q = scs_runoff_mm(day["precip_mm"], curve)
        days_out.append(
            RunoffDay(
                date=day["date"],
                precip_mm=day["precip_mm"],
                runoff_mm=q,
                classification=classify_runoff(q),
            )
        )

    max_q = max(d.runoff_mm for d in days_out)
    total_q = round(sum(d.runoff_mm for d in days_out), 2)

    return RunoffResponse(
        latitude=lat,
        longitude=lon,
        curve_number=curve,
        hydrologic_group=hsg,
        method="SCS-CN (USDA-NRCS)",
        days=days_out,
        max_runoff_mm=max_q,
        total_runoff_mm=total_q,
        recommendations=runoff_recommendations(max_q, total_q),
        sources={
            "precipitacion": "open-meteo-forecast",
            "cn": "tabla-USDA-cultivo-hileras",
            "textura": f"respaldo:{soil_type}" if cn is None else "manual",
        },
    )


@router.get("/reservoir/balance", response_model=ReservoirBalanceResponse)
async def reservoir_balance(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    """4.5 - Monitoreo y pronóstico de niveles de embalses mediante balance
    precipitación − ET0 (Hargreaves FAO-56) sobre30 días pasados y7
    pronosticados. Modelo propio, no mediciones in-situ."""
    try:
        past = await met_client.fetch_archive_days(lat, lon,30)
        future = await met_client.fetch_forecast_days(lat, lon,7)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Sin datos para balance: {e}")

    if not past or not future:
        raise HTTPException(status_code=502, detail="Series incompletas para balance")

    past_bal = balance_period(lat, past)
    future_bal = balance_period(lat, future)
    trend = classify_trend(past_bal["balance_mm"], future_bal["balance_mm"])

    interpretations = {
        "Subiendo": "Balance neto positivo: se esperan niveles al alza (recarga por lluvia > evaporación).",
        "Estable": "Balance neto cercano a cero: nivel estable en los próximos7 días.",
        "Bajando": "Balance neto negativo: descenso esperado (evaporación > aportes).",
    }

    return ReservoirBalanceResponse(
        latitude=lat,
        longitude=lon,
        past30=BalancePeriod(**past_bal),
        next7=BalancePeriod(**future_bal),
        trend=trend,
        interpretation=interpretations[trend],
        method="Balance precipitación−ET0 (Hargreaves FAO-56, modelo propio)",
        sources={
            "precipitacion_temp": "open-meteo-archive+forecast",
            "et0": "Hargreaves-FAO56",
            "mediciones": "modelo-estimado",
        },
    )
