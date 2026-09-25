"""
Tests for Hydrology Engine
DINT-004 - Hydrological & Water Resources Agent
"""
import pytest
from datetime import date
from app.services.hydrology_engine import HydrologyEngine


class TestHydrologyEngine:
    """Tests for hydrological calculations."""

    def setup_method(self):
        self.engine = HydrologyEngine()

    def test_flow_statistics(self):
        """Test flow statistics calculation."""
        flows = [100, 150, 200, 120, 180, 90, 210, 160, 140, 170]
        result = self.engine.calculate_flow_statistics(flows)
        
        assert result["count"] == 10
        assert 100 < result["mean_cfs"] < 200
        assert result["min_cfs"] == 90
        assert result["max_cfs"] == 210

    def test_flow_statistics_empty(self):
        """Test flow statistics with empty data."""
        result = self.engine.calculate_flow_statistics([])
        assert "error" in result

    def test_flow_duration_analysis(self):
        """Test flow duration analysis."""
        flows = [100 + i * 10 for i in range(100)]
        result = self.engine.flow_duration_analysis(flows)
        
        assert "exceedance_flows" in result
        assert "flow_duration_curve" in result
        assert result["total_days"] == 100

    def test_cfs_to_m3s(self):
        """Test CFS to m3/s conversion."""
        m3s = self.engine.cfs_to_m3s(100)
        assert abs(m3s - 2.8317) < 0.01

    def test_cfs_to_liters_per_day(self):
        """Test CFS to liters/day conversion."""
        lpd = self.engine.cfs_to_liters_per_day(100)
        assert lpd > 200000000

    def test_cfs_to_monthly_volume_m3(self):
        """Test CFS to monthly volume conversion."""
        vol = self.engine.cfs_to_monthly_volume_m3(100)
        assert vol > 5000000  # ~7 million m3 for 100 cfs over 30 days

    def test_hydrological_index_normal(self):
        """Test hydrological index for normal conditions."""
        flows = [100] * 365
        result = self.engine.calculate_hydrological_index(
            flows, date(2026, 6, 15)
        )
        assert result["classification"] == "Normal"
        assert result["severity"] == 0

    def test_flow_projections_baseline(self):
        """Test flow projections for baseline scenario."""
        flows = [100 + i * 0.01 for i in range(365)]
        result = self.engine.interpolate_flow_projections(
            flows, years_forward=5, scenario="baseline"
        )
        assert result["projection_years"] == 5
        assert result["scenario"] == "baseline"
        assert "current" in result
        assert "projected" in result

    def test_flow_projections_insufficient_data(self):
        """Test flow projections with insufficient data."""
        flows = [100] * 100
        result = self.engine.interpolate_flow_projections(flows)
        assert "error" in result

    def test_classify_flow_for_irrigation_abundant(self):
        """Test flow classification for abundant conditions."""
        result = self.engine.classify_flow_for_irrigation(
            current_flow_cfs=200,
            historical_mean_cfs=100,
            historical_p10_cfs=50,
            historical_p90_cfs=150,
        )
        assert result["status"] == "Abundant"
        assert result["restriction_level"] == 0

    def test_classify_flow_for_irrigation_critical(self):
        """Test flow classification for critical conditions."""
        result = self.engine.classify_flow_for_irrigation(
            current_flow_cfs=30,
            historical_mean_cfs=100,
            historical_p10_cfs=50,
            historical_p90_cfs=150,
        )
        assert result["status"] == "Critical"
        assert result["restriction_level"] == 3

    def test_classify_flow_for_irrigation_normal(self):
        """Test flow classification for normal conditions."""
        result = self.engine.classify_flow_for_irrigation(
            current_flow_cfs=100,
            historical_mean_cfs=100,
            historical_p10_cfs=50,
            historical_p90_cfs=150,
        )
        assert result["status"] == "Normal"
        assert result["restriction_level"] == 0


class TestUSGSClient:
    """Tests for USGS Water Services client."""

    def setup_method(self):
        from app.services.usgs_client import USGSClient
        self.client = USGSClient()

    def test_parse_flow_data_empty(self):
        """Test parsing empty flow data."""
        result = self.client.parse_flow_data({})
        assert result == []

    def test_parse_flow_data_with_values(self):
        """Test parsing flow data with values."""
        raw_data = {
            "value": {
                "timeSeries": [{
                    "sourceInfo": {
                        "siteName": "Test River",
                        "siteCode": [{"value": "1234567"}],
                    },
                    "values": [{
                        "value": [
                            {"dateTime": "2026-01-01", "value": "100", "qualifiers": []},
                            {"dateTime": "2026-01-02", "value": "150", "qualifiers": []},
                        ]
                    }]
                }]
            }
        }
        result = self.client.parse_flow_data(raw_data)
        assert result["site_name"] == "Test River"
        assert len(result["values"]) == 2


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
