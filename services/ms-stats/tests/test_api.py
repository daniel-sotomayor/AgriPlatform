from fastapi.testclient import TestClient

from app.main import app
from app.routers import stats

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["agent"] == "DINT-005"


def _fake_factory(data):
    async def fake(country, code, start, end):
        return data

    return fake


def test_yield_endpoint(monkeypatch):
    data = {
        "name": "Colombia",
        "series": [
            {"year": 2018, "value": 4000},
            {"year": 2019, "value": 4100},
            {"year": 2020, "value": 4200},
            {"year": 2021, "value": 4300},
            {"year": 2022, "value": 4400},
            {"year": 2023, "value": 4500},
        ],
    }
    monkeypatch.setattr(stats, "fetch_indicator", _fake_factory(data))
    r = client.get("/api/v1/stats/yield?countries=CO&start=2018&end=2023")
    assert r.status_code == 200
    body = r.json()
    c = body["countries"][0]
    assert c["name"] == "Colombia"
    assert c["latest_year"] == 2023
    assert c["latest_value"] == 4500
    assert abs(c["trend_per_year"] - 100) < 1  # +100 kg/ha por año
    assert c["trend_pct_per_year"] > 0
    assert c["anomaly_z"] is not None
    assert body["source"] == "world-bank"


def test_yield_pais_sin_datos(monkeypatch):
    async def fake_none(country, code, start, end):
        return None

    monkeypatch.setattr(stats, "fetch_indicator", fake_none)
    r = client.get("/api/v1/stats/yield?countries=ZZ")
    assert r.status_code == 502


def test_yield_countries_invalido():
    r = client.get("/api/v1/stats/yield?countries=")
    assert r.status_code == 422


def test_indicators_endpoint(monkeypatch):
    data = {"name": "Colombia", "series": [{"year": 2022, "value": 8.8}]}
    monkeypatch.setattr(stats, "fetch_indicator", _fake_factory(data))
    r = client.get("/api/v1/stats/indicators?country=CO&codes=NV.AGR.TOTL.ZS")
    assert r.status_code == 200
    body = r.json()
    ind = body["indicators"][0]
    assert ind["code"] == "NV.AGR.TOTL.ZS"
    assert ind["unit"] == "% PIB"
    assert ind["series"][0]["value"] == 8.8


def test_indicators_codigo_desconocido():
    r = client.get("/api/v1/stats/indicators?country=CO&codes=NO.EXISTE")
    assert r.status_code == 422
