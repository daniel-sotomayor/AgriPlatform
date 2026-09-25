"""
Irrigation Engine Service
Calculates irrigation requirements based on FAO-56 methodology.

Key concepts:
- Effective Rainfall (Pe) - USDA SCS method
- Net Irrigation Requirement (NIR) = ETc - Pe
- Gross Irrigation Requirement (GIR) = NIR / Application Efficiency
- Soil Water Balance in root zone
"""

from typing import Dict, Any, Optional, List
from datetime import date, timedelta
import math


class IrrigationEngine:
    """Irrigation scheduling and water requirement calculator."""

    # Irrigation method efficiencies
    IRRIGATION_EFFICIENCY = {
        "drip": 0.90,
        "sprinkler": 0.75,
        "surface": 0.60,
        "flood": 0.50,
        "center_pivot": 0.80,
        "subsurface_drip": 0.95,
    }

    # Soil water holding capacity (mm/m) by soil texture
    SOIL_WATER_CAPACITY = {
        "sandy": 80,
        "sandy_loam": 120,
        "loam": 150,
        "clay_loam": 170,
        "clay": 200,
        "silt_loam": 160,
    }

    # Management Allowed Depletion (MAD) by crop type
    MAD_VALUES = {
        "maiz": 0.55,
        "arroz": 0.20,
        "papa": 0.35,
        "tomate": 0.45,
        "frijol": 0.45,
        "cafe": 0.35,
        "cacao": 0.35,
        "yuca": 0.40,
        "platano": 0.30,
        "sorgo": 0.55,
    }

    @staticmethod
    def effective_rainfall_usda_scs(
        total_rainfall_mm: float,
        et0: float = 5.0,
    ) -> float:
        """
        Calculate effective rainfall using USDA-SCS method.

        Pe = R * (125 - 0.2 * R) / 125  for R < 250mm/month
        Pe = 125 + 0.1 * R              for R >= 250mm/month

        Args:
            total_rainfall_mm: Total rainfall (mm)
            et0: Reference ET (mm/day) for temperature adjustment

        Returns:
            Effective rainfall (mm)
        """
        if total_rainfall_mm <= 0:
            return 0.0

        if total_rainfall_mm < 250:
            pe = total_rainfall_mm * (125 - 0.2 * total_rainfall_mm) / 125
        else:
            pe = 125 + 0.1 * total_rainfall_mm

        # Cap at 80% of total rainfall
        pe = min(pe, 0.8 * total_rainfall_mm)

        return round(max(pe, 0), 2)

    @staticmethod
    def net_irrigation_requirement(
        etc_mm: float,
        effective_rainfall_mm: float,
    ) -> float:
        """
        Calculate Net Irrigation Requirement.

        NIR = ETc - Pe (if positive, irrigation needed)
        """
        nir = etc_mm - effective_rainfall_mm
        return round(max(nir, 0), 2)

    @staticmethod
    def gross_irrigation_requirement(
        nir_mm: float,
        application_efficiency: float,
    ) -> float:
        """
        Calculate Gross Irrigation Requirement.

        GIR = NIR / Efficiency
        """
        if application_efficiency <= 0 or application_efficiency > 1:
            raise ValueError("Application efficiency must be between 0 and 1")

        gir = nir_mm / application_efficiency
        return round(gir, 2)

    @staticmethod
    def water_volume_per_hectare(
        gir_mm: float,
    ) -> Dict[str, float]:
        """
        Convert irrigation depth to volume per hectare.

        1 mm over 1 hectare = 10 m³ = 10,000 liters
        """
        m3_per_ha = gir_mm * 10
        liters_per_ha = m3_per_ha * 1000

        return {
            "mm": gir_mm,
            "m3_per_ha": round(m3_per_ha, 2),
            "liters_per_ha": round(liters_per_ha, 2),
        }

    @staticmethod
    def soil_water_balance(
        field_capacity: float,
        wilting_point: float,
        current_moisture: float,
        etc_mm: float,
        rainfall_mm: float,
        irrigation_mm: float = 0,
        root_depth_m: float = 1.0,
    ) -> Dict[str, Any]:
        """
        Calculate soil water balance for root zone.

        Args:
            field_capacity: Field capacity (volumetric %)
            wilting_point: Wilting point (volumetric %)
            current_moisture: Current soil moisture (volumetric %)
            etc_mm: Crop evapotranspiration (mm)
            rainfall_mm: Rainfall (mm)
            irrigation_mm: Irrigation applied (mm)
            root_depth_m: Root zone depth (m)

        Returns:
            Soil water balance summary
        """
        # Convert percentages to mm
        fc_mm = field_capacity / 100 * root_depth_m * 1000
        wp_mm = wilting_point / 100 * root_depth_m * 1000
        current_mm = current_moisture / 100 * root_depth_m * 1000

        # Total water input
        total_input = rainfall_mm + irrigation_mm

        # Water output (ET)
        total_output = etc_mm

        # New moisture level
        new_moisture_mm = current_mm + total_input - total_output

        # Depletion (how much below field capacity)
        depletion_mm = fc_mm - new_moisture_mm

        # Available water
        available_water_mm = new_moisture_mm - wp_mm

        # Stress factor (0 = no stress, 1 = maximum stress)
        if available_water_mm <= 0:
            stress_factor = 1.0
        elif depletion_mm <= 0:
            stress_factor = 0.0
        else:
            p_aw = (new_moisture_mm - wp_mm) / (fc_mm - wp_mm)
            stress_factor = max(0, min(1, 1 - p_aw))

        return {
            "current_moisture_mm": round(current_mm, 2),
            "new_moisture_mm": round(max(new_moisture_mm, wp_mm), 2),
            "field_capacity_mm": round(fc_mm, 2),
            "wilting_point_mm": round(wp_mm, 2),
            "depletion_mm": round(max(depletion_mm, 0), 2),
            "available_water_mm": round(max(available_water_mm, 0), 2),
            "rainfall_mm": rainfall_mm,
            "irrigation_mm": irrigation_mm,
            "etc_mm": etc_mm,
            "stress_factor": round(stress_factor, 3),
            "irrigation_needed": depletion_mm > (fc_mm - wp_mm) * 0.5,
        }

    @classmethod
    def generate_irrigation_schedule(
        cls,
        etc_daily: List[float],
        rainfall_forecast: List[float],
        field_capacity: float,
        wilting_point: float,
        current_moisture: float,
        root_depth_m: float,
        irrigation_method: str = "drip",
        crop_id: str = "maiz",
    ) -> Dict[str, Any]:
        """
        Generate irrigation schedule for multiple days.

        Args:
            etc_daily: List of daily ETc values (mm/day)
            rainfall_forecast: List of forecasted rainfall (mm/day)
            field_capacity: Field capacity (%)
            wilting_point: Wilting point (%)
            current_moisture: Current soil moisture (%)
            root_depth_m: Root depth (m)
            irrigation_method: Irrigation method
            crop_id: Crop identifier

        Returns:
            Irrigation schedule with recommendations
        """
        efficiency = cls.IRRIGATION_EFFICIENCY.get(irrigation_method, 0.75)
        mad = cls.MAD_VALUES.get(crop_id, 0.50)

        schedule = []
        current_water = current_moisture / 100 * root_depth_m * 1000

        fc_mm = field_capacity / 100 * root_depth_m * 1000
        wp_mm = wilting_point / 100 * root_depth_m * 1000
        total_aw = fc_mm - wp_mm
        mad_threshold = total_aw * mad

        for day_idx, (etc, rain) in enumerate(zip(etc_daily, rainfall_forecast)):
            # Water balance
            current_water = current_water + rain - etc

            # Depletion
            depletion = fc_mm - current_water

            # Decision
            irrigation_needed = depletion > mad_threshold
            irrigation_depth = 0

            if irrigation_needed:
                # Irrigate to field capacity
                irrigation_depth = depletion / efficiency
                current_water = current_water + irrigation_depth * efficiency

            # Limit to available water
            current_water = max(wp_mm, min(fc_mm, current_water))

            schedule.append({
                "day": day_idx + 1,
                "etc_mm": round(etc, 2),
                "rainfall_mm": round(rain, 2),
                "soil_moisture_mm": round(current_water, 2),
                "depletion_mm": round(max(depletion, 0), 2),
                "irrigation_needed": irrigation_needed,
                "irrigation_mm": round(irrigation_depth, 2) if irrigation_needed else 0,
                "irrigation_liters_ha": round(irrigation_depth * 10000, 2) if irrigation_needed else 0,
            })

        # Summary
        total_irrigation = sum(d["irrigation_mm"] for d in schedule)
        total_rainfall = sum(d["rainfall_mm"] for d in schedule)
        total_etc = sum(d["etc_mm"] for d in schedule)
        irrigation_days = sum(1 for d in schedule if d["irrigation_needed"])

        return {
            "schedule": schedule,
            "summary": {
                "total_days": len(schedule),
                "irrigation_days": irrigation_days,
                "total_etc_mm": round(total_etc, 2),
                "total_rainfall_mm": round(total_rainfall, 2),
                "total_irrigation_mm": round(total_irrigation, 2),
                "total_irrigation_m3_ha": round(total_irrigation * 10, 2),
                "total_irrigation_liters_ha": round(total_irrigation * 10000, 2),
                "application_efficiency": efficiency,
                "irrigation_method": irrigation_method,
            },
        }

    @staticmethod
    def water_use_efficiency(
        crop_yield_kg: float,
        water_applied_m3: float,
        crop_type: str = "generic",
    ) -> Dict[str, float]:
        """
        Calculate Water Use Efficiency metrics.

        WUE = Yield / Water Applied (kg/m³)
        IWUE = Yield / Irrigation Water (kg/m³)
        """
        if water_applied_m3 <= 0:
            return {"wue": 0, "cwue": 0}

        wue = crop_yield_kg / water_applied_m3

        # Crop water use efficiency (kg grain per m3 ET)
        # Typical values: maize 0.8-1.5, rice 0.5-1.0, wheat 0.5-1.2
        return {
            "wue_kg_m3": round(wue, 3),
            "yield_kg_ha": crop_yield_kg,
            "water_m3_ha": water_applied_m3,
        }
