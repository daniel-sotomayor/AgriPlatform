from fastapi.testclient import TestClient

from app.main import app
from app.routers import planning

client = TestClient(app)


def _fake_sources(monkeypatch, props, climate, slope):
    async def soil(lat, lon, soil_type):
        return props, "ms-soil" if props else "pedotransfer"

    async def clim(lat, lon):
        return climate, "ms-climate" if climate else "fallback"

    async def slp(lat, lon):
        return slope, "open-meteo" if slope is not None else "neutro"

    monkeypatch.setattr(planning, "fetch_soil", soil)
    monkeypatch.setattr(planning, "fetch_climate", clim)
    monkeypatch.setattr(planning, "fetch_slope", slp)


PARCEL = {
    "id": "p1",
    "name": "Parcela Llanos",
    "lat": 7.999,
    "lon": -67.001,
    "soil_type": "loam",
    "crop_id": "maiz",
    "irrigation_method": "drip",
}


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["agent"] == "SCIP-005"


def test_rank_datos_reales(monkeypatch):
    _fake_sources(
        monkeypatch,
        props={"texture": {"usda_class": "loam"}, "ph": 6.5, "organic_carbon_pct": 2.3},
        climate={"temperature_2m": 24, "humidity_2m": 60, "precipitation_mm": 2.0},
        slope=1.5,
    )
    r = client.post("/api/v1/planning/rank", json={"parcels": [PARCEL]})
    assert r.status_code == 200
    body = r.json()
    assert len(body["data"]) == 1
    zone = body["data"][0]
    assert zone["name"] == "Parcela Llanos"
    assert 0 <= zone["score"] <= 100
    assert zone["suitability"] in ("Excelente", "Buena", "Moderada", "Limitada", "No apta")
    assert zone["recommendation"]
    assert zone["crops"]
    # fuentes reales: suelo ms-soil, clima ms-climate, pendiente open-meteo
    assert body["meta"]["sources"] == {
        "soil:ms-soil": 1,
        "climate:ms-climate": 1,
        "slope:open-meteo": 1,
    }


def test_rank_fallbacks(monkeypatch):
    _fake_sources(monkeypatch, props=None, climate=None, slope=None)
    r = client.post(
        "/api/v1/planning/rank",
        json={"parcels": [{**PARCEL, "soil_type": "loam"}]},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["meta"]["sources"] == {
        "soil:pedotransfer": 1,
        "climate:fallback": 1,
        "slope:neutro": 1,
    }
    # con fallbacks la parcela sigue evaluándose (valores neutros)
    assert 0 <= body["data"][0]["score"] <= 100


def test_rank_pesos_cero_rechazado():
    r = client.post(
        "/api/v1/planning/rank",
        json={
            "weights": {"water": 0, "soil": 0, "climate": 0, "slope": 0, "market": 0},
            "parcels": [PARCEL],
        },
    )
    assert r.status_code == 422


def test_rank_sin_parcelas():
    r = client.post("/api/v1/planning/rank", json={"parcels": []})
    assert r.status_code == 200
    assert r.json()["data"] == []


def test_rank_pesos_normalizados(monkeypatch):
    _fake_sources(
        monkeypatch,
        props={"texture": {"usda_class": "loam"}},
        climate={"temperature_2m": 24, "humidity_2m": 60},
        slope=1.0,
    )
    r = client.post(
        "/api/v1/planning/rank",
        json={
            # suma 200: se normaliza a 100
            "weights": {"water": 60, "soil": 60, "climate": 30, "slope": 30, "market": 20},
            "parcels": [PARCEL],
        },
    )
    assert r.status_code == 200
    assert 0 <= r.json()["data"][0]["score"] <= 100


def test_ahp_endpoint_ok():
    m = [[1, 3, 5], [1 / 3, 1, 3], [1 / 5, 1 / 3, 1]]
    r = client.post("/api/v1/planning/ahp", json={"matrix": m})
    assert r.status_code == 200
    body = r.json()
    assert abs(sum(body["vector"]) - 1.0) < 1e-6
    assert body["consistent"] is True
    assert body["cr"] < 0.10
    assert "c1" in body["weights_pct"]


def test_ahp_endpoint_5_criterios_nombres():
    m = [[1 if i == j else 2 for j in range(5)] for i in range(5)]
    r = client.post("/api/v1/planning/ahp", json={"matrix": m})
    assert r.status_code == 200
    names = set(r.json()["weights_pct"].keys())
    assert names == {"water", "soil", "climate", "slope", "market"}


def test_ahp_matriz_invalida():
    r = client.post("/api/v1/planning/ahp", json={"matrix": [[1, 2]]})
    assert r.status_code == 422
