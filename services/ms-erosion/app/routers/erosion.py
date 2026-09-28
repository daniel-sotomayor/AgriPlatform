import asyncio
import logging

from fastapi import APIRouter, HTTPException, Query

from app.schemas.erosion import (
    CapabilityResponse,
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
