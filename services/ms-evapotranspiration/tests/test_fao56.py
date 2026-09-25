"""
Tests for FAO-56 Evapotranspiration Calculator
SCIP-001 - Evapotranspiration & Irrigation Engine
"""
import pytest
import math
from app.services.fao56 import FAO56Service, get_crop_kc, CROP_KC_DATABASE


class TestFAO56Service:
    """Tests for FAO-56 Penman-Monteith calculations."""

    def test_atmospheric_pressure_sea_level(self):
        """Test atmospheric pressure at sea level."""
        p = FAO56Service.atmospheric_pressure(0)
        assert abs(p - 101.3) < 0.1

    def test_atmospheric_pressure_altitude(self):
        """Test atmospheric pressure at 1000m altitude."""
        p = FAO56Service.atmospheric_pressure(1000)
        assert 88 < p < 92

    def test_psychrometric_constant(self):
        """Test psychrometric constant calculation."""
        gamma = FAO56Service.psychrometric_constant(101.3)
        assert abs(gamma - 0.0673) < 0.001

    def test_slope_vapor_pressure_curve(self):
        """Test slope of vapor pressure curve."""
        delta = FAO56Service.slope_vapor_pressure_curve(25)
        assert 0.18 < delta < 0.19

    def test_saturation_vapor_pressure(self):
        """Test saturation vapor pressure at 25°C."""
        es = FAO56Service.saturation_vapor_pressure(25)
        assert abs(es - 3.169) < 0.01

    def test_mean_saturation_vapor_pressure(self):
        """Test mean saturation vapor pressure."""
        es_mean = FAO56Service.mean_saturation_vapor_pressure(30, 20)
        assert 2.5 < es_mean < 4.0

    def test_actual_vapor_pressure_from_rh(self):
        """Test actual vapor pressure from relative humidity."""
        ea = FAO56Service.actual_vapor_pressure_from_rh(25, 50)
        assert 1.0 < ea < 2.0

    def test_wind_speed_2m(self):
        """Test wind speed adjustment to 2m height."""
        u2 = FAO56Service.wind_speed_2m(5.0, 10.0)
        assert 3.0 < u2 < 4.0

    def test_wind_speed_2m_no_adjustment(self):
        """Test wind speed at 2m (no adjustment needed)."""
        u2 = FAO56Service.wind_speed_2m(5.0, 2.0)
        assert u2 == 5.0

    def test_calculate_et0_tropical(self):
        """Test ET0 calculation for tropical conditions."""
        result = FAO56Service.calculate_et0(
            temperature=28,
            humidity=70,
            solar_radiation=20,
            wind_speed=2.0,
            wind_height=2.0,
            altitude_m=100,
        )
        assert result["et0_mm_day"] > 4.0
        assert result["et0_mm_day"] < 8.0
        assert result["method"] == "FAO-56 Penman-Monteith"

    def test_calculate_et0_arid(self):
        """Test ET0 calculation for arid conditions."""
        result = FAO56Service.calculate_et0(
            temperature=35,
            humidity=20,
            solar_radiation=25,
            wind_speed=3.0,
            wind_height=2.0,
            altitude_m=500,
        )
        assert result["et0_mm_day"] > 6.0

    def test_calculate_etc_single_kc(self):
        """Test ETc calculation with single crop coefficient."""
        # When ke=0 (no evaporation), ETc = Kc * ET0
        result = FAO56Service.calculate_etc(et0=5.0, kc=1.15, ke=0)
        assert result["etc_mm_day"] == 5.75
        assert result["kc"] == 1.15

    def test_calculate_etc_dual_kc(self):
        """Test ETc calculation with dual crop coefficient."""
        # ETc = (Kcb + Ke) * ET0 = (0.9 + 0.3) * 5.0 = 6.0
        result = FAO56Service.calculate_etc(et0=5.0, kc=0.9, ke=0.3)
        assert result["etc_mm_day"] == 6.0
        assert result["method"] == "Dual crop coefficient"


class TestCropKcDatabase:
    """Tests for crop coefficient database."""

    def test_crop_kc_database_has_crops(self):
        """Test that database has all required crops."""
        required_crops = ["maiz", "arroz", "papa", "tomate", "frijol", 
                         "cafe", "cacao", "yuca", "platano", "sorgo"]
        for crop in required_crops:
            assert crop in CROP_KC_DATABASE

    def test_get_crop_kc_maiz(self):
        """Test getting Kc for maize."""
        result = get_crop_kc("maiz")
        assert result["name"] == "Maíz"
        assert result["kc_initial"] == 0.3
        assert result["kc_mid"] == 1.15

    def test_get_crop_kc_by_day(self):
        """Test getting Kc by day of cycle."""
        # Maize at day 60 (development stage)
        result = get_crop_kc("maiz", day_of_cycle=60)
        assert result["stage"] == "development"
        assert 0.3 < result["kc"] < 1.15

    def test_get_crop_kc_invalid_crop(self):
        """Test getting Kc for invalid crop."""
        with pytest.raises(ValueError):
            get_crop_kc("invalid_crop")


class TestIrrigationEngine:
    """Tests for irrigation calculations."""

    def setup_method(self):
        from app.services.irrigation_engine import IrrigationEngine
        self.engine = IrrigationEngine()

    def test_effective_rainfall_usda_scs(self):
        """Test effective rainfall calculation."""
        pe = self.engine.effective_rainfall_usda_scs(50)
        assert 30 < pe < 50

    def test_effective_rainfall_no_rain(self):
        """Test effective rainfall with no rain."""
        pe = self.engine.effective_rainfall_usda_scs(0)
        assert pe == 0

    def test_net_irrigation_requirement(self):
        """Test net irrigation requirement."""
        nir = self.engine.net_irrigation_requirement(etc_mm=5.0, effective_rainfall_mm=2.0)
        assert nir == 3.0

    def test_net_irrigation_requirement_negative(self):
        """Test net irrigation requirement when rain exceeds ETc."""
        nir = self.engine.net_irrigation_requirement(etc_mm=2.0, effective_rainfall_mm=5.0)
        assert nir == 0

    def test_gross_irrigation_requirement(self):
        """Test gross irrigation requirement."""
        gir = self.engine.gross_irrigation_requirement(nir_mm=3.0, application_efficiency=0.9)
        assert abs(gir - 3.33) < 0.01

    def test_water_volume_per_hectare(self):
        """Test water volume conversion."""
        vol = self.engine.water_volume_per_hectare(gir_mm=10)
        assert vol["m3_per_ha"] == 100
        assert vol["liters_per_ha"] == 100000

    def test_soil_water_balance(self):
        """Test soil water balance calculation."""
        result = self.engine.soil_water_balance(
            field_capacity=30,
            wilting_point=15,
            current_moisture=25,
            etc_mm=5.0,
            rainfall_mm=2.0,
            irrigation_mm=0,
            root_depth_m=1.0,
        )
        assert result["field_capacity_mm"] == 300
        assert result["wilting_point_mm"] == 150

    def test_irrigation_schedule_generation(self):
        """Test irrigation schedule generation."""
        result = self.engine.generate_irrigation_schedule(
            etc_daily=[5.0, 5.0, 5.0, 5.0, 5.0],
            rainfall_forecast=[0, 0, 10, 0, 0],
            field_capacity=30,
            wilting_point=15,
            current_moisture=25,
            root_depth_m=1.0,
            irrigation_method="drip",
            crop_id="maiz",
        )
        assert result["summary"]["total_days"] == 5
        assert result["summary"]["irrigation_method"] == "drip"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
