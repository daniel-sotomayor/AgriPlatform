"""
FAO-56 Penman-Monteith Reference Evapotranspiration Calculator
Based on: FAO Irrigation and Drainage Paper 56

ET0 = [0.408 * Δ * (Rn - G) + γ * (900 / (T + 273)) * u2 * (es - ea)] / [Δ + γ * (1 + 0.34 * u2)]

Where:
- ET0 = reference evapotranspiration (mm/day)
- Δ = slope vapor pressure curve (kPa/°C)
- Rn = net radiation at crop surface (MJ/m2/day)
- G = soil heat flux density (MJ/m2/day)
- γ = psychrometric constant (kPa/°C)
- T = mean daily air temperature at 2m height (°C)
- u2 = wind speed at 2m height (m/s)
- es = saturation vapor pressure (kPa)
- ea = actual vapor pressure (kPa)
"""

import math
from typing import Dict, Any, Optional
from datetime import date


class FAO56Service:
    """Complete FAO-56 Penman-Monteith ET0 calculation service."""

    # Atmospheric pressure by altitude (kPa)
    # P = 101.3 * ((293 - 0.0065 * z) / 293)^5.26
    @staticmethod
    def atmospheric_pressure(altitude_m: float) -> float:
        """Calculate atmospheric pressure based on altitude."""
        return 101.3 * ((293 - 0.0065 * altitude_m) / 293) ** 5.26

    # Psychrometric constant (kPa/°C)
    @staticmethod
    def psychrometric_constant(atmospheric_pressure: float) -> float:
        """γ = 0.000665 * P"""
        return 0.000665 * atmospheric_pressure

    # Slope of the saturation vapor pressure curve (kPa/°C)
    @staticmethod
    def slope_vapor_pressure_curve(temperature: float) -> float:
        """Δ = 4098 * [0.6108 * exp(17.27 * T / (T + 237.3))] / (T + 237.3)²"""
        return 4098 * (0.6108 * math.exp(17.27 * temperature / (temperature + 237.3))) / \
               (temperature + 237.3) ** 2

    # Saturation vapor pressure (kPa)
    @staticmethod
    def saturation_vapor_pressure(temperature: float) -> float:
        """es = 0.6108 * exp(17.27 * T / (T + 237.3))"""
        return 0.6108 * math.exp(17.27 * temperature / (temperature + 237.3))

    # Mean saturation vapor pressure (kPa)
    @staticmethod
    def mean_saturation_vapor_pressure(temp_max: float, temp_min: float) -> float:
        """es = [es(Tmax) + es(Tmin)] / 2"""
        es_max = FAO56Service.saturation_vapor_pressure(temp_max)
        es_min = FAO56Service.saturation_vapor_pressure(temp_min)
        return (es_max + es_min) / 2

    # Actual vapor pressure from relative humidity
    @staticmethod
    def actual_vapor_pressure_from_rh(temperature: float, humidity: float) -> float:
        """ea = es(T) * RH / 100"""
        es = FAO56Service.saturation_vapor_pressure(temperature)
        return es * humidity / 100

    # Actual vapor pressure from dew point
    @staticmethod
    def actual_vapor_pressure_from_dewpoint(dewpoint: float) -> float:
        """ea = 0.6108 * exp(17.27 * Tdew / (Tdew + 237.3))"""
        return 0.6108 * math.exp(17.27 * dewpoint / (dewpoint + 237.3))

    # Net radiation estimation
    @staticmethod
    def net_radiation(
        solar_radiation: float,
        temperature_max: float,
        temperature_min: float,
        humidity: float,
        latitude: float,
        elevation_m: float
    ) -> float:
        """
        Rn = Rns - Rnl

        Rns = (1 - α) * Rs (net solar radiation)
        α = albedo = 0.23 (for grass reference)
        Rnl = net longwave radiation
        """
        # Albedo for grass reference crop
        albedo = 0.23

        # Net solar radiation (MJ/m2/day)
        rns = (1 - albedo) * solar_radiation

        # Stefan-Boltzmann constant
        sigma = 4.903e-9  # MJ/K4/day

        # Mean temperature (K)
        t_mean_k = ((temperature_max + temperature_min) / 2) + 273.16

        # Saturation vapor pressure at max and min temperature
        es_tmax = FAO56Service.saturation_vapor_pressure(temperature_max)
        es_tmin = FAO56Service.saturation_vapor_pressure(temperature_min)

        # Actual vapor pressure
        ea = es_tmin * humidity / 100

        # Clear sky radiation (MJ/m2/day)
        # Rs0 = (0.75 + 2e-5 * z) * Ra
        # For simplicity, estimate Ra from latitude and day of year
        ra = solar_radiation / 0.75  # Approximate extraterrestrial radiation
        rso = (0.75 + 2e-5 * elevation_m) * ra

        # Net longwave radiation (MJ/m2/day)
        rnl = sigma * ((temperature_max + 273.16) ** 4 + (temperature_min + 273.16) ** 4) / 2 * \
              (0.34 - 0.14 * math.sqrt(ea)) * (1.35 * solar_radiation / rso - 0.35)

        # Net radiation (MJ/m2/day)
        rn = rns - rnl

        return round(rn, 2)

    # Soil heat flux (MJ/m2/day)
    @staticmethod
    def soil_heat_flux(
        temperature_current: float,
        temperature_previous: Optional[float] = None,
        day_of_year: int = 1
    ) -> float:
        """
        G = 0.14 * (Tmonth,i-1 - Tmonth,i-2) for monthly
        G ≈ 0 for daily calculations
        """
        if temperature_previous is not None:
            return 0.14 * (temperature_previous - temperature_current)
        return 0.0

    # Wind speed adjustment to 2m height
    @staticmethod
    def wind_speed_2m(wind_speed: float, measurement_height: float = 10.0) -> float:
        """u2 = u_z * 4.87 / ln(67.8 * z - 5.42)"""
        if measurement_height == 2.0:
            return wind_speed
        return wind_speed * 4.87 / math.log(67.8 * measurement_height - 5.42)

    # Main ET0 calculation
    @classmethod
    def calculate_et0(
        cls,
        temperature: float,
        humidity: float,
        solar_radiation: float,
        wind_speed: float,
        wind_height: float = 10.0,
        altitude_m: float = 0.0,
        temperature_max: Optional[float] = None,
        temperature_min: Optional[float] = None,
    ) -> Dict[str, Any]:
        """
        Calculate FAO-56 Penman-Monteith reference evapotranspiration.

        Args:
            temperature: Mean daily air temperature (°C)
            humidity: Mean daily relative humidity (%)
            solar_radiation: Solar radiation (MJ/m2/day)
            wind_speed: Wind speed at measurement height (m/s)
            wind_height: Height of wind measurement (m)
            altitude_m: Station altitude (m)
            temperature_max: Maximum temperature (°C), if available
            temperature_min: Minimum temperature (°C), if available

        Returns:
            Dictionary with ET0 and intermediate values
        """
        # Use mean temperature for max/min if not provided
        if temperature_max is None:
            temperature_max = temperature + 2
        if temperature_min is None:
            temperature_min = temperature - 2

        # Atmospheric pressure (kPa)
        p = cls.atmospheric_pressure(altitude_m)

        # Psychrometric constant (kPa/°C)
        gamma = cls.psychrometric_constant(p)

        # Slope of vapor pressure curve (kPa/°C)
        delta = cls.slope_vapor_pressure_curve(temperature)

        # Saturation vapor pressure (kPa)
        es = cls.mean_saturation_vapor_pressure(temperature_max, temperature_min)

        # Actual vapor pressure (kPa)
        ea = cls.actual_vapor_pressure_from_rh(temperature, humidity)

        # Vapor pressure deficit (kPa)
        vpd = es - ea

        # Net radiation (MJ/m2/day)
        rn = cls.net_radiation(
            solar_radiation, temperature_max, temperature_min,
            humidity, latitude=0, elevation_m=altitude_m
        )

        # Soil heat flux (MJ/m2/day) - approximately 0 for daily
        g = 0.0

        # Wind speed at 2m (m/s)
        u2 = cls.wind_speed_2m(wind_speed, wind_height)

        # FAO-56 Penman-Monteith equation
        # ET0 = [0.408 * Δ * (Rn - G) + γ * (900 / (T + 273)) * u2 * (es - ea)] / [Δ + γ * (1 + 0.34 * u2)]
        numerator = 0.408 * delta * (rn - g) + gamma * (900 / (temperature + 273)) * u2 * vpd
        denominator = delta + gamma * (1 + 0.34 * u2)

        et0 = numerator / denominator

        # Ensure non-negative
        et0 = max(et0, 0)

        return {
            "et0_mm_day": round(et0, 2),
            "inputs": {
                "temperature": temperature,
                "temperature_max": temperature_max,
                "temperature_min": temperature_min,
                "humidity": humidity,
                "solar_radiation": solar_radiation,
                "wind_speed": wind_speed,
                "wind_height": wind_height,
                "altitude_m": altitude_m,
            },
            "intermediate": {
                "atmospheric_pressure_kpa": round(p, 4),
                "psychrometric_constant": round(gamma, 4),
                "slope_vapor_pressure_curve": round(delta, 4),
                "saturation_vapor_pressure_kpa": round(es, 4),
                "actual_vapor_pressure_kpa": round(ea, 4),
                "vapor_pressure_deficit_kpa": round(vpd, 4),
                "net_radiation_mj_m2": round(rn, 2),
                "soil_heat_flux_mj_m2": round(g, 2),
                "wind_speed_2m_ms": round(u2, 2),
            },
            "method": "FAO-56 Penman-Monteith",
        }

    # Crop evapotranspiration (ETc)
    @classmethod
    def calculate_etc(
        cls,
        et0: float,
        kc: float,
        ke: float = 1.0,
    ) -> Dict[str, Any]:
        """
        Calculate crop evapotranspiration.

        ETc = Kc * ET0 (single crop coefficient)
        ETc = (Kcb + Ke) * ET0 (dual crop coefficient)

        Args:
            et0: Reference evapotranspiration (mm/day)
            kc: Crop coefficient (single or basal)
            ke: Evaporation coefficient (default 1.0 for single Kc)

        Returns:
            Dictionary with ETc and details
        """
        etc = (kc + ke) * et0

        return {
            "etc_mm_day": round(etc, 2),
            "et0_mm_day": et0,
            "kc": kc,
            "ke": ke,
            "method": "Dual crop coefficient" if ke != 1.0 else "Single crop coefficient",
        }


# Crop coefficient database (FAO-56 Table 12)
CROP_KC_DATABASE = {
    "maiz": {
        "name": "Maíz",
        "kc_initial": 0.3,
        "kc_mid": 1.15,
        "kc_late": 0.65,
        "cycle_days": 120,
        "stages": {
            "initial": {"days": 25, "kc": 0.3},
            "development": {"days": 40, "kc": 0.3, "kc_end": 1.15},
            "mid_season": {"days": 45, "kc": 1.15},
            "late_season": {"days": 10, "kc": 1.15, "kc_end": 0.65},
        },
    },
    "arroz": {
        "name": "Arroz",
        "kc_initial": 1.05,
        "kc_mid": 1.2,
        "kc_late": 0.9,
        "cycle_days": 150,
        "stages": {
            "initial": {"days": 30, "kc": 1.05},
            "development": {"days": 30, "kc": 1.05, "kc_end": 1.2},
            "mid_season": {"days": 60, "kc": 1.2},
            "late_season": {"days": 30, "kc": 1.2, "kc_end": 0.9},
        },
    },
    "papa": {
        "name": "Papa",
        "kc_initial": 0.5,
        "kc_mid": 1.15,
        "kc_late": 0.75,
        "cycle_days": 120,
        "stages": {
            "initial": {"days": 25, "kc": 0.5},
            "development": {"days": 30, "kc": 0.5, "kc_end": 1.15},
            "mid_season": {"days": 45, "kc": 1.15},
            "late_season": {"days": 20, "kc": 1.15, "kc_end": 0.75},
        },
    },
    "tomate": {
        "name": "Tomate",
        "kc_initial": 0.6,
        "kc_mid": 1.15,
        "kc_late": 0.8,
        "cycle_days": 135,
        "stages": {
            "initial": {"days": 30, "kc": 0.6},
            "development": {"days": 40, "kc": 0.6, "kc_end": 1.15},
            "mid_season": {"days": 45, "kc": 1.15},
            "late_season": {"days": 20, "kc": 1.15, "kc_end": 0.8},
        },
    },
    "frijol": {
        "name": "Frijol",
        "kc_initial": 0.4,
        "kc_mid": 1.1,
        "kc_late": 0.6,
        "cycle_days": 90,
        "stages": {
            "initial": {"days": 20, "kc": 0.4},
            "development": {"days": 25, "kc": 0.4, "kc_end": 1.1},
            "mid_season": {"days": 30, "kc": 1.1},
            "late_season": {"days": 15, "kc": 1.1, "kc_end": 0.6},
        },
    },
    "cafe": {
        "name": "Café",
        "kc_initial": 0.5,
        "kc_mid": 1.05,
        "kc_late": 0.9,
        "cycle_days": 365,
        "stages": {
            "initial": {"days": 60, "kc": 0.5},
            "development": {"days": 90, "kc": 0.5, "kc_end": 1.05},
            "mid_season": {"days": 150, "kc": 1.05},
            "late_season": {"days": 65, "kc": 1.05, "kc_end": 0.9},
        },
    },
    "cacao": {
        "name": "Cacao",
        "kc_initial": 0.5,
        "kc_mid": 1.0,
        "kc_late": 0.85,
        "cycle_days": 365,
        "stages": {
            "initial": {"days": 60, "kc": 0.5},
            "development": {"days": 90, "kc": 0.5, "kc_end": 1.0},
            "mid_season": {"days": 150, "kc": 1.0},
            "late_season": {"days": 65, "kc": 1.0, "kc_end": 0.85},
        },
    },
    "yuca": {
        "name": "Yuca",
        "kc_initial": 0.4,
        "kc_mid": 1.05,
        "kc_late": 0.7,
        "cycle_days": 365,
        "stages": {
            "initial": {"days": 60, "kc": 0.4},
            "development": {"days": 90, "kc": 0.4, "kc_end": 1.05},
            "mid_season": {"days": 150, "kc": 1.05},
            "late_season": {"days": 65, "kc": 1.05, "kc_end": 0.7},
        },
    },
    "platano": {
        "name": "Plátano",
        "kc_initial": 0.4,
        "kc_mid": 1.2,
        "kc_late": 1.0,
        "cycle_days": 365,
        "stages": {
            "initial": {"days": 60, "kc": 0.4},
            "development": {"days": 90, "kc": 0.4, "kc_end": 1.2},
            "mid_season": {"days": 150, "kc": 1.2},
            "late_season": {"days": 65, "kc": 1.2, "kc_end": 1.0},
        },
    },
    "sorgo": {
        "name": "Sorgo",
        "kc_initial": 0.35,
        "kc_mid": 1.1,
        "kc_late": 0.55,
        "cycle_days": 120,
        "stages": {
            "initial": {"days": 20, "kc": 0.35},
            "development": {"days": 35, "kc": 0.35, "kc_end": 1.1},
            "mid_season": {"days": 40, "kc": 1.1},
            "late_season": {"days": 25, "kc": 1.1, "kc_end": 0.55},
        },
    },
}


def get_crop_kc(crop_id: str, day_of_cycle: int = None) -> Dict[str, Any]:
    """
    Get crop coefficient for a specific crop and growth stage.

    Args:
        crop_id: Crop identifier (e.g., 'maiz', 'arroz')
        day_of_cycle: Day number in the growth cycle (optional)

    Returns:
        Dictionary with Kc values
    """
    crop = CROP_KC_DATABASE.get(crop_id)
    if not crop:
        raise ValueError(f"Crop '{crop_id}' not found in database")

    if day_of_cycle is None:
        return {
            "crop_id": crop_id,
            "name": crop["name"],
            "kc_initial": crop["kc_initial"],
            "kc_mid": crop["kc_mid"],
            "kc_late": crop["kc_late"],
            "cycle_days": crop["cycle_days"],
        }

    # Determine growth stage and interpolate Kc
    cumulative_days = 0
    for stage_name, stage_data in crop["stages"].items():
        cumulative_days += stage_data["days"]
        if day_of_cycle <= cumulative_days:
            if "kc_end" in stage_data:
                # Linear interpolation during development/late stage
                stage_start = cumulative_days - stage_data["days"]
                progress = (day_of_cycle - stage_start) / stage_data["days"]
                kc = stage_data["kc"] + (stage_data["kc_end"] - stage_data["kc"]) * progress
            else:
                kc = stage_data["kc"]

            return {
                "crop_id": crop_id,
                "name": crop["name"],
                "stage": stage_name,
                "kc": round(kc, 3),
                "day_of_cycle": day_of_cycle,
            }

    # Past cycle, return late stage Kc
    return {
        "crop_id": crop_id,
        "name": crop["name"],
        "stage": "late_season",
        "kc": crop["kc_late"],
        "day_of_cycle": day_of_cycle,
    }
