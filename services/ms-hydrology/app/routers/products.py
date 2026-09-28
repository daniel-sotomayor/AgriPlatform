"""Productos hidrológicos — 4.5 (embalses), 4.6 (escurrimiento), 5.2
(riesgo de inundación), 5.4 (módulos AMC) y 5.6 (caudal futuro)."""

import logging
import os

import httpx
from fastapi import APIRouter, HTTPException, Query

from app.schemas.hydrology import (
    BalancePeriod,
    FloodRiskResponse,
    FlowScenario,
    FutureFlowResponse,
    ReservoirBalanceResponse,
    RunoffDay,
    RunoffModuleMonth,
    RunoffModulesResponse,
    RunoffResponse,
)
from app.services import met_client
from app.services.water_products import (
    balance_period,
    classify_runoff,
    classify_trend,
    cn_amc_i,
    cn_amc_iii,
    curve_number,
    flood_class,
    flood_recommendations,
    percentile,
    runoff_recommendations,
    scs_runoff_mm,
    specific_discharge,
)

logger = logging.getLogger(__name__)
router = APIRouter()

FORECAST_SERVICE_URL = os.getenv("FORECAST_SERVICE_URL", "http://localhost:8013").rstrip("/")
HORIZON = "2036-2045"


async def fetch_scenarios(lat: float, lon: float) -> tuple[dict, str]:
    """Escenario CMIP6 ≈2040 desde ms-forecast (producto 3.x); 502 si falta."""
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            r = await client.get(
                f"{FORECAST_SERVICE_URL}/api/v1/forecast/scenarios",
                params={"lat": lat, "lon": lon},
            )
            r.raise_for_status()
            data = r.json()
    except Exception as exc:  # noqa: BLE001 - degradar con 502 claro
        logger.warning("Escenarios CMIP6 no disponibles: %s", exc)
        raise HTTPException(
            status_code=502, detail="Sin escenario CMIP6 (ms-forecast no responde)"
        ) from exc
    return data, str(data.get("source", "cmip6"))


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
        past = await met_client.fetch_archive_days(lat, lon, 30)
        future = await met_client.fetch_forecast_days(lat, lon, 7)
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


@router.get("/flood-risk", response_model=FloodRiskResponse)
async def flood_risk(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    soil_type: str = Query("loam", description="Textura USDA de respaldo"),
):
    """5.2 — Riesgo de inundación/encharcamiento: pendiente media de la
    cuadrícula de elevación 3×3, P95 de precipitación diaria (90 días) y
    escurrimiento SCS-CN al P95 ponderado por días lluviosos. Modelo
    heurístico, no probabilidad hidrológica calibrada."""
    try:
        grid = await met_client.fetch_elevation_grid(lat, lon)
        archive = await met_client.fetch_archive_days(lat, lon, 90)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Sin datos para riesgo: {e}")

    if not archive:
        raise HTTPException(status_code=502, detail="Archivo de precipitación vacío")

    flat = [v for row in grid for v in row]
    span_m = 2220.0  # ±0.01° ≈ 0.02° sobre meridiano
    slope_pct = round(max(0.0, (max(flat) - min(flat))) / span_m * 100.0, 2)

    precip_series = [d["precip_mm"] for d in archive]
    p95 = percentile(precip_series, 95)
    wet_frac = round(sum(1 for p in precip_series if p >= 5.0) / len(precip_series), 3)

    curve, hsg = curve_number(soil_type)
    runoff_p95 = scs_runoff_mm(p95, curve)
    severity = min(1.0, runoff_p95 / 25.0)
    probability = round(100.0 * wet_frac * severity, 1)
    classification = flood_class(probability)

    interpretation = (
        f"En los últimos {len(precip_series)} días, {wet_frac * 100:.0f}% tuvieron ≥5 mm; "
        f"una lluvia del P95 ({p95} mm) con CN {curve:.0f} produciría {runoff_p95} mm de "
        f"escurrimiento. Riesgo {classification.lower()} ({probability}%)."
    )

    return FloodRiskResponse(
        latitude=lat,
        longitude=lon,
        elevation_min_m=min(flat),
        elevation_max_m=max(flat),
        slope_pct=slope_pct,
        p95_precip_mm=p95,
        wet_days_frac=wet_frac,
        curve_number=curve,
        hydrologic_group=hsg,
        runoff_at_p95_mm=runoff_p95,
        probability_pct=probability,
        classification=classification,
        interpretation=interpretation,
        recommendations=flood_recommendations(classification),
        sources={
            "elevacion": "open-meteo-elevation+open-elevation-respaldo",
            "precipitacion": "open-meteo-archive-90d",
            "cn": "tabla-USDA-cultivo-hileras",
            "metodologia": "SCS-CN-P95-heuristica",
        },
    )


@router.get("/runoff-modules", response_model=RunoffModulesResponse)
async def runoff_modules(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    soil_type: str = Query("loam", description="Textura USDA de respaldo"),
):
    """5.4 — Módulos de escurrimiento mensuales bajo AMC I (seco), II
    (normal) y III (saturado): CN ajustado con las fórmulas NRCS sobre la
    precipitación climatológica mensual NASA POWER."""
    try:
        clim = await met_client.fetch_power_climatology(lat, lon)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Sin climatología NASA POWER: {e}")

    cn_ii, hsg = curve_number(soil_type)
    cn_i = cn_amc_i(cn_ii)
    cn_iii = cn_amc_iii(cn_ii)

    months = [
        RunoffModuleMonth(
            month=m["month"],
            label=m["label"],
            precip_mm=m["precip_mm"],
            runoff_i_mm=scs_runoff_mm(m["precip_mm"], cn_i),
            runoff_ii_mm=scs_runoff_mm(m["precip_mm"], cn_ii),
            runoff_iii_mm=scs_runoff_mm(m["precip_mm"], cn_iii),
        )
        for m in clim["months"]
    ]

    return RunoffModulesResponse(
        latitude=lat,
        longitude=lon,
        soil_type=soil_type,
        hydrologic_group=hsg,
        cn_i=cn_i,
        cn_ii=cn_ii,
        cn_iii=cn_iii,
        months=months,
        method="SCS-CN mensual con AMC I/II/III (NRCS) sobre climatología NASA POWER",
        sources={
            "precipitacion": "nasa-power-climatology",
            "cn": "tabla-USDA-cultivo-hileras",
            "amc": "NRCS-formulas-I-III",
        },
    )


@router.get("/future-flow", response_model=FutureFlowResponse)
async def future_flow(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    soil_type: str = Query("loam", description="Textura USDA de respaldo"),
):
    """5.6 — Caudal específico presente vs futuro: la precipitación
    climatológica mensual se escala con el delta CMIP6 ≈2040, se escurrre
    con SCS-CN y se convierte a l/s/km². Modelo conceptual, no medido."""
    try:
        clim = await met_client.fetch_power_climatology(lat, lon)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Sin climatología NASA POWER: {e}")

    scen, scen_src = await fetch_scenarios(lat, lon)
    delta = scen.get("delta") or {}
    tmax_delta = float(delta.get("tmax_c") or 0.0)
    precip_pct = float(delta.get("precip_pct") or 0.0)
    scale = 1.0 + precip_pct / 100.0

    cn, _hsg = curve_number(soil_type)
    present_runoff = round(sum(scs_runoff_mm(m["precip_mm"], cn) for m in clim["months"]), 1)
    future_runoff = round(
        sum(scs_runoff_mm(m["precip_mm"] * scale, cn) for m in clim["months"]), 1
    )

    return FutureFlowResponse(
        latitude=lat,
        longitude=lon,
        horizon=HORIZON,
        present=FlowScenario(
            annual_precip_mm=clim["annual_precip_mm"],
            annual_runoff_mm=present_runoff,
            specific_l_s_km2=specific_discharge(present_runoff),
        ),
        future=FlowScenario(
            annual_precip_mm=round(clim["annual_precip_mm"] * scale, 1),
            annual_runoff_mm=future_runoff,
            specific_l_s_km2=specific_discharge(future_runoff),
        ),
        precip_delta_pct=precip_pct,
        tmax_delta_c=tmax_delta,
        cn=cn,
        method="SCS-CN mensual escalado con CMIP6 ≈2040 (caudal conceptual no medido)",
        sources={
            "precipitacion": "nasa-power-climatology",
            "cmip6": scen_src,
            "cn": "tabla-USDA-cultivo-hileras",
        },
    )
