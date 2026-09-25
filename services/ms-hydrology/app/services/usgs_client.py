"""
USGS Water Services Client
Provides access to real-time and historical river flow data.

USGS Water Services API: https://waterservices.usgs.gov/
- Real-time data (iv - instantaneous values)
- Daily data (dv)
- Site information
"""

import httpx
import logging
from typing import Dict, Any, Optional, List
from datetime import date, datetime, timedelta

logger = logging.getLogger(__name__)

USGS_BASE_URL = "https://waterservices.usgs.gov/nwis"


class USGSClient:
    """Client for USGS Water Services API."""

    def __init__(self):
        self.client: Optional[httpx.AsyncClient] = None

    async def connect(self):
        self.client = httpx.AsyncClient(timeout=30.0)
        logger.info("[USGS] Client connected")

    async def disconnect(self):
        if self.client:
            await self.client.aclose()
            logger.info("[USGS] Client disconnected")

    async def get_sites_by_state(
        self,
        state_code: str,
        site_type: str = "ST",
        parameter_code: str = "00060",
    ) -> Dict[str, Any]:
        """
        Get monitoring sites by state.

        Args:
            state_code: Two-letter state code (e.g., 'CO', 'TX')
            site_type: Site type (ST=Stream)
            parameter_code: 00060=Discharge (cubic feet per second)

        Returns:
            List of monitoring sites
        """
        url = f"{USGS_BASE_URL}/site/"
        params = {
            "stateCd": state_code,
            "siteType": site_type,
            "parameterCd": parameter_code,
            "format": "json",
            "siteStatus": "active",
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"[USGS] Site query error: {e}")
            return {"sites": []}

    async def get_realtime_flow(
        self,
        site_id: str,
        parameter_code: str = "00060",
    ) -> Dict[str, Any]:
        """
        Get real-time (instantaneous) flow data.

        Args:
            site_id: USGS site identification number
            parameter_code: 00060=Discharge

        Returns:
            Real-time flow data
        """
        url = f"{USGS_BASE_URL}/iv/"
        params = {
            "sites": site_id,
            "parameterCd": parameter_code,
            "format": "json",
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"[USGS] Real-time flow error: {e}")
            return {}

    async def get_daily_flow(
        self,
        site_id: str,
        start_date: date,
        end_date: date,
        parameter_code: str = "00060",
    ) -> Dict[str, Any]:
        """
        Get daily flow data.

        Args:
            site_id: USGS site identification number
            start_date: Start date
            end_date: End date
            parameter_code: 00060=Discharge

        Returns:
            Daily flow data
        """
        url = f"{USGS_BASE_URL}/dv/"
        params = {
            "sites": site_id,
            "parameterCd": parameter_code,
            "startDT": start_date.isoformat(),
            "endDT": end_date.isoformat(),
            "format": "json",
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"[USGS] Daily flow error: {e}")
            return {}

    async def get_site_info(
        self,
        site_id: str,
    ) -> Dict[str, Any]:
        """
        Get site information including coordinates and drainage area.

        Args:
            site_id: USGS site identification number

        Returns:
            Site metadata
        """
        url = f"{USGS_BASE_URL}/site/"
        params = {
            "sites": site_id,
            "format": "json",
            "siteOutput": "expanded",
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"[USGS] Site info error: {e}")
            return {}

    def parse_flow_data(self, raw_data: Dict) -> List[Dict[str, Any]]:
        """Parse USGS JSON response into simplified format."""
        time_series = raw_data.get("value", {}).get("timeSeries", [])
        if not time_series:
            return []

        values = time_series[0].get("values", [{}])[0].get("value", [])
        site_info = raw_data.get("value", {}).get("timeSeries", [{}])[0].get(
            "sourceInfo", {}
        )

        parsed = []
        for v in values:
            parsed.append({
                "datetime": v.get("dateTime"),
                "value_cfs": float(v.get("value", 0)),
                "qualifiers": v.get("qualifiers", []),
            })

        return {
            "site_name": site_info.get("siteName"),
            "site_id": site_info.get("siteCode", [{}])[0].get("value")
            if site_info.get("siteCode")
            else None,
            "coordinates": {
                "latitude": site_info.get("geoLocation", {})
                .get("geogLocation", {})
                .get("latitude"),
                "longitude": site_info.get("geoLocation", {})
                .get("geogLocation", {})
                .get("longitude"),
            },
            "drainage_area_sq_mi": site_info.get("drainageArea"),
            "values": parsed,
        }
