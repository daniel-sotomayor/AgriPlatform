import asyncio
import logging
import os

import httpx
from fastapi import APIRouter, HTTPException, Query

from app.schemas.erosion import (
    CapabilityFutureResponse,
    CapabilityResponse,
    CurrentSnapshot,
    DegradationResponse,
    FutureSnapshot,
    RusleFactors,
    RusleInputs,
    RusleResponse,
)
from app.services.capability import (
    USES,
    capability_class,
    conservation_measures,
    limitations_text,
    subclasses,
)
from app.services.rusle import (
    TOLERABLE_T_HA_YR,
    classify,
    cover_factor,
    erodibility_k,
    erosivity_r,
    practice_factor,
    recommendations,
    slope_factor,
)
from app.services.sources import fetch_annual_precip, fetch_slope_pct, fetch_soil

logger = logging.getLogger(__name__)
router = APIRouter()

FORECAST_SERVICE_URL = os.getenv("FORECAST_SERVICE_URL", "http://localhost:8013").rstrip("/")

HORIZON = "2036-2045"
APPROXIMATION = (
    "Aproximación lineal indicativa: la erosividad R escala con la "
    "precipitación proyectada (R' = R·P'/P), K/LS/C/P constantes, mismo "
    "suelo y cultivo. No sustituye un estudio detallado."
)

_DEGRADATION_BANDS = (
    (0.3, "Leve"),
    (0.7, "Moderada"),
    (1.0, "Fuerte"),
)


async def fetch_scenarios(lat: float, lon: float) -> tuple[dict, str]:
    """CMIP6 ≈2040 desde ms-forecast (producto 3.x); 502 si no hay escenario."""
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


def _degradation_recommendations(ratio: float) -> list[str]:
    if ratio < 0.3:
        return [
            "Pérdida mínima: mantenga cobertura y rotaciones actuales.",
            "Revisa la parcela una vez al año después de la época de lluvias.",
        ]
    if ratio < 0.7:
        return [
            "Añada cobertura o rastrojo en los meses de lluvia fuerte.",
            "Evite quemar residuos: la materia orgánica protege el suelo.",
        ]
    if ratio < 1.0:
        return [
            "Implemente siembra en contorno y barreras vegetales este ciclo.",
            "Reduzca la labranza profunda y mantenga residuos en superficie.",
        ]
    return [
        "Pérdida mayor a lo tolerable: detenga la erosión con terrazas o "
        "barreras permanentes de inmediato.",
        "Deje el lote en pasto o cobertura hasta recuperar la capa fértil.",
        "Consulte un técnico de conservación de suelos antes de sembrar de nuevo.",
    ]


def _degradation_level(ratio: float) -> str:
    for limit, label in _DEGRADATION_BANDS:
        if ratio < limit:
            return label
    return "Severa"


@router.get("/rusle", response_model=RusleResponse)
async def rusle(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    crop_id: str | None = Query(None, description="Cultivo (factor C de la tabla USLE)"),
    soil_type: str | None = Query(None, description="Clase de suelo de respaldo"),
    practice: str = Query("none", description="none | contour | strip | terrace"),
    length_m: float = Query(10.0, ge=1, le=100, description="Longitud de ladera (m)"),
):
    """Pérdida de suelo estimada A = R·K·LS·C·P en t/ha/año con datos reales."""
    if practice.lower() not in ("none", "contour", "strip", "terrace"):
        raise HTTPException(status_code=422, detail="practice inválido (none|contour|strip|terrace)")

    (precip, precip_src), (soil, soil_src), (slope, slope_src) = await asyncio.gather(
        fetch_annual_precip(lat, lon),
        fetch_soil(lat, lon, soil_type),
        fetch_slope_pct(lat, lon),
    )
    if precip is None and slope is None:
        raise HTTPException(status_code=502, detail="Sin datos climáticos ni topográficos")

    r = erosivity_r(precip or 1500.0)
    k = erodibility_k(soil["sand"], soil["silt"], soil["clay"], soil["om"])
    ls = slope_factor(slope if slope is not None else 2.0, length_m)
    c = cover_factor(crop_id)
    p = practice_factor(practice)

    soil_loss = round(r * k * ls * c * p, 2)
    level = classify(soil_loss)

    return RusleResponse(
        latitude=lat,
        longitude=lon,
        factors=RusleFactors(R=r, K=k, LS=ls, C=c, P=p),
        soil_loss_t_ha_yr=soil_loss,
        classification=level,
        tolerable_t_ha_yr=TOLERABLE_T_HA_YR,
        inputs=RusleInputs(
            slope_pct=slope,
            length_m=length_m,
            annual_precip_mm=precip,
            sand_pct=soil["sand"],
            silt_pct=soil["silt"],
            clay_pct=soil["clay"],
            organic_matter_pct=soil["om"],
            crop_id=crop_id,
            practice=practice.lower(),
        ),
        recommendations=recommendations(level),
        sources={"R": precip_src, "K": soil_src, "LS": slope_src, "C": "tabla-USLE", "P": "tabla-USLE"},
    )


@router.get("/capability", response_model=CapabilityResponse)
async def capability(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    crop_id: str | None = Query(None, description="Cultivo (factor C de la tabla USLE)"),
    soil_type: str | None = Query(None, description="Clase de suelo de respaldo"),
):
    """2.2/2.4 — Clasificación de capacidad de uso de la tierra (USDA I–VIII)
    con medidas de conservación (2.1) y limitantes de manejo (2.4), sobre la
    pérdida RUSLE real y datos de suelo/pendiente/precipitación."""
    (precip, precip_src), (soil, soil_src), (slope, slope_src) = await asyncio.gather(
        fetch_annual_precip(lat, lon),
        fetch_soil(lat, lon, soil_type),
        fetch_slope_pct(lat, lon),
    )
    if slope is None and precip is None:
        raise HTTPException(status_code=502, detail="Sin datos topográficos ni climáticos")

    r = erosivity_r(precip or 1500.0)
    k = erodibility_k(soil["sand"], soil["silt"], soil["clay"], soil["om"])
    ls = slope_factor(slope if slope is not None else 2.0, 10.0)
    c = cover_factor(crop_id)
    soil_loss = round(r * k * ls * c, 2)

    cls = capability_class(slope if slope is not None else 2.0, soil_loss, precip)
    subs = subclasses(slope, soil_loss, precip, soil["clay"], soil["sand"])

    return CapabilityResponse(
        latitude=lat,
        longitude=lon,
        land_capability_class=cls,
        subclasses=subs,
        soil_loss_t_ha_yr=soil_loss,
        tolerable_t_ha_yr=TOLERABLE_T_HA_YR,
        slope_pct=slope,
        annual_precip_mm=precip,
        permitted_uses=USES[cls],
        measures=conservation_measures(cls, subs, slope),
        limitations=limitations_text(cls, subs, soil_loss),
        factors=RusleFactors(R=r, K=k, LS=ls, C=c, P=1.0),
        sources={
            "R": precip_src,
            "K": soil_src,
            "LS": slope_src,
            "C": "tabla-USLE",
            "clasificacion": "USDA-Handbook-210",
        },
    )


@router.get("/capability-future", response_model=CapabilityFutureResponse)
async def capability_future(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    crop_id: str | None = Query(None, description="Cultivo (factor C de la tabla USLE)"),
    soil_type: str | None = Query(None, description="Clase de suelo de respaldo"),
):
    """5.1 — Clasificación de tierra agrícola por capacidad de uso para
    escenario futuro (CMIP6 ≈2040, horizonte 2036–2045) comparada con la
    actual, sobre datos reales de suelo/pendiente/precipitación."""
    (precip, precip_src), (soil, soil_src), (slope, slope_src) = await asyncio.gather(
        fetch_annual_precip(lat, lon),
        fetch_soil(lat, lon, soil_type),
        fetch_slope_pct(lat, lon),
    )
    if slope is None and precip is None:
        raise HTTPException(status_code=502, detail="Sin datos topográficos ni climáticos")

    scen, scen_src = await fetch_scenarios(lat, lon)
    delta = scen.get("delta") or {}
    tmax_delta = float(delta.get("tmax_c") or 0.0)
    precip_pct = float(delta.get("precip_pct") or 0.0)

    base_precip = precip if precip is not None else 1500.0
    future_precip = round(base_precip * (1.0 + precip_pct / 100.0), 1)

    k = erodibility_k(soil["sand"], soil["silt"], soil["clay"], soil["om"])
    ls = slope_factor(slope if slope is not None else 2.0, 10.0)
    c = cover_factor(crop_id)
    slope_v = slope if slope is not None else 2.0

    r_now = erosivity_r(base_precip)
    r_fut = erosivity_r(future_precip)
    loss_now = round(r_now * k * ls * c, 2)
    loss_fut = round(r_fut * k * ls * c, 2)

    cls_now = capability_class(slope_v, loss_now, precip)
    cls_fut = capability_class(slope_v, loss_fut, future_precip)
    subs = subclasses(slope, loss_fut, future_precip, soil["clay"], soil["sand"])

    return CapabilityFutureResponse(
        latitude=lat,
        longitude=lon,
        horizon=HORIZON,
        current=CurrentSnapshot(
            annual_precip_mm=precip,
            soil_loss_t_ha_yr=loss_now,
            land_capability_class=cls_now,
        ),
        future=FutureSnapshot(
            annual_precip_mm=future_precip,
            soil_loss_t_ha_yr=loss_fut,
            land_capability_class=cls_fut,
            tmax_delta_c=tmax_delta,
            precip_delta_pct=precip_pct,
        ),
        subclasses=subs,
        tolerable_t_ha_yr=TOLERABLE_T_HA_YR,
        permitted_uses=USES[cls_fut],
        measures=conservation_measures(cls_fut, subs, slope),
        limitations=limitations_text(cls_fut, subs, loss_fut),
        factors=RusleFactors(R=round(r_fut, 2), K=k, LS=ls, C=c, P=1.0),
        approximation=APPROXIMATION,
        sources={
            "R_futura": f"{precip_src}+{scen_src}",
            "K": soil_src,
            "LS": slope_src,
            "C": "tabla-USLE",
            "cmip6": scen_src,
            "clasificacion": "USDA-Handbook-210",
        },
    )


@router.get("/degradation", response_model=DegradationResponse)
async def degradation(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    crop_id: str | None = Query(None, description="Cultivo (factor C de la tabla USLE)"),
    soil_type: str | None = Query(None, description="Clase de suelo de respaldo"),
):
    """5.3 — Degradación relativa de suelos: razón A/T entre la pérdida
    estimada RUSLE y la tolerable (10 t/ha/año). Leve <0.3, Moderada <0.7,
    Fuerte <1, Severa ≥1."""
    (precip, precip_src), (soil, soil_src), (slope, slope_src) = await asyncio.gather(
        fetch_annual_precip(lat, lon),
        fetch_soil(lat, lon, soil_type),
        fetch_slope_pct(lat, lon),
    )
    if slope is None and precip is None:
        raise HTTPException(status_code=502, detail="Sin datos topográficos ni climáticos")

    r = erosivity_r(precip or 1500.0)
    k = erodibility_k(soil["sand"], soil["silt"], soil["clay"], soil["om"])
    ls = slope_factor(slope if slope is not None else 2.0, 10.0)
    c = cover_factor(crop_id)
    loss = round(r * k * ls * c, 2)

    ratio = round(loss / TOLERABLE_T_HA_YR, 2)
    level = _degradation_level(ratio)
    interpretation = (
        f"Se pierden {loss} t/ha al año por cada {TOLERABLE_T_HA_YR:.0f} t/ha "
        f"que el suelo tolera (razón {ratio}). Degradación {level}."
    )

    return DegradationResponse(
        latitude=lat,
        longitude=lon,
        soil_loss_t_ha_yr=loss,
        tolerable_t_ha_yr=TOLERABLE_T_HA_YR,
        ratio=ratio,
        degradation=level,
        interpretation=interpretation,
        recommendations=_degradation_recommendations(ratio),
        sources={"R": precip_src, "K": soil_src, "LS": slope_src, "metodologia": "RUSLE-A/T"},
    )
