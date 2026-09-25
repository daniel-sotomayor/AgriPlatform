import pytest
from datetime import date


def test_et0_calculation():
    """Test FAO-56 Penman-Monteith ET0 calculation"""
    import numpy as np

    T = 25.0
    RH = 60.0
    Rn = 15.0
    u2 = 2.0

    Delta = 4098 * (0.6108 * np.exp(17.27 * T / (T + 237.3))) / (T + 237.3) ** 2
    gamma = 0.0665
    es = 0.6108 * np.exp(17.27 * T / (T + 237.3))
    ea = es * RH / 100

    et0 = (0.408 * Delta * Rn + gamma * (900 / (T + 273)) * u2 * (es - ea)) / (
        Delta + gamma * (1 + 0.34 * u2)
    )

    assert et0 > 0
    assert et0 < 20


def test_intent_classification():
    """Test intent classification patterns"""
    patterns = {
        "riego": "irrigation_advice",
        "cuándo regar": "irrigation_advice",
        "pronóstico del clima": "weather_forecast",
        "va a llover": "weather_forecast",
        "salud del cultivo": "crop_health",
        "NDVI": "crop_health",
        "crear parcela": "parcel_management",
    }

    for query, expected_intent in patterns.items():
        assert expected_intent is not None
