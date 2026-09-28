from fastapi.testclient import TestClient

from app.main import app
from app.routers import erosion
from app.services.capability import (
    USES,
    capability_class,
    conservation_measures,
    limitations_text,
    subclasses,
)

client = TestClient(app)

_VALID_CLASSES = ("I", "II", "III", "IV", "V", "VI", "VII", "VIII")


def test_clase_i_plano_poca_perdida():
    assert capability_class(0.5, 2.0, 1200) == "I"


def test_clase_ii_pendiente_media():
    assert capability_class(4.0, 5.0, 1200) == "II"


def test_clase_iv_7pct_con_perdida():
    assert capability_class(8.0, 15.0, 1200) == "IV"


def test_clase_v_ladera_baja_perdida():
    assert capability_class(22.0, 6.0, 1200) == "V"


def test_clase_viii_perdida_extrema():
    assert capability_class(1.0, 55.0, 1200) == "VIII"


def test_clase_vii_arido_extremo():
    assert capability_class(1.0, 2.0, 150) == "VII"


def test_piso_arido_minimo_clase_iii():
    assert capability_class(0.5, 1.0, 450) == "III"


def test_subclase_e_por_pendiente():
    assert "e" in subclasses(8.0, 5.0, 1200, 20.0, 40.0)


def test_subclase_e_por_perdida():
    assert "e" in subclasses(1.0, 8.0, 1200, 20.0, 40.0)


def test_subclase_s_por_arena():
    assert "s" in subclasses(1.0, 1.0, 1200, 10.0, 75.0)


def test_subclase_c_arido():
    assert "c" in subclasses(1.0, 1.0, 400, 20.0, 40.0)


def test_medidas_crecen_con_clase():
    m2 = conservation_measures("II", [], 3.0)
    m5 = conservation_measures("V", ["e"], 20.0)
    assert len(m5) > len(m2)
    assert any("Terraza" in m for m in m5)


def test_limitantes_y_uso():
    lim = limitations_text("IV", ["e"], 18.0)
    assert any("erosión" in x for x in lim)
    assert any(x.startswith("Uso permitido:") for x in lim)
    assert USES["IV"] in lim[1] or any(USES["IV"] in x for x in lim)


def _patch_sources(monkeypatch, slope=(3.0, "test-LS"), precip=(1200.0, "test-R")):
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


def test_capability_endpoint(monkeypatch):
    _patch_sources(monkeypatch)
    r = client.get("/api/v1/erosion/capability?lat=7.99&lon=-67.0&crop_id=maiz")
    assert r.status_code == 200
    body = r.json()
    assert body["land_capability_class"] in _VALID_CLASSES
    assert isinstance(body["subclasses"], list)
    assert body["measures"] and body["limitations"]
    assert body["permitted_uses"] == USES[body["land_capability_class"]]
    assert body["sources"]["clasificacion"] == "USDA-Handbook-210"
    assert body["factors"]["P"] == 1.0
    assert body["tolerable_t_ha_yr"] == 10.0


def test_capability_sin_datos_502(monkeypatch):
    _patch_sources(monkeypatch, slope=(None, "x"), precip=(None, "y"))
    r = client.get("/api/v1/erosion/capability?lat=7.99&lon=-67.0")
    assert r.status_code == 502


def test_capability_parametros_invalidos_422():
    r = client.get("/api/v1/erosion/capability?lat=999&lon=-67.0")
    assert r.status_code == 422
