"""5.2 / 5.4 / 5.6 — Riesgo de inundación, módulos AMC y caudal futuro."""

import math

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app.routers import products
from app.services.water_products import (
    cn_amc_i,
    cn_amc_iii,
    curve_number,
    flood_class,
    percentile,
    scs_runoff_mm,
    specific_discharge,
)

client = TestClient(app)

_CLIM = {
    "latitude": 7.99,
    "longitude": -67.0,
    "months": [
        {"month": i + 1, "label": lbl, "precip_mm": 40.0 + 10.0 * (i % 4), "tmean_c": 26.0}
        for i, lbl in enumerate(("Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"))
    ],
    "source": "nasa-power-climatology",
}
_CLIM = dict(_CLIM, annual_precip_mm=round(sum(m["precip_mm"] for m in _CLIM["months"]), 1), annual_tmean_c=26.0)

_GRID = [
    [100.0, 102.0, 104.0],
    [101.0, 103.0, 105.0],
    [99.0, 102.0, 106.0],
]

_ARCHIVE_WET = [
    {"date": f"2026-06-{d % 28 + 1:02d}", "tmax_c": 31.0, "tmin_c": 22.0, "precip_mm": 12.0 if d % 2 else 0.0}
    for d in range(90)
]


class _FakeHydro:
    def __init__(self, archive=_ARCHIVE_WET):
        self.archive = archive

    async def fetch_elevation_grid(self, lat, lon):
        return _GRID

    async def fetch_archive_days(self, lat, lon, days=30):
        return self.archive

    async def fetch_power_climatology(self, lat, lon):
        return _CLIM


def _patch_scenarios(monkeypatch, tmax_c=2.1, precip_pct=40.0):
    async def fake(lat, lon):
        return (
            {"latitude": lat, "longitude": lon, "delta": {"tmax_c": tmax_c, "precip_pct": precip_pct}, "source": "cmip6_best"},
            "cmip6_best",
        )

    monkeypatch.setattr(products, "fetch_scenarios", fake)


# --- unidades ---

def test_cn_amc_formulas():
    cn_i = cn_amc_i(72.0)
    cn_iii = cn_amc_iii(72.0)
    assert round(cn_i, 1) == 51.9
    assert round(cn_iii, 1) == 85.5
    assert cn_i < 72.0 < cn_iii


def test_percentile():
    assert percentile(list(range(1, 101)), 95) == 95
    assert percentile([], 95) == 0.0
    assert percentile([5.0], 95) == 5.0


def test_specific_discharge():
    assert specific_discharge(100.0) == 3.17
    assert specific_discharge(0.0) == 0.0


def test_flood_class_umbrales():
    assert flood_class(10.0) == "Baja"
    assert flood_class(30.0) == "Media"
    assert flood_class(60.0) == "Alta"
    assert flood_class(90.0) == "Muy alta"


# --- API 5.2 ---

def test_flood_risk_endpoint(monkeypatch):
    monkeypatch.setattr(products, "met_client", _FakeHydro())
    r = client.get("/api/v1/hydrology/flood-risk?lat=7.99&lon=-67.0&soil_type=loam")
    assert r.status_code == 200
    body = r.json()
    assert body["elevation_min_m"] == 99.0
    assert body["elevation_max_m"] == 106.0
    assert body["slope_pct"] > 0
    assert body["p95_precip_mm"] == 12.0
    assert body["wet_days_frac"] == 0.5
    assert body["hydrologic_group"] == "B"
    assert body["probability_pct"] >= 0
    assert body["classification"] == flood_class(body["probability_pct"])
    assert body["interpretation"]
    assert body["recommendations"]
    assert "open-elevation-respaldo" in body["sources"]["elevacion"]


def test_flood_risk_502(monkeypatch):
    class _Boom:
        async def fetch_elevation_grid(self, *a, **k):
            raise RuntimeError("sin red")

    monkeypatch.setattr(products, "met_client", _Boom())
    r = client.get("/api/v1/hydrology/flood-risk?lat=7.99&lon=-67.0")
    assert r.status_code == 502


def test_flood_risk_422():
    r = client.get("/api/v1/hydrology/flood-risk?lat=999&lon=-67.0")
    assert r.status_code == 422


# --- API 5.4 ---

def test_runoff_modules_endpoint(monkeypatch):
    monkeypatch.setattr(products, "met_client", _FakeHydro())
    r = client.get("/api/v1/hydrology/runoff-modules?lat=7.99&lon=-67.0&soil_type=loam")
    assert r.status_code == 200
    body = r.json()
    assert body["cn_i"] < body["cn_ii"] < body["cn_iii"]
    assert len(body["months"]) == 12
    for m in body["months"]:
        assert m["runoff_i_mm"] <= m["runoff_ii_mm"] <= m["runoff_iii_mm"]
        assert m["precip_mm"] > 0
    assert "NASA POWER" in body["method"]
    assert body["sources"]["precipitacion"] == "nasa-power-climatology"


def test_runoff_modules_502(monkeypatch):
    class _Boom:
        async def fetch_power_climatology(self, *a, **k):
            raise RuntimeError("sin red")

    monkeypatch.setattr(products, "met_client", _Boom())
    r = client.get("/api/v1/hydrology/runoff-modules?lat=7.99&lon=-67.0")
    assert r.status_code == 502


# --- API 5.6 ---

def test_future_flow_endpoint(monkeypatch):
    monkeypatch.setattr(products, "met_client", _FakeHydro())
    _patch_scenarios(monkeypatch, tmax_c=2.1, precip_pct=40.0)
    r = client.get("/api/v1/hydrology/future-flow?lat=7.99&lon=-67.0&soil_type=loam")
    assert r.status_code == 200
    body = r.json()
    assert body["horizon"] == "2036-2045"
    assert body["present"]["annual_precip_mm"] == _CLIM["annual_precip_mm"]
    assert body["future"]["annual_precip_mm"] == round(_CLIM["annual_precip_mm"] * 1.4, 1)
    assert body["future"]["annual_runoff_mm"] >= body["present"]["annual_runoff_mm"]
    cn, _ = curve_number("loam")
    expected_present = round(sum(scs_runoff_mm(m["precip_mm"], cn) for m in _CLIM["months"]), 1)
    assert body["present"]["annual_runoff_mm"] == expected_present
    assert body["present"]["specific_l_s_km2"] == specific_discharge(expected_present)
    assert body["precip_delta_pct"] == 40.0
    assert body["tmax_delta_c"] == 2.1
    assert body["sources"]["cmip6"] == "cmip6_best"


def test_future_flow_sin_escenario_502(monkeypatch):
    monkeypatch.setattr(products, "met_client", _FakeHydro())

    async def broken(lat, lon):
        raise HTTPException(status_code=502, detail="Sin escenario CMIP6 (ms-forecast no responde)")

    monkeypatch.setattr(products, "fetch_scenarios", broken)
    r = client.get("/api/v1/hydrology/future-flow?lat=7.99&lon=-67.0")
    assert r.status_code == 502
    assert "CMIP6" in r.json()["detail"]


def test_future_flow_422():
    r = client.get("/api/v1/hydrology/future-flow?lat=999&lon=-67.0")
    assert r.status_code == 422


def test_p95_coherente_con_series():
    series = [d["precip_mm"] for d in _ARCHIVE_WET]
    assert percentile(series, 95) == max(series)
    assert math.isclose(len(series), 90)


def test_elevation_fallback_open_elevation(monkeypatch):
    """429 de Open-Meteo (IP de Render) → respaldo Open-Elevation."""
    import asyncio

    from app.services import met_client

    async def boom(*args, **kwargs):
        raise RuntimeError("429 Too Many Requests")

    monkeypatch.setattr(met_client, "_get", boom)

    class _FakeResp:
        def raise_for_status(self):
            pass

        def json(self):
            return {"results": [{"elevation": 100.0 + i} for i in range(9)]}

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, params=None):
            return _FakeResp()

    monkeypatch.setattr(met_client.httpx, "AsyncClient", _FakeClient)
    grid = asyncio.run(met_client.fetch_elevation_grid(7.99, -67.0))
    assert len(grid) == 3 and all(len(row) == 3 for row in grid)
    assert grid[0][0] == 100.0
    assert grid[2][2] == 108.0
