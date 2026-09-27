from app.services.rusle import (
    classify,
    cover_factor,
    erodibility_k,
    erosivity_r,
    practice_factor,
    recommendations,
    slope_factor,
)


def test_erosivity_r_basico():
    assert erosivity_r(0) == 0.0
    r1000 = erosivity_r(1000)
    r1500 = erosivity_r(1500)
    assert 500 < r1000 < 3000
    assert r1500 > r1000  # monótona creciente


def test_erosivity_r_llanos():
    # llanos venezolanos ~1572 mm/año → ~2800 MJ·mm (tropical húmedo)
    r = erosivity_r(1572)
    assert 1500 < r < 6000


def test_erodibilidad_k_si():
    k_loam = erodibility_k(sand_pct=40, silt_pct=40, clay_pct=20, organic_matter_pct=2.0)
    assert 0.01 < k_loam < 0.08  # rango típico SI (máx ~0.09, Renard)


def test_k_disminuye_con_materia_organica():
    k_bajo = erodibility_k(40, 40, 20, organic_matter_pct=1.0)
    k_alto = erodibility_k(40, 40, 20, organic_matter_pct=5.0)
    assert k_alto < k_bajo


def test_slope_factor_parcela_estandar():
    # pendiente9 %, longitud22.13 m → L=1, S≈1 → LS≈1 (parcela estándar USLE)
    ls = slope_factor(9.0, length_m=22.13)
    assert 0.9 < ls < 1.15


def test_slope_factor_monotono():
    assert slope_factor(15) > slope_factor(5) > slope_factor(1)


def test_cultivos_y_practicas():
    assert cover_factor("maiz") == 0.40
    assert cover_factor("arroz") == 0.15
    assert cover_factor(None) == 0.40
    assert practice_factor("none") == 1.0
    assert practice_factor("contour") == 0.5
    assert practice_factor("terrace") == 0.1
    assert practice_factor("inventado") == 1.0


def test_clasificacion_umbrales_wmo_faO():
    assert classify(4.9) == "Leve"
    assert classify(5) == "Moderada"
    assert classify(11.9) == "Moderada"
    assert classify(12) == "Severa"
    assert classify(49.9) == "Severa"
    assert classify(50) == "Extrema"


def test_recomendaciones_por_nivel():
    for level in ("Leve", "Moderada", "Severa", "Extrema"):
        recs = recommendations(level)
        assert recs and all(isinstance(r, str) and r for r in recs)
    assert len(recommendations("Extrema")) >= len(recommendations("Leve"))
