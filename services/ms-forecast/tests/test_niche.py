"""5.5 — Aptitud agroclimática (niche) sobre climatología NASA POWER."""

from fastapi.testclient import TestClient

from app.main import app
from app.routers import forecast
from app.services.niche import CROPS, classify_score, evaluate_niche, variable_score

client = TestClient(app)

_CLIM_OK = {
    "latitude": 7.99,
    "longitude": -67.0,
    "months": [],
    "annual_precip_mm": 1200.0,
    "annual_tmean_c": 26.0,
    "source": "nasa-power-climatology",
}


# --- unidades ---

def test_classify_score_umbrales():
    assert classify_score(80) == "Muy adecuado"
    assert classify_score(79.9) == "Adecuado"
    assert classify_score(60) == "Adecuado"
    assert classify_score(59.9) == "Limitado"
    assert classify_score(40) == "Limitado"
    assert classify_score(39.9) == "No adecuado"


def test_variable_score_dentro_del_rango():
    score, note = variable_score(25.0, 17.0, 30.0, "Temperatura")
    assert score == 100
    assert note is None


def test_variable_score_por_debajo():
    score, note = variable_score(10.0, 17.0, 30.0, "Temperatura")
    assert 0 <= score < 100
    assert "bajo el rango" in note
    assert "Temperatura" in note


def test_variable_score_por_encima_lejos():
    score, note = variable_score(1000.0, 17.0, 30.0, "Temperatura")
    assert score == 0
    assert "por encima" in note


def test_evaluate_niche_orden_y_top():
    clim = {"annual_tmean_c": 26.0, "annual_precip_mm": 1200.0}
    crops = evaluate_niche(clim, limit=10)
    assert len(crops) == len(CROPS) == 10
    scores = [c["score"] for c in crops]
    assert scores == sorted(scores, reverse=True)
    assert all(0 <= s <= 100 for s in scores)
    assert all(c["classification"] in ("Muy adecuado", "Adecuado", "Limitado", "No adecuado") for c in crops)
    assert all(c["notes"] for c in crops)


def test_evaluate_niche_maiz_favorable():
    clim = {"annual_tmean_c": 26.0, "annual_precip_mm": 1200.0}
    maiz = next(c for c in evaluate_niche(clim) if c["crop_id"] == "maiz")
    assert maiz["score"] == 100
    assert maiz["classification"] == "Muy adecuado"
    assert maiz["notes"] == ["Temperatura y lluvia dentro de los rangos óptimos del cultivo"]


def test_evaluate_niche_limit():
    clim = {"annual_tmean_c": 26.0, "annual_precip_mm": 1200.0}
    assert len(evaluate_niche(clim, limit=3)) == 3
    assert len(evaluate_niche(clim, limit=99)) == 10


def test_evaluate_niche_clima_calido_seco_penaliza():
    clim = {"annual_tmean_c": 34.0, "annual_precip_mm": 300.0}
    crops = evaluate_niche(clim)
    by_id = {c["crop_id"]: c for c in crops}
    maiz = by_id["maiz"]
    arroz = by_id["arroz"]
    papa = by_id["papa"]
    assert maiz["classification"] != "Muy adecuado"
    assert arroz["score"] < maiz["score"]
    assert arroz["classification"] in ("Limitado", "No adecuado")
    assert any("Precipitación" in n for n in arroz["notes"])
    assert papa["classification"] in ("Limitado", "No adecuado")


# --- API ---

def test_niche_endpoint(monkeypatch):
    async def fake(lat, lon):
        return dict(_CLIM_OK, latitude=lat, longitude=lon)

    monkeypatch.setattr(forecast, "fetch_climatology", fake)
    r = client.get("/api/v1/forecast/niche?lat=7.99&lon=-67.0")
    assert r.status_code == 200
    body = r.json()
    assert body["annual_tmean_c"] == 26.0
    assert body["annual_precip_mm"] == 1200.0
    assert len(body["crops"]) == 10
    scores = [c["score"] for c in body["crops"]]
    assert scores == sorted(scores, reverse=True)
    assert body["sources"]["climatologia"] == "nasa-power-climatology"
    assert body["method"]


def test_niche_endpoint_limit(monkeypatch):
    async def fake(lat, lon):
        return dict(_CLIM_OK, latitude=lat, longitude=lon)

    monkeypatch.setattr(forecast, "fetch_climatology", fake)
    r = client.get("/api/v1/forecast/niche?lat=7.99&lon=-67.0&limit=4")
    assert r.status_code == 200
    assert len(r.json()["crops"]) == 4


def test_niche_endpoint_502(monkeypatch):
    async def boom(lat, lon):
        raise RuntimeError("sin red")

    monkeypatch.setattr(forecast, "fetch_climatology", boom)
    r = client.get("/api/v1/forecast/niche?lat=7.99&lon=-67.0")
    assert r.status_code == 502
    assert "NASA POWER" in r.json()["detail"]


def test_niche_endpoint_422():
    r = client.get("/api/v1/forecast/niche?lat=999&lon=-67.0")
    assert r.status_code == 422


def test_niche_limit_422():
    r = client.get("/api/v1/forecast/niche?lat=7.99&lon=-67.0&limit=11")
    assert r.status_code == 422
