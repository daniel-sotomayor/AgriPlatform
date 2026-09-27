from app.services.fallbacks import nasa_current_from_daily, parse_metno_forecast


def test_nasa_current_from_daily_convierte_unidades():
    daily = {
        "temperature_2m": 28.5,
        "humidity_2m": 75.0,
        "solar_radiation": 15.0,  # MJ/m²/día
        "wind_speed_2m": 3.6,  # km/h→el servicio ya lo deja en la unidad que trae
        "precipitation_mm": 4.2,
    }
    out = nasa_current_from_daily(7.99, -67.0, daily, "2026-09-25")
    cur = out["current"]
    assert cur["temperature_2m"] == 28.5
    assert cur["humidity_2m"] == 75.0
    assert abs(cur["solar_radiation"] - 15.0 / 0.0864) < 0.01
    assert cur["precipitation_mm"] == 4.2
    assert out["source"] == "nasa_power (2026-09-25)"


def test_nasa_current_sin_datos_lanza_error():
    try:
        nasa_current_from_daily(7.99, -67.0, {"temperature_2m": None}, "2026-09-27")
        assert False, "debería lanzar ValueError"
    except ValueError as e:
        assert "sin datos" in str(e)


def _entry(iso, temp, hum, wind, precip1h=None):
    details = {
        "air_temperature": temp,
        "relative_humidity": hum,
        "wind_speed": wind,
    }
    data: dict = {"instant": {"details": details}}
    if precip1h is not None:
        data["next_1_hours"] = {"details": {"precipitation_amount": precip1h}}
    return {"time": iso, "data": data}


def test_parse_metno_agrupa_por_dia_local():
    # 27-Sep 22Z y 23Z → 27-Sep local (UTC-5); 28-Sep 00Z..03Z → 27-Sep local
    series = [
        _entry("2026-09-27T22:00:00Z", 30.0, 70, 3.0, 0.0),
        _entry("2026-09-27T23:00:00Z", 28.0, 75, 4.0, 1.0),
        _entry("2026-09-28T00:00:00Z", 26.0, 80, 2.0, 0.5),
        _entry("2026-09-28T01:00:00Z", 24.0, 85, 1.0, 0.0),
        _entry("2026-09-28T02:00:00Z", 23.0, 88, 1.5, 0.0),
        _entry("2026-09-28T03:00:00Z", 22.0, 90, 1.0, 0.0),
        # día siguiente local (28-Sep 10Z → 28-Sep 05 local)
        _entry("2026-09-28T10:00:00Z", 27.0, 70, 5.0, 0.0),
        _entry("2026-09-28T11:00:00Z", 29.0, 68, 6.0, 0.0),
        _entry("2026-09-28T12:00:00Z", 31.0, 65, 7.0, 2.0),
        _entry("2026-09-28T13:00:00Z", 32.0, 60, 8.0, 0.0),
    ]
    days = parse_metno_forecast(series, days=7)

    assert len(days) == 2
    d1 = days[0]
    assert d1["date"] == "2026-09-27"  # 6 horas locales en el día
    assert d1["temperature_max"] == 30.0
    assert d1["temperature_min"] == 22.0
    assert d1["precipitation_mm"] == 1.5  # 1.0 + 0.5
    assert d1["humidity"] == 81  # media 70..90
    # prob = horas con lluvia>0.2 / total = 2/6
    assert d1["precipitation_probability"] == 33

    d2 = days[1]
    assert d2["date"] == "2026-09-28"
    assert d2["temperature_max"] == 32.0
    assert d2["precipitation_mm"] == 2.0


def test_parse_metno_ignora_dias_casi_vacios():
    series = [
        _entry("2026-09-28T10:00:00Z", 27.0, 70, 5.0, 0.0),
        _entry("2026-09-28T11:00:00Z", 29.0, 68, 6.0, 0.0),
    ]
    days = parse_metno_forecast(series, days=7)
    assert days == []  # solo 2 horas → se descarta


def test_parse_metno_sin_precip_y_vacio():
    assert parse_metno_forecast([], days=3) == []
