"""
Hydrology Engine Service
Provides river flow analysis, multitemporal statistics, and projections.
"""

import math
import numpy as np
from typing import Dict, Any, Optional, List
from datetime import date, timedelta


class HydrologyEngine:
    """River flow analysis and hydrological calculations."""

    # Flow duration categories (USGS classification)
    FLOW_DURATION_CLASSES = {
        "very_low": {"percentile": 10, "label": "Muy bajo"},
        "low": {"percentile": 25, "label": "Bajo"},
        "below_normal": {"percentile": 40, "label": "Por debajo de lo normal"},
        "normal": {"percentile": 60, "label": "Normal"},
        "above_normal": {"percentile": 75, "label": "Por encima de lo normal"},
        "high": {"percentile": 90, "label": "Alto"},
        "very_high": {"percentile": 100, "label": "Muy alto"},
    }

    @staticmethod
    def calculate_flow_statistics(flows: List[float]) -> Dict[str, Any]:
        """
        Calculate comprehensive flow statistics.

        Args:
            flows: List of daily flow values (cfs)

        Returns:
            Flow statistics including percentiles, means, etc.
        """
        if not flows:
            return {"error": "No flow data provided"}

        flows_array = np.array(flows)
        flows_sorted = np.sort(flows_array)

        # Basic statistics
        mean_flow = float(np.mean(flows_array))
        median_flow = float(np.median(flows_array))
        std_flow = float(np.std(flows_array))
        min_flow = float(np.min(flows_array))
        max_flow = float(np.max(flows_array))

        # Percentiles
        percentiles = {
            "p10": float(np.percentile(flows_array, 10)),
            "p25": float(np.percentile(flows_array, 25)),
            "p50": float(np.percentile(flows_array, 50)),
            "p75": float(np.percentile(flows_array, 75)),
            "p90": float(np.percentile(flows_array, 90)),
            "p95": float(np.percentile(flows_array, 95)),
        }

        # Coefficient of variation
        cv = std_flow / mean_flow if mean_flow > 0 else 0

        # Low flow statistics (7-day moving average)
        if len(flows_array) >= 7:
            rolling_avg = np.convolve(flows_array, np.ones(7)/7, mode='valid')
            l7q10 = float(np.percentile(rolling_avg, 10))  # 7-day 10-year low flow
        else:
            l7q10 = min_flow

        return {
            "count": len(flows),
            "mean_cfs": round(mean_flow, 2),
            "median_cfs": round(median_flow, 2),
            "std_cfs": round(std_flow, 2),
            "min_cfs": round(min_flow, 2),
            "max_cfs": round(max_flow, 2),
            "range_cfs": round(max_flow - min_flow, 2),
            "coefficient_of_variation": round(cv, 4),
            "percentiles": percentiles,
            "l7q10_cfs": round(l7q10, 2),
        }

    @staticmethod
    def flow_duration_analysis(
        flows: List[float],
        thresholds: Optional[Dict[str, float]] = None,
    ) -> Dict[str, Any]:
        """
        Perform flow duration analysis.

        Calculates the percentage of time a given flow is exceeded.

        Args:
            flows: List of flow values
            thresholds: Custom thresholds for classification

        Returns:
            Flow duration exceedance probabilities
        """
        if not flows:
            return {"error": "No flow data"}

        flows_array = np.array(flows)
        total = len(flows_array)

        # Calculate exceedance probabilities
        sorted_flows = np.sort(flows_array)[::-1]
        exceedance = np.arange(1, total + 1) / total * 100

        # Standard exceedance levels
        exceedance_levels = [1, 5, 10, 25, 50, 75, 90, 95, 99]
        exceedance_flows = {}

        for level in exceedance_levels:
            idx = np.argmin(np.abs(exceedance - level))
            exceedance_flows[f"Q{level}"] = round(float(sorted_flows[idx]), 2)

        # Flow duration curve data
        fdc_data = []
        for i in range(0, len(sorted_flows), max(1, len(sorted_flows) // 100)):
            fdc_data.append({
                "exceedance_percent": round(float(exceedance[i]), 2),
                "flow_cfs": round(float(sorted_flows[i]), 2),
            })

        return {
            "exceedance_flows": exceedance_flows,
            "flow_duration_curve": fdc_data,
            "total_days": total,
        }

    @staticmethod
    def cfs_to_m3s(cfs: float) -> float:
        """Convert cubic feet per second to cubic meters per second."""
        return round(cfs * 0.0283168, 4)

    @staticmethod
    def cfs_to_liters_per_day(cfs: float) -> float:
        """Convert cfs to liters per day."""
        # 1 cfs = 28.3168 liters/second
        # 1 day = 86400 seconds
        return round(cfs * 28.3168 * 86400, 2)

    @staticmethod
    def cfs_to_monthly_volume_m3(cfs: float, days: int = 30) -> float:
        """Convert cfs to monthly volume in cubic meters."""
        m3_per_day = cfs * 28.3168 * 86400 / 1000  # m3/day
        return round(m3_per_day * days, 2)

    @staticmethod
    def calculate_hydrological_index(
        flows: List[float],
        flow_date: date,
    ) -> Dict[str, Any]:
        """
        Calculate hydrological indices for a specific day.

        Based on long-term statistics.

        Args:
            flows: Historical daily flows (cfs)
            flow_date: Date to calculate index for

        Returns:
            Hydrological index and classification
        """
        if not flows:
            return {"error": "No historical flow data"}

        flows_array = np.array(flows)
        day_of_year = flow_date.timetuple().tm_yday

        # For simplicity, use overall statistics
        # In production, use flow duration by day of year
        mean_flow = float(np.mean(flows_array))
        std_flow = float(np.std(flows_array))

        # Standardized index (similar to SPI for precipitation)
        if std_flow > 0:
            z_score = (flows_array[-1] - mean_flow) / std_flow
        else:
            z_score = 0

        # Classification
        if z_score < -2:
            classification = "Extremely Dry"
            severity = 4
        elif z_score < -1.5:
            classification = "Severely Dry"
            severity = 3
        elif z_score < -1:
            classification = "Moderately Dry"
            severity = 2
        elif z_score < -0.5:
            classification = "Mildly Dry"
            severity = 1
        elif z_score < 0.5:
            classification = "Normal"
            severity = 0
        elif z_score < 1:
            classification = "Mildly Wet"
            severity = -1
        elif z_score < 1.5:
            classification = "Moderately Wet"
            severity = -2
        elif z_score < 2:
            classification = "Severely Wet"
            severity = -3
        else:
            classification = "Extremely Wet"
            severity = -4

        return {
            "z_score": round(z_score, 3),
            "classification": classification,
            "severity": severity,
            "mean_flow_cfs": round(mean_flow, 2),
            "current_flow_cfs": round(float(flows_array[-1]), 2),
            "departure_from_normal_percent": round(
                (flows_array[-1] - mean_flow) / mean_flow * 100, 2
            ) if mean_flow > 0 else 0,
        }

    @staticmethod
    def interpolate_flow_projections(
        historical_flows: List[float],
        years_forward: int = 5,
        scenario: str = "baseline",
    ) -> Dict[str, Any]:
        """
        Project future river flows based on historical trends.

        Args:
            historical_flows: Historical daily flows
            years_forward: Years to project
            scenario: Climate scenario (baseline, optimistic, pessimistic)

        Returns:
            Projected flow statistics
        """
        if not historical_flows or len(historical_flows) < 365:
            return {"error": "Need at least 1 year of historical data"}

        flows_array = np.array(historical_flows)
        years_of_data = len(flows_array) / 365

        # Calculate trend (linear regression)
        x = np.arange(len(flows_array))
        coeffs = np.polyfit(x, flows_array, 1)
        trend = coeffs[0]  # slope (cfs per day)

        # Climate change factors (simplified)
        scenario_factors = {
            "baseline": {"trend_multiplier": 1.0, "variability_multiplier": 1.0},
            "optimistic": {"trend_multiplier": 0.5, "variability_multiplier": 0.8},
            "pessimistic": {"trend_multiplier": 1.5, "variability_multiplier": 1.3},
        }

        factor = scenario_factors.get(scenario, scenario_factors["baseline"])

        # Project forward
        projected_trend = trend * factor["trend_multiplier"] * 365 * years_forward

        # Current statistics
        current_mean = float(np.mean(flows_array))
        current_std = float(np.std(flows_array))

        # Projected statistics
        projected_mean = current_mean + projected_trend
        projected_std = current_std * factor["variability_multiplier"]

        # Seasonal projections (simplified)
        seasonal = []
        for month in range(12):
            month_start = month * 30
            month_end = min((month + 1) * 30, len(flows_array))
            month_flows = flows_array[month_start:month_end]

            if len(month_flows) > 0:
                month_mean = float(np.mean(month_flows))
                projected_month_mean = month_mean + projected_trend / 12

                seasonal.append({
                    "month": month + 1,
                    "current_mean_cfs": round(month_mean, 2),
                    "projected_mean_cfs": round(projected_month_mean, 2),
                    "change_percent": round(
                        (projected_month_mean - month_mean) / month_mean * 100, 2
                    ) if month_mean > 0 else 0,
                })

        return {
            "projection_years": years_forward,
            "scenario": scenario,
            "current": {
                "mean_cfs": round(current_mean, 2),
                "std_cfs": round(current_std, 2),
                "years_of_data": round(years_of_data, 1),
            },
            "projected": {
                "mean_cfs": round(projected_mean, 2),
                "std_cfs": round(projected_std, 2),
                "trend_cfs_per_year": round(trend * 365, 2),
            },
            "seasonal_projections": seasonal,
        }

    @staticmethod
    def classify_flow_for_irrigation(
        current_flow_cfs: float,
        historical_mean_cfs: float,
        historical_p10_cfs: float,
        historical_p90_cfs: float,
    ) -> Dict[str, Any]:
        """
        Classify current flow conditions for irrigation planning.

        Args:
            current_flow_cfs: Current river flow
            historical_mean_cfs: Long-term mean flow
            historical_p10_cfs: 10th percentile (low flow)
            historical_p90_cfs: 90th percentile (high flow)

        Returns:
            Irrigation flow classification and recommendations
        """
        if historical_mean_cfs <= 0:
            return {"error": "Invalid historical mean flow"}

        ratio = current_flow_cfs / historical_mean_cfs

        if ratio >= 1.5:
            status = "Abundant"
            irrigation_availability = "High"
            restriction_level = 0
            recommendation = "Normal irrigation operations. Consider reservoir recharge."
        elif ratio >= 1.0:
            status = "Normal"
            irrigation_availability = "Normal"
            restriction_level = 0
            recommendation = "Standard irrigation schedule. Monitor trends."
        elif ratio >= 0.7:
            status = "Below Normal"
            irrigation_availability = "Moderate"
            restriction_level = 1
            recommendation = "Implement water conservation. Prioritize critical crops."
        elif ratio >= 0.5:
            status = "Low"
            irrigation_availability = "Limited"
            restriction_level = 2
            recommendation = "Restrict irrigation to essential crops. Reduce application rates."
        else:
            status = "Critical"
            irrigation_availability = "Severe Restrictions"
            restriction_level = 3
            recommendation = "Emergency water allocation. Consider deficit irrigation."

        return {
            "current_flow_cfs": current_flow_cfs,
            "mean_flow_cfs": historical_mean_cfs,
            "ratio_to_mean": round(ratio, 3),
            "status": status,
            "irrigation_availability": irrigation_availability,
            "restriction_level": restriction_level,
            "recommendation": recommendation,
        }
