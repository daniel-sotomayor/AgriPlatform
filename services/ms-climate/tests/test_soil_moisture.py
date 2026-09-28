from fastapi.testclient import TestClient

from app.main import app
from app.routers import climate

client = TestClient(app)


def _fake_data(lat, lon, days=7):
    return {
        "latitude": lat,
        "longitude": lon,
        "current_pct": 22.5,
        "current_time": "2026-09-28T12:00",
        "days": [
            {
                "date": "2026-09-28",
                "sm_0_1cm_pct": 22.5,
                "sm_1_3cm_pct": 24.0,
                "sm_3_9cm_pct": 26.0,
            },
            {
                "date": "2026-09-29",
                "sm_0_1cm_pct": 21.0,
                "sm_1_3cm_pct": 23.0,
                "sm_3_9cm_pct": 25.0,
            },
        ],
        "source": "open-meteo",
    }


class _FakeOM:
    async def get_soil_moisture(self, lat, lon, days=7):
        return _fake_data(lat, lon, days)


def test_soil_moisture_endpoint(monkeypatch):
    monkeypatch.setattr(climate, "open_meteo", _FakeOM())
    r = client.get("/api/v1/weather/soil-moisture?lat=7.99&lon=-67.0&days=7")
    assert r.status_code == 200
    body = r.json()
    assert body["current_pct"] == 22.5
    assert body["current_time"] == "2026-09-28T12:00"
    assert len(body["days"]) == 2
    assert body["days"][0]["sm_0_1cm_pct"] == 22.5
    assert body["days"][0]["sm_3_9cm_pct"] == 26.0
    assert body["source"] == "open-meteo"


def test_soil_moisture_parametros_invalidos_422():
    r = client.get("/api/v1/weather/soil-moisture?lat=999&lon=0")
    assert r.status_code == 422


def test_soil_moisture_error_502(monkeypatch):
    class _Boom:
        async def get_soil_moisture(self, *a, **k):
            raise RuntimeError("fallo de red simulado")

    monkeypatch.setattr(climate, "open_meteo", _Boom())
    r = client.get("/api/v1/weather/soil-moisture?lat=7.99&lon=-67.0")
    assert r.status_code == 502
