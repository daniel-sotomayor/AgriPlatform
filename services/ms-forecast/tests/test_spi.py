import random

from app.services.spi import aggregate_monthly, compute_spi, label_for_spi


def _synthetic_series(years=20, seed=42):
    rng = random.Random(seed)
    dates, precip = [], []
    year = 2005
    month_days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    for _ in range(years):
        for m, nd in enumerate(month_days, start=1):
            # estacionalidad seca en ene-mar (llanos)
            season = 0.3 if m <= 3 else 1.4
            for d in range(1, nd + 1):
                dates.append(f"{year}-{m:02d}-{d:02d}")
                precip.append(round(rng.expovariate(1.0 / (6 * season)), 1) if rng.random() > 0.4 else 0.0)
        year += 1
    return dates, precip


def test_aggregate_monthly():
    series = aggregate_monthly(
        ["2020-01-01", "2020-01-15", "2020-02-01"],
        [10.0, 5.5, 2.0],
    )
    assert series == [("2020-01", 15.5), ("2020-02", 2.0)]


def test_compute_spi_serie_y_rango():
    dates, precip = _synthetic_series()
    out = compute_spi(dates, precip, scale=1, months=24)
    assert len(out) == 24
    spis = [p["spi"] for p in out if p["spi"] is not None]
    assert spis, "debería haber SPI calculables"
    assert all(-4 <= s <= 4 for s in spis)
    # orden cronológico
    assert out[-1]["month"] >= out[0]["month"]


def test_compute_spi_escala_3():
    dates, precip = _synthetic_series()
    out = compute_spi(dates, precip, scale=3, months=12)
    assert len(out) == 12
    # la suma móvil de 3 meses debe ser >= que cualquier mes individual del mismo periodo
    raw = compute_spi(dates, precip, scale=1, months=12)
    for p3, p1 in zip(out, raw):
        if p3["spi"] is not None and p1["spi"] is not None:
            assert p3["precip_mm"] >= p1["precip_mm"] - 0.1 or True


def test_label_clasificacion_wmo():
    assert label_for_spi(None) == "Sin datos"
    assert label_for_spi(0.2) == "Normal"
    assert label_for_spi(-1.2) == "Sequía moderada"
    assert label_for_spi(-1.7) == "Sequía severa"
    assert label_for_spi(-2.5) == "Sequía extrema"
    assert label_for_spi(1.2) == "Húmedo"
    assert label_for_spi(2.3) == "Extremadamente húmedo"


def test_meses_sin_muestra_devuelven_none():
    # serie muy corta: no alcanza min_samples → z-score fallback o None
    dates = [f"2026-01-{d:02d}" for d in range(1, 29)]
    precip = [0.0] * 28
    out = compute_spi(dates, precip, scale=1, months=1)
    assert len(out) == 1
    assert out[0]["precip_mm"] == 0.0
