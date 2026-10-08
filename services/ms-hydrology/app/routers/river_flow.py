from fastapi import APIRouter, Query, HTTPException
from typing import List, Optional
from datetime import date, timedelta
import numpy as np

from app.schemas.hydrology import (
    FlowStatisticsResponse,
    FlowDurationResponse,
    FlowProjectionRequest,
    FlowProjectionResponse,
    IrrigationClassificationResponse,
    SiteInfoResponse,
)
from app.services.usgs_client import USGSClient
from app.services.hydrology_engine import HydrologyEngine
from app.services.cache import CacheService

router = APIRouter()
usgs_client = USGSClient()
hydrology = HydrologyEngine()
cache = CacheService()


@router.get("/sites/{state_code}")
async def get_river_sites(
    state_code: str,
    site_type: str = Query("ST", description="Site type (ST=Stream)"),
    parameter_code: str = Query("00060", description="Parameter code (00060=Discharge)"),
):
    """Get active river monitoring sites by state."""
    cache_key = f"sites:{state_code}:{parameter_code}"
    result, _ = await cache.get_or_set(
        cache_key,
        lambda: usgs_client.get_sites_by_state(state_code, site_type, parameter_code),
        ttl_seconds=86400,  # Cache for 24h
    )
    return result


@router.get("/sites/{site_id}/info")
async def get_site_info(site_id: str):
    """Get detailed site information including coordinates and drainage area."""
    result = await usgs_client.get_site_info(site_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Site {site_id} not found")
    return result


@router.get("/sites/{site_id}/realtime")
async def get_realtime_flow(site_id: str):
    """Get real-time (instantaneous) river flow data."""
    cache_key = f"realtime:{site_id}"
    result, _ = await cache.get_or_set(
        cache_key,
        lambda: _fetch_realtime_flow(usgs_client, site_id),
        ttl_seconds=900,  # Cache 15 min
    )
    return result


async def _fetch_realtime_flow(client, site_id: str):
    result = await client.get_realtime_flow(site_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"No real-time data for {site_id}")
    return client.parse_flow_data(result)


@router.get("/sites/{site_id}/daily")
async def get_daily_flow(
    site_id: str,
    start_date: date = Query(..., description="Start date"),
    end_date: date = Query(..., description="End date"),
):
    """Get daily flow data for a date range."""
    if end_date < start_date:
        raise HTTPException(status_code=400, detail="end_date must be after start_date")

    if (end_date - start_date).days > 365 * 5:
        raise HTTPException(status_code=400, detail="Date range cannot exceed 5 years")

    cache_key = f"daily:{site_id}:{start_date}:{end_date}"
    parsed, _ = await cache.get_or_set(
        cache_key,
        lambda: _fetch_daily_flow(usgs_client, site_id, start_date, end_date),
        ttl_seconds=3600,  # Cache 1h
    )
    return parsed


async def _fetch_daily_flow(client, site_id: str, start_date: date, end_date: date):
    result = await client.get_daily_flow(site_id, start_date, end_date)
    if not result:
        raise HTTPException(status_code=404, detail=f"No daily data for {site_id}")
    return client.parse_flow_data(result)


@router.get("/sites/{site_id}/statistics")
async def get_flow_statistics(
    site_id: str,
    start_date: date = Query(default=date.today() - timedelta(days=365*10), description="Start date"),
    end_date: date = Query(default=date.today(), description="End date"),
):
    """Calculate comprehensive flow statistics for a site."""
    # Fetch daily data
    result = await usgs_client.get_daily_flow(site_id, start_date, end_date)
    if not result:
        raise HTTPException(status_code=404, detail=f"No data for {site_id}")

    parsed = usgs_client.parse_flow_data(result)
    flows = [v["value_cfs"] for v in parsed.get("values", []) if v["value_cfs"] > 0]

    if not flows:
        raise HTTPException(status_code=404, detail="No valid flow data")

    stats = hydrology.calculate_flow_statistics(flows)
    stats["site_name"] = parsed.get("site_name")
    stats["site_id"] = site_id

    return stats


@router.get("/sites/{site_id}/duration")
async def get_flow_duration(
    site_id: str,
    start_date: date = Query(default=date.today() - timedelta(days=365*10)),
    end_date: date = Query(default=date.today()),
):
    """Perform flow duration analysis for a site."""
    result = await usgs_client.get_daily_flow(site_id, start_date, end_date)
    if not result:
        raise HTTPException(status_code=404, detail=f"No data for {site_id}")

    parsed = usgs_client.parse_flow_data(result)
    flows = [v["value_cfs"] for v in parsed.get("values", []) if v["value_cfs"] > 0]

    if not flows:
        raise HTTPException(status_code=404, detail="No valid flow data")

    fdc = hydrology.flow_duration_analysis(flows)
    fdc["site_name"] = parsed.get("site_name")
    fdc["site_id"] = site_id

    return fdc


@router.post("/sites/{site_id}/projections")
async def get_flow_projections(
    site_id: str,
    request: FlowProjectionRequest,
):
    """Generate river flow projections based on historical data."""
    # Get historical data
    start_date = date.today() - timedelta(days=365 * 10)
    result = await usgs_client.get_daily_flow(site_id, start_date, date.today())
    if not result:
        raise HTTPException(status_code=404, detail=f"No historical data for {site_id}")

    parsed = usgs_client.parse_flow_data(result)
    flows = [v["value_cfs"] for v in parsed.get("values", []) if v["value_cfs"] > 0]

    if len(flows) < 365:
        raise HTTPException(status_code=400, detail="Need at least 1 year of data for projections")

    projections = hydrology.interpolate_flow_projections(
        flows, request.years_forward, request.scenario
    )
    projections["site_id"] = site_id
    projections["site_name"] = parsed.get("site_name")

    return projections


@router.get("/sites/{site_id}/irrigation-classification")
async def get_irrigation_classification(site_id: str):
    """
    Classify current flow conditions for irrigation planning.

    Provides real-time assessment of water availability for irrigation.
    """
    # Get recent data and historical statistics
    today = date.today()
    recent_start = today - timedelta(days=30)
    historical_start = today - timedelta(days=365 * 10)

    # Recent flow
    recent_result = await usgs_client.get_daily_flow(site_id, recent_start, today)
    recent_parsed = usgs_client.parse_flow_data(recent_result)
    recent_flows = [v["value_cfs"] for v in recent_parsed.get("values", []) if v["value_cfs"] > 0]

    if not recent_flows:
        raise HTTPException(status_code=404, detail="No recent flow data")

    current_flow = recent_flows[-1]

    # Historical statistics
    hist_result = await usgs_client.get_daily_flow(site_id, historical_start, today)
    hist_parsed = usgs_client.parse_flow_data(hist_result)
    hist_flows = [v["value_cfs"] for v in hist_parsed.get("values", []) if v["value_cfs"] > 0]

    if not hist_flows:
        raise HTTPException(status_code=404, detail="No historical data")

    hist_mean = float(np.mean(hist_flows))
    hist_p10 = float(np.percentile(hist_flows, 10))
    hist_p90 = float(np.percentile(hist_flows, 90))

    classification = hydrology.classify_flow_for_irrigation(
        current_flow, hist_mean, hist_p10, hist_p90
    )
    classification["site_name"] = recent_parsed.get("site_name")

    return classification


@router.get("/conversions")
async def get_flow_conversions(
    cfs: float = Query(..., description="Flow in cubic feet per second"),
):
    """Convert flow between different units."""
    return {
        "cfs": cfs,
        "m3s": hydrology.cfs_to_m3s(cfs),
        "liters_per_day": hydrology.cfs_to_liters_per_day(cfs),
        "monthly_volume_m3": hydrology.cfs_to_monthly_volume_m3(cfs),
    }
