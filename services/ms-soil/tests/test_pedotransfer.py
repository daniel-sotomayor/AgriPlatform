"""Tests sin red: clasificación textural, pedotransfer y contrato de balance."""

from app.services import pedotransfer as pt


def test_classify_fao_samples():
    # Muestras de la tabla FAO/USDA (FAO Training x6706e, Tabla 5)
    assert pt.classify_usda(43, 28, 29) == "clay_loam"
    assert pt.classify_usda(70, 24, 6) == "sandy_loam"
    assert pt.classify_usda(78, 18, 4) == "loamy_sand"


def test_classify_extremes():
    assert pt.classify_usda(95, 3, 2) == "sand"
    assert pt.classify_usda(5, 15, 80) == "clay"
    assert pt.classify_usda(5, 45, 50) == "silty_clay"
    assert pt.classify_usda(10, 56, 34) == "silty_clay_loam"


def test_hydraulics_positive_awc():
    for texture in pt._TEXTURE_HYDRAULICS.values():
        assert texture["fc"] > texture["wp"]
        assert texture["wp"] > 0


def test_soil_type_mapping_matches_frontend():
    # Los ids del frontend (sandy, sandy_loam, loam, clay_loam, clay)
    for soil_type in ("sandy", "sandy_loam", "loam", "clay_loam", "clay"):
        texture, hyd = pt.hydraulics_for_soil_type(soil_type)
        assert texture in pt._TEXTURE_HYDRAULICS
        assert hyd["fc"] > hyd["wp"]


def test_crop_requirements_known_and_default():
    maiz = pt.crop_requirements("maiz")
    assert maiz["kc"] == 1.20
    assert maiz["root_depth_m"] == 1.0
    desconocido = pt.crop_requirements("inventado")
    assert desconocido["kc"] == 1.0
