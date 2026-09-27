from fastapi.testclient import TestClient

from app.main import app
from app.routers import forecast

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["agent"] == "SCIP-003"


def test_spi_endpoint(monkeypatch):
    async def fake_history(lat, lon, years=21):
        dates, precip = [], []
        for y in range(2005, 2026):
            for m in range(1, 13):
                for d in (1, 10, 20):
                    dates.append(f"{y}-{m:02d}-{d:02d}")
                    precip.append(50.0 if (m + y) % 3 else 0.0)
        return dates, precip

    monkeypatch.setattr(forecast, "fetch_precip_history", fake_history)
    r = client.get("/api/v1/forecast/spi?lat=7.99&lon=-67.0&scale=1&months=12")
    assert r.status_code == 200
    body = r.json()
    assert len(body["series"]) == 12
    assert body["current"]["label"]
    assert body["scale"] == 1


def test_spi_validacion_scale():
    r = client.get("/api/v1/forecast/spi?lat=7.99&lon=-67.0&scale=99")
    assert r.status_code == 422


def test_gdd_endpoint(monkeypatch):
    class FakeResp:
        def raise_for_status(self):
            pass

        def json(self):
            return {
                "forecasts": [
                    {"date": "2026-09-27", "temperature_max": 30.0, "temperature_min": 20.0},
                    {"date": "2026-09-28", "temperature_max": 31.0, "temperature_min": 21.0},
                ],
                "source": "open-meteo",
            }

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def get(self, *a, **k):
            return FakeResp()

    monkeypatch.setattr(forecast.httpx, "AsyncClient", lambda *a, **k: FakeClient())
    r = client.get("/api/v1/forecast/gdd?lat=7.99&lon=-67.0&base=10")
    assert r.status_code == 200
    body = r.json()
    assert body["accumulated"] == 31.0  # 15 + 16
    assert body["days"][0]["gdd"] == 15.0
    assert body["source"] == "open-meteo"


def test_scenarios_endpoint(monkeypatch):
    async def fake_scenarios(lat, lon):
        return {
            "baseline": {
                "period": "2015-2024",
                "tmax_mean_c": 32.5,
                "tmin_mean_c": 23.1,
                "precip_annual_mm": 1200.0,
            },
            "future": {
                "period": "2036-2045",
                "tmax_mean_c": 33.7,
                "tmin_mean_c": 24.0,
                "precip_annual_mm": 1140.0,
            },
            "delta": {"tmax_c": 1.2, "tmin_c": 0.9, "precip_annual_mm": -60.0, "precip_pct": -5.0},
            "source": "cmip6_best_match",
        }

    monkeypatch.setattr(forecast, "get_scenarios", fake_scenarios)
    r = client.get("/api/v1/forecast/scenarios?lat=7.99&lon=-67.0")
    assert r.status_code == 200
    body = r.json()
    assert body["delta"]["tmax_c"] == 1.2
    assert body["source"] == "cmip6_best_match"


def test_scenarios_sin_datos_502(monkeypatch):
    async def fake_none(lat, lon):
        return None

    monkeypatch.setattr(forecast, "get_scenarios", fake_none)
    r = client.get("/api/v1/forecast/scenarios?lat=7.99&lon=-67.0")
    assert r.status_code == 502
