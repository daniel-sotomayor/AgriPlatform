import asyncio
import logging

from fastapi import APIRouter, HTTPException, Query

from app.schemas.stats import (
    CountryIndicator,
    CountryYield,
    IndicatorPoint,
    IndicatorsResponse,
    SeriesPoint,
    YieldResponse,
)
from app.services.world_bank import INDICATORS, fetch_indicator, linear_trend, zscore_latest

logger = logging.getLogger(__name__)
router = APIRouter()

YIELD_CODE = "AG.YLD.CREL.KG"


@router.get("/yield", response_model=YieldResponse)
async def yield_series(
    countries: str = Query("CO,VE", description="Códigos ISO3 separados por coma"),
    start: int = Query(2010, ge=1990, le=2100),
    end: int = Query(2024, ge=1990, le=2100),
):
    """Rendimiento de cereales por país (World Bank) con tendencia lineal y anomalía z."""
    codes = [c.strip().upper() for c in countries.split(",") if c.strip()][:5]
    if not codes:
        raise HTTPException(status_code=422, detail="countries vacío")

    results = await asyncio.gather(
        *(fetch_indicator(c, YIELD_CODE, start, end) for c in codes)
    )
    countries_out = []
    for code, data in zip(codes, results):
        if not data or not data["series"]:
            countries_out.append(CountryYield(code=code, name=code, series=[]))
            continue
        values = [p["value"] for p in data["series"]]
        trend = linear_trend(values)
        mean = sum(values) / len(values)
        countries_out.append(
            CountryYield(
                code=code,
                name=data["name"],
                series=[SeriesPoint(**p) for p in data["series"]],
                latest_year=data["series"][-1]["year"],
                latest_value=data["series"][-1]["value"],
                trend_per_year=trend,
                trend_pct_per_year=round(trend / mean * 100, 2)
                if trend is not None and mean
                else None,
                anomaly_z=zscore_latest(values),
            )
        )

    if all(not c.series for c in countries_out):
        raise HTTPException(status_code=502, detail="World Bank sin datos")

    meta = INDICATORS[YIELD_CODE]
    return YieldResponse(
        indicator=YIELD_CODE,
        indicator_name=meta["name"],
        unit=meta["unit"],
        start=start,
        end=end,
        countries=countries_out,
    )


@router.get("/indicators", response_model=IndicatorsResponse)
async def indicators(
    country: str = Query("CO", min_length=2, max_length=3, description="ISO3"),
    codes: str | None = Query(None, description="Códigos WB separados por coma (máx 5)"),
    start: int = Query(2010, ge=1990, le=2100),
    end: int = Query(2024, ge=1990, le=2100),
):
    """Series de indicadores agrícolas de un país (World Bank)."""
    wanted = [
        c.strip().upper()
        for c in (codes or ",".join(INDICATORS.keys())).split(",")
        if c.strip()
    ][:5]
    unknown = [c for c in wanted if c not in INDICATORS]
    if unknown:
        raise HTTPException(
            status_code=422,
            detail=f"indicadores desconocidos: {unknown}; válidos: {list(INDICATORS)}",
        )

    results = await asyncio.gather(
        *(fetch_indicator(country.upper(), c, start, end) for c in wanted)
    )
    out = []
    for code, data in zip(wanted, results):
        series = data["series"] if data else []
        out.append(
            CountryIndicator(
                code=code,
                name=data["name"] if data else country,
                unit=INDICATORS[code]["unit"],
                series=[IndicatorPoint(**p) for p in series],
            )
        )
    if all(not i.series for i in out):
        raise HTTPException(status_code=502, detail="World Bank sin datos")

    return IndicatorsResponse(country=country.upper(), codes=wanted, indicators=out)
