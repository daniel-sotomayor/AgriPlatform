import logging
from typing import Dict, List, Tuple

from fastapi import APIRouter, HTTPException

from app.schemas.planning import (
    AhpRequest,
    AhpResponse,
    ParcelIn,
    RankMeta,
    RankRequest,
    RankResponse,
    ZoneCriteria,
    ZoneOut,
)
from app.services import ahp as ahp_mod
from app.services import scoring
from app.services.sources import fetch_climate, fetch_slope, fetch_soil

logger = logging.getLogger(__name__)
router = APIRouter()


async def _evaluate_parcel(
    parcel: ParcelIn, weights
) -> Tuple[ZoneOut, Dict[str, str]]:
    """Evalúa una parcela y devuelve la zona + fuentes usadas por criterio."""
    (props, soil_src) = await fetch_soil(parcel.lat, parcel.lon, parcel.soil_type)
    (climate, clim_src) = await fetch_climate(parcel.lat, parcel.lon)
    (slope_pct, slope_src) = await fetch_slope(parcel.lat, parcel.lon)

    soil_score = scoring.score_soil(props)
    if soil_score is None:
        soil_score = scoring.score_soil_fallback(parcel.soil_type)

    precip = (climate or {}).get("precipitation_mm")
    criteria = {
        "water": scoring.score_water(parcel.irrigation_method, precip),
        "soil": soil_score,
        "climate": scoring.score_climate(climate),
        "slope": scoring.score_slope(slope_pct),
        "market": scoring.score_market(parcel.crop_id),
    }

    score = (
        criteria["water"] * weights.water
        + criteria["soil"] * weights.soil
        + criteria["climate"] * weights.climate
        + criteria["slope"] * weights.slope
        + criteria["market"] * weights.market
    ) / 100

    score = round(score, 1)
    suitability = scoring.suitability_of(score)

    zone = ZoneOut(
        id=parcel.id,
        name=parcel.name,
        score=score,
        suitability=suitability,
        color=scoring.SUITABILITY_COLORS[suitability],
        crops=scoring.crops_for(criteria),
        criteria=ZoneCriteria(**{k: round(v, 1) for k, v in criteria.items()}),
        recommendation=scoring.RECOMMENDATIONS[suitability],
    )
    sources = {"soil": soil_src, "climate": clim_src, "slope": slope_src}
    return zone, sources


@router.post("/rank", response_model=RankResponse)
async def rank(req: RankRequest):
    """Evalúa la aptitud agrícola de cada parcela (5 criterios) con datos reales."""
    try:
        weights = req.weights.normalized()
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    if not req.parcels:
        return RankResponse(data=[], meta=RankMeta(sources={}))

    zones: List[ZoneOut] = []
    sources: Dict[str, int] = {}
    for parcel in req.parcels:
        try:
            zone, parcel_sources = await _evaluate_parcel(parcel, weights)
        except Exception as e:
            logger.exception(f"Error evaluando parcela {parcel.id}")
            raise HTTPException(status_code=502, detail=f"Error de evaluación: {e}")
        zones.append(zone)
        for criterion, src in parcel_sources.items():
            key = f"{criterion}:{src}"
            sources[key] = sources.get(key, 0) + 1

    return RankResponse(data=zones, meta=RankMeta(sources=sources))


@router.post("/ahp", response_model=AhpResponse)
async def ahp_endpoint(req: AhpRequest):
    """Pesos AHP por media geométrica + índice de consistencia (CR < 0.10)."""
    try:
        result = ahp_mod.ahp(req.matrix)
    except ahp_mod.AhpError as e:
        raise HTTPException(status_code=422, detail=str(e))

    names = (
        {
            ahp_mod.CRITERIA_NAMES[i]: round(result["vector"][i] * 100, 1)
            for i in range(result["n"])
        }
        if result["n"] == len(ahp_mod.CRITERIA_NAMES)
        else {f"c{i + 1}": round(v * 100, 1) for i, v in enumerate(result["vector"])}
    )
    return AhpResponse(
        n=result["n"],
        vector=[round(v, 6) for v in result["vector"]],
        weights_pct=names,
        lambda_max=result["lambda_max"],
        ci=result["ci"],
        cr=result["cr"],
        consistent=result["consistent"],
    )
