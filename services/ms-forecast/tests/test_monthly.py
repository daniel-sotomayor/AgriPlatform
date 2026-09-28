"""3.1/3.2 — Pronóstico mensual a12 meses (short/medium/long)."""

from datetime import date

from fastapi.testclient import TestClient

from app.main import app
from app.routers import forecast
from app.services.monthly import build_monthly

client = TestClient(app)

_CLIM = {
    "latitude": 7.99,
    "longitude": -67.0,
    "months": [
        {
            "month": i + 1,
            "label": lbl,
            "precip_mm": 100.0 + i,
            "tmean_c": 20.0 + i,
            "tmax_c": 30.0 + i,
            "tmin_c": 15.0 + i,
        }
        for i, lbl in enumerate(("Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"))
    ],
    "annual_precip_mm": 1806.0,
    "annual_tmean_c": 25.5,
    "source": "nasa-power-climatology",
}

_FC = [
    {"date": f"2026-10-{d + 1:02d}", "precip_mm": 10.0, "tmax_c": 32.0, "tmin_c": 22.0, "tmean_c": 27.0}
    for d in range(16)
]

_SCEN = {"delta": {"tmax_c": 2.0, "tmin_c": 1.0, "precip_pct": 10.0}, "source": "cmip6_best_match"}

_TODAY = date(2026, 10, 10)


# --- unidades build_monthly ---

def test_build_buckets_y_totales():
    data = build_monthly(_CLIM, _FC, _SCEN, today=_TODAY)
    assert len(data["short"]) == 2
    assert len(data["medium"]) == 4
    assert len(data["long"]) == 6
    assert [p["month"] for p in data["short"] + data["medium"] + data["long"]] == list(range(1, 13))


def test_build_short_con_prevision():
    data = build_monthly(_CLIM, _FC, _SCEN, today=_TODAY)
    m1 = data["short"][0]
    # mes en curso = Oct (índice 9): previsión 16 días → rate 10 mm/día
    assert m1["calendar_month"] == 10
    assert m1["label"] == "Oct"
    assert m1["basis"] == "pronostico"
    alpha = 16 / 31
    projected = 10.0 * 31
    expected = round(alpha * projected + (1 - alpha) * 109.0, 1)
    assert m1["precip_mm"] == expected
    assert m1["tmean_c"] == round(alpha * 27.0 + (1 - alpha) * 29.0, 1)
    # mes 2 = noviembre, solo climatología
    m2 = data["short"][1]
    assert m2["calendar_month"] == 11
    assert m2["basis"] == "climatologia"
    assert m2["precip_mm"] == 110.0


def test_build_sin_prevision_degrada():
    data = build_monthly(_CLIM, None, _SCEN, today=_TODAY)
    m1 = data["short"][0]
    assert m1["basis"] == "climatologia"
    assert m1["precip_mm"] == 109.0


def test_build_medium_climatologia():
    data = build_monthly(_CLIM, _FC, _SCEN, today=_TODAY)
    assert all(p["basis"] == "climatologia" for p in data["medium"])
    assert data["medium"][0]["calendar_month"] == 12  # k=3 → Dic


def test_build_long_cmip6():
    data = build_monthly(_CLIM, _FC, _SCEN, today=_TODAY)
    for p in data["long"]:
        assert p["basis"] == "cmip6"
        clim_p = _CLIM["months"][p["calendar_month"] - 1]["precip_mm"]
        assert p["precip_mm"] == round(clim_p * 1.1, 1)
        assert p["tmax_c"] == round(_CLIM["months"][p["calendar_month"] - 1]["tmax_c"] + 2.0, 1)
        assert p["tmin_c"] == round(_CLIM["months"][p["calendar_month"] - 1]["tmin_c"] + 1.0, 1)
        assert p["tmean_c"] == round(_CLIM["months"][p["calendar_month"] - 1]["tmean_c"] + 1.5, 1)


def test_build_sin_escenarios_long_climatologia():
    data = build_monthly(_CLIM, _FC, None, today=_TODAY)
    assert all(p["basis"] == "climatologia" for p in data["long"])
    assert data["long"][0]["precip_mm"] == _CLIM["months"][data["long"][0]["calendar_month"] - 1]["precip_mm"]


def test_build_wrap_de_anio():
    # 1 de enero: mes1=Ene … mes12=Dic
    data = build_monthly(_CLIM, None, None, today=date(2026, 1, 1))
    labels = [p["label"] for p in data["short"] + data["medium"] + data["long"]]
    assert labels == ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]


# --- API ---

def _patch(monkeypatch, fc=_FC, scen=_SCEN):
    async def fake_clim(lat, lon):
        return dict(_CLIM, latitude=lat, longitude=lon)

    async def fake_fc(lat, lon, days=16):
        return fc

    async def fake_scen(lat, lon):
        return scen

    monkeypatch.setattr(forecast, "fetch_climatology", fake_clim)
    monkeypatch.setattr(forecast, "fetch_forecast_days", fake_fc)
    monkeypatch.setattr(forecast, "get_scenarios", fake_scen)


def test_monthly_endpoint(monkeypatch):
    _patch(monkeypatch)
    r = client.get("/api/v1/forecast/monthly?lat=7.99&lon=-67.0")
    assert r.status_code == 200
    body = r.json()
    assert len(body["short"]) == 2
    assert len(body["medium"]) == 4
    assert len(body["long"]) == 6
    assert body["short"][0]["basis"] == "pronostico"
    assert all(p["basis"] == "cmip6" for p in body["long"])
    assert body["sources"]["short"] == "open-meteo-forecast+nasa-power"
    assert body["sources"]["long"] == "cmip6-best-match+nasa-power"
    assert all(p["basis"] in ("pronostico", "climatologia", "cmip6") for p in body["short"] + body["medium"] + body["long"])


def test_monthly_endpoint_sin_prevision_y_escenario(monkeypatch):
    _patch(monkeypatch, fc=None, scen=None)
    r = client.get("/api/v1/forecast/monthly?lat=7.99&lon=-67.0")
    assert r.status_code == 200
    body = r.json()
    assert all(p["basis"] == "climatologia" for p in body["short"] + body["medium"] + body["long"])
    assert body["sources"]["short"] == "nasa-power-climatology"
    assert body["sources"]["long"] == "nasa-power-climatology"


def test_monthly_endpoint_502_sin_climatologia(monkeypatch):
    async def boom(lat, lon):
        raise RuntimeError("sin red")

    monkeypatch.setattr(forecast, "fetch_climatology", boom)
    r = client.get("/api/v1/forecast/monthly?lat=7.99&lon=-67.0")
    assert r.status_code == 502
    assert "NASA POWER" in r.json()["detail"]


def test_monthly_endpoint_422():
    r = client.get("/api/v1/forecast/monthly?lat=999&lon=-67.0")
    assert r.status_code == 422
