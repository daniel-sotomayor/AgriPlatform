from app.services import scoring


def test_suitability_umbrales():
    assert scoring.suitability_of(85) == "Excelente"
    assert scoring.suitability_of(70) == "Buena"
    assert scoring.suitability_of(55) == "Moderada"
    assert scoring.suitability_of(40) == "Limitada"
    assert scoring.suitability_of(20) == "No apta"


def test_water_por_riego_y_lluvia():
    assert scoring.score_water("drip", 0) == 90
    assert scoring.score_water("rainfed", 0) == 45
    assert scoring.score_water("drip", 10) == 100  # 90 + min(10, 20)
    assert scoring.score_water(None, None) == 60


def test_climate_confort_y_fallback():
    assert scoring.score_climate({"temperature_2m": 24, "humidity_2m": 60}) == 100
    assert scoring.score_climate(None) == 70
    assert scoring.score_climate({"temperature_2m": 40, "humidity_2m": 30}) < 100


def test_soil_desde_props_real():
    props = {
        "texture": {"usda_class": "loam"},  # 90
        "ph": 6.5,  # 100
        "organic_carbon_pct": 2.3,  # 90
    }
    # (90 + 100 + 90) / 3 = 93.3
    assert scoring.score_soil(props) == 93.3


def test_soil_fallback_por_textura_declarada():
    assert scoring.score_soil_fallback("loam") == 85
    assert scoring.score_soil_fallback(None) == 70
    assert scoring.score_soil_fallback("desconocida") == 70


def test_slope_plano_y_empinado():
    assert scoring.score_slope(0) == 100
    assert scoring.score_slope(None) == 70  # sin datos -> neutro
    assert scoring.score_slope(30) == 20  # tope inferior


def test_market_por_cultivo():
    assert scoring.score_market("cafe") == 90
    assert scoring.score_market("desconocido") == 65
    assert scoring.score_market(None) == 65


def test_crops_reglas_igual_que_frontend():
    # agua alta + suelo decente -> maíz/tomate
    crops = scoring.crops_for({"water": 85, "soil": 70, "climate": 50, "slope": 30, "market": 65})
    assert "🌽 Maíz" in crops and "🍅 Tomate" in crops
    # todo malo -> conservación
    crops = scoring.crops_for({"water": 40, "soil": 50, "climate": 45, "slope": 30, "market": 65})
    assert crops == ["🌱 Uso de conservación"]
