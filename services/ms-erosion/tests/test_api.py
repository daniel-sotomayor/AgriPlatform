from fastapi.testclient import TestClient

from app.main import app
from app.routers import erosion

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["agent"] == "SCIP-002"


def _patch_sources(monkeypatch, precip=(1500.0, "test-R"), slope=(3.0, "test-LS")):
    async def fake_precip(lat, lon):
        return precip

    async def fake_soil(lat, lon, soil_type=None):
        return (
            {"sand": 40.0, "silt": 40.0, "clay": 20.0, "om": 2.0, "usda_class": "loam"},
            "test-K",
        )

    async def fake_slope(lat, lon):
        return slope

    monkeypatch.setattr(erosion, "fetch_annual_precip", fake_precip)
    monkeypatch.setattr(erosion, "fetch_soil", fake_soil)
    monkeypatch.setattr(erosion, "fetch_slope_pct", fake_slope)


def test_rusle_endpoint(monkeypatch):
    _patch_sources(monkeypatch)
    r = client.get("/api/v1/erosion/rusle?lat=7.99&lon=-67.0&crop_id=maiz&practice=none")
    assert r.status_code == 200
    body = r.json()
    f = body["factors"]
    # consistencia A = R·K·LS·C·P
    expected = round(f["R"] * f["K"] * f["LS"] * f["C"] * f["P"], 2)
    assert abs(body["soil_loss_t_ha_yr"] - expected) < 0.05
    assert body["classification"] in ("Leve", "Moderada", "Severa", "Extrema")
    assert body["tolerable_t_ha_yr"] == 10.0
    assert body["inputs"]["sand_pct"] == 40.0
    assert body["sources"]["R"] == "test-R"
    assert body["recommendations"]


def test_rusle_practica_reduce_perdida(monkeypatch):
    _patch_sources(monkeypatch)
    r1 = client.get("/api/v1/erosion/rusle?lat=7.99&lon=-67.0&practice=none")
    r2 = client.get("/api/v1/erosion/rusle?lat=7.99&lon=-67.0&practice=terrace")
    assert r1.status_code == r2.status_code == 200
    assert r2.json()["soil_loss_t_ha_yr"] < r1.json()["soil_loss_t_ha_yr"]


def test_rusle_practica_invalida_422(monkeypatch):
    r = client.get("/api/v1/erosion/rusle?lat=7.99&lon=-67.0&practice=voladora")
    assert r.status_code == 422


def test_rusle_sin_datos_502(monkeypatch):
    _patch_sources(monkeypatch, precip=(None, "indisponible"), slope=(None, "neutro"))
    r = client.get("/api/v1/erosion/rusle?lat=7.99&lon=-67.0")
    assert r.status_code == 502
