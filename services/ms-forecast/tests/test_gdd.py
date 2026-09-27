from app.services.gdd import compute_gdd


def test_gdd_basico():
    days = [
        {"date": "2026-09-27", "temperature_max": 30.0, "temperature_min": 20.0},
        {"date": "2026-09-28", "temperature_max": 25.0, "temperature_min": 15.0},
    ]
    out = compute_gdd(days, base=10.0)
    assert out[0]["gdd"] == 15.0  # (30+20)/2 - 10
    assert out[1]["gdd"] == 10.0
    assert out[1]["accumulated"] == 25.0


def test_gdd_bajo_base():
    days = [{"date": "d", "temperature_max": 12.0, "temperature_min": 8.0}]
    out = compute_gdd(days, base=15.0)
    assert out[0]["gdd"] == 0.0  # media 10 < base 15
    assert out[0]["accumulated"] == 0.0


def test_gdd_ignora_dias_sin_temperatura():
    days = [
        {"date": "a", "temperature_max": None, "temperature_min": 20.0},
        {"date": "b", "temperature_max": 30.0, "temperature_min": 20.0},
    ]
    out = compute_gdd(days, base=10.0)
    assert len(out) == 1
    assert out[0]["date"] == "b"
