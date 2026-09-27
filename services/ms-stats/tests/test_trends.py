from app.services.world_bank import linear_trend, zscore_latest


def test_trend_creciente():
    values = [100, 110, 120, 130, 140]
    slope = linear_trend(values)
    assert slope is not None and abs(slope - 10) < 0.01


def test_trend_decreciente():
    slope = linear_trend([200, 190, 180, 170, 160])
    assert slope is not None and slope < 0


def test_trend_insuficiente():
    assert linear_trend([1, 2]) is None


def test_trend_plano():
    assert linear_trend([5, 5, 5, 5]) == 0.0


def test_zscore_anomalia():
    values = [50, 52, 49, 51, 50, 80]  # último muy por encima
    z = zscore_latest(values)
    assert z is not None and z > 2


def test_zscore_insuficiente():
    assert zscore_latest([1, 2, 3, 4]) is None


def test_zscore_estable():
    z = zscore_latest([50, 51, 49, 50, 51, 50])
    assert z is not None and abs(z) < 2
