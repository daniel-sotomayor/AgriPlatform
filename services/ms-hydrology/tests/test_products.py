"""4.5/4.6/5.4 — Productos hidrológicos (SCS-CN y balance de embalses)."""

from fastapi.testclient import TestClient

from app.main import app
from app.routers import products
from app.services.water_products import (
    classify_runoff,
    classify_trend,
    curve_number,
    extraterrestrial_radiation,
    hargreaves_et0,
    hydrologic_group,
    scs_runoff_mm,
)

client = TestClient(app)

_PAST = [
    {"date": f"2026-09-{d:02d}", "tmax_c": 31.0, "tmin_c": 22.0, "precip_mm": 18.0}
    for d in range(1, 29)
]
_FUTURE = [
    {"date": f"2026-10-{d:02d}", "tmax_c": 32.0, "tmin_c": 23.0, "precip_mm": 2.0}
    for d in range(1, 8)
]
_DRY_PAST = [
    {"date": f"2026-09-{d:02d}", "tmax_c": 34.0, "tmin_c": 24.0, "precip_mm": 0.0}
    for d in range(1, 29)
]


class _FakeMet:
    def __init__(self, past=_PAST, future=_FUTURE):
        self.past = past
        self.future = future

    async def fetch_archive_days(self, lat, lon, days=30):
        return self.past

    async def fetch_forecast_days(self, lat, lon, days=7):
        return self.future


# --- unidades ---

def test_hydrologic_group_texturas():
    assert hydrologic_group("sand") == "A"
    assert hydrologic_group("loam") == "B"
    assert hydrologic_group("silt_loam") == "C"
    assert hydrologic_group("clay") == "D"
    assert hydrologic_group(None) == "B"
    assert hydrologic_group("desconocido") == "B"


def test_curve_number():
    cn, hsg = curve_number("clay")
    assert (cn, hsg) == (88.0, "D")
    cn, _ = curve_number("loam", cn_override=70)
    assert cn == 70.0


def test_scs_runoff_valor_conocido():
    # P=50mm, CN=70 → S=108.86, Q=(50-21.77)^2/(50-21.77+108.86)≈5.81mm
    q = scs_runoff_mm(50.0, 70.0)
    assert abs(q - 5.81) < 0.1


def test_scs_runoff_sin_lluvia_o_bajo_ia():
    assert scs_runoff_mm(0.0, 70.0) == 0.0
    assert scs_runoff_mm(5.0, 70.0) == 0.0  #0.2S =21.77mm


def test_classify_runoff_umbrales():
    assert classify_runoff(0.5) == "Bajo"
    assert classify_runoff(5.0) == "Moderado"
    assert classify_runoff(15.0) == "Alto"
    assert classify_runoff(40.0) == "Muy alto"


def test_radiacion_y_hargreaves_sane():
    ra = extraterrestrial_radiation(8.0, 180)
    assert 0 < ra < 40
    et0 = hargreaves_et0(31.0, 22.0, ra)
    assert 0 < et0 < 15


def test_tendencia_limites():
    assert classify_trend(100.0, 50.0) == "Subiendo"
    assert classify_trend(-100.0, -50.0) == "Bajando"
    assert classify_trend(0.0, 0.0) == "Estable"


# --- API ---

def test_runoff_endpoint(monkeypatch):
    monkeypatch.setattr(products, "met_client", _FakeMet())
    r = client.get("/api/v1/hydrology/runoff?lat=7.99&lon=-67.0&soil_type=loam&days=7")
    assert r.status_code == 200
    body = r.json()
    assert body["method"] == "SCS-CN (USDA-NRCS)"
    assert body["hydrologic_group"] == "B"
    assert body["curve_number"] == 72.0
    assert len(body["days"]) == 7
    assert body["days"][0]["runoff_mm"] == scs_runoff_mm(18.0, 72.0)
    assert body["max_runoff_mm"] >= body["days"][0]["runoff_mm"]
    assert body["recommendations"]
    assert body["sources"]["precipitacion"] == "open-meteo-forecast"


def test_runoff_error_502(monkeypatch):
    class _Boom:
        async def fetch_forecast_days(self, *a, **k):
            raise RuntimeError("sin red")

    monkeypatch.setattr(products, "met_client", _Boom())
    r = client.get("/api/v1/hydrology/runoff?lat=7.99&lon=-67.0")
    assert r.status_code == 502


def test_runoff_422():
    r = client.get("/api/v1/hydrology/runoff?lat=999&lon=-67.0")
    assert r.status_code == 422


def test_reservoir_endpoint_tendencia_subiendo(monkeypatch):
    monkeypatch.setattr(products, "met_client", _FakeMet())
    r = client.get("/api/v1/hydrology/reservoir/balance?lat=7.99&lon=-67.0")
    assert r.status_code == 200
    body = r.json()
    assert body["trend"] == "Subiendo"
    assert body["past30"]["precip_mm"] == 504.0
    assert body["past30"]["et0_mm"] > 0
    assert body["past30"]["balance_mm"] > 0
    assert body["next7"]["precip_mm"] == 14.0
    assert "Hargreaves" in body["method"]
    assert body["sources"]["mediciones"] == "modelo-estimado"


def test_reservoir_tendencia_bajando(monkeypatch):
    monkeypatch.setattr(products, "met_client", _FakeMet(past=_DRY_PAST))
    r = client.get("/api/v1/hydrology/reservoir/balance?lat=7.99&lon=-67.0")
    assert r.status_code == 200
    assert r.json()["trend"] == "Bajando"


def test_reservoir_error_502(monkeypatch):
    class _Boom:
        async def fetch_archive_days(self, *a, **k):
            raise RuntimeError("sin red")

        async def fetch_forecast_days(self, *a, **k):
            raise RuntimeError("sin red")

    monkeypatch.setattr(products, "met_client", _Boom())
    r = client.get("/api/v1/hydrology/reservoir/balance?lat=7.99&lon=-67.0")
    assert r.status_code == 502
