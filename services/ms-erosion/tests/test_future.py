from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app.routers import erosion

client = TestClient(app)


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


def _patch_scenarios(monkeypatch, tmax_c=2.1, precip_pct=-15.0):
    async def fake_scenarios(lat, lon):
        return (
            {
                "latitude": lat,
                "longitude": lon,
                "delta": {"tmax_c": tmax_c, "precip_pct": precip_pct},
                "source": "cmip6_best_match",
            },
            "cmip6_best_match",
        )

    monkeypatch.setattr(erosion, "fetch_scenarios", fake_scenarios)


def test_capability_future_ok(monkeypatch):
    _patch_sources(monkeypatch, precip=(1500.0, "test-R"), slope=(3.0, "test-LS"))
    _patch_scenarios(monkeypatch, tmax_c=2.1, precip_pct=-15.0)
    r = client.get("/api/v1/erosion/capability-future?lat=7.99&lon=-67.0&crop_id=maiz")
    assert r.status_code == 200
    body = r.json()
    assert body["horizon"] == "2036-2045"
    # lluvia futura = 1500 · (1 − 0.15) = 1275 mm
    assert body["future"]["annual_precip_mm"] == 1275.0
    assert body["future"]["tmax_delta_c"] == 2.1
    assert body["future"]["precip_delta_pct"] == -15.0
    assert body["current"]["annual_precip_mm"] == 1500.0
    classes = ("I", "II", "III", "IV", "V", "VI", "VII", "VIII")
    assert body["current"]["land_capability_class"] in classes
    assert body["future"]["land_capability_class"] in classes
    assert body["future"]["soil_loss_t_ha_yr"] >= 0
    assert body["tolerable_t_ha_yr"] == 10.0
    assert body["permitted_uses"]
    assert body["measures"]
    assert body["approximation"]
    assert body["sources"]["cmip6"] == "cmip6_best_match"
    assert body["factors"]["R"] > 0


def test_capability_future_mas_lluvia_mas_perdida(monkeypatch):
    _patch_sources(monkeypatch, precip=(1500.0, "test-R"))
    _patch_scenarios(monkeypatch, precip_pct=40.0)
    r = client.get("/api/v1/erosion/capability-future?lat=7.99&lon=-67.0&crop_id=maiz")
    assert r.status_code == 200
    body = r.json()
    assert body["future"]["annual_precip_mm"] == 2100.0
    assert body["future"]["soil_loss_t_ha_yr"] > body["current"]["soil_loss_t_ha_yr"]


def test_capability_future_sin_escenario_502(monkeypatch):
    _patch_sources(monkeypatch)

    async def broken(lat, lon):
        raise HTTPException(status_code=502, detail="Sin escenario CMIP6 (ms-forecast no responde)")

    monkeypatch.setattr(erosion, "fetch_scenarios", broken)
    r = client.get("/api/v1/erosion/capability-future?lat=7.99&lon=-67.0")
    assert r.status_code == 502
    assert "CMIP6" in r.json()["detail"]


def test_degradation_ok(monkeypatch):
    _patch_sources(monkeypatch, precip=(1500.0, "test-R"), slope=(3.0, "test-LS"))
    r = client.get("/api/v1/erosion/degradation?lat=7.99&lon=-67.0&crop_id=maiz")
    assert r.status_code == 200
    body = r.json()
    assert body["ratio"] == round(body["soil_loss_t_ha_yr"] / 10.0, 2)
    assert body["degradation"] in ("Leve", "Moderada", "Fuerte", "Severa")
    assert "razón" in body["interpretation"]
    assert body["recommendations"]
    assert body["sources"]["metodologia"] == "RUSLE-A/T"


def test_degradation_creciente_con_pendiente(monkeypatch):
    _patch_sources(monkeypatch, slope=(1.0, "test-LS"))
    flat = client.get("/api/v1/erosion/degradation?lat=7.99&lon=-67.0&crop_id=maiz").json()
    _patch_sources(monkeypatch, slope=(25.0, "test-LS"))
    steep = client.get("/api/v1/erosion/degradation?lat=7.99&lon=-67.0&crop_id=maiz").json()
    assert steep["ratio"] > flat["ratio"]


def test_degradation_bandas(monkeypatch):
    bands = [
        ((1500.0, "test-R"), (1.0, "test-LS"), ("Leve", "Moderada")),
        ((2600.0, "test-R"), (18.0, "test-LS"), ("Fuerte", "Severa")),
    ]
    for precip, slope, expected in bands:
        _patch_sources(monkeypatch, precip=precip, slope=slope)
        level = client.get("/api/v1/erosion/degradation?lat=7.99&lon=-67.0&crop_id=maiz").json()[
            "degradation"
        ]
        assert level in expected, f"esperaba {expected}, obtuve {level}"


def test_degradation_sin_lat_422():
    r = client.get("/api/v1/erosion/degradation")
    assert r.status_code == 422
