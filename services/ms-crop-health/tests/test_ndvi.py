import numpy as np
import pytest

from app.services.ndvi import arr_stats, ndvi, ndwi, parse_bbox


def test_parse_bbox_valido():
    assert parse_bbox("-67.1,7.9,-67.0,8.0") == (-67.1, 7.9, -67.0, 8.0)


def test_parse_bbox_invalido():
    with pytest.raises(ValueError):
        parse_bbox("-67.1,7.9")
    with pytest.raises(ValueError):
        parse_bbox("-67.0,8.0,-67.1,7.9")  # min > max


def test_ndvi_vegetacion_sana():
    nir = np.array([[8000, 7500], [8200, 7800]], dtype="uint16")
    red = np.array([[1200, 1500], [1000, 1300]], dtype="uint16")
    result = ndvi(nir, red)
    assert result.shape == (2, 2)
    assert np.all(result > 0.6)  # vegetación vigorosa
    assert 0.0 <= np.nanmean(result) <= 1.0


def test_ndvi_valores_invalidos_nan():
    arr = np.zeros((5, 5), dtype="uint16")
    result = ndvi(arr, arr)
    assert np.all(np.isnan(result))  # denominador 0 -> NaN


def test_ndwi_gao_vegetacion_humeda():
    nir = np.array([[7000]], dtype="uint16")
    swir = np.array([[3000]], dtype="uint16")
    assert float(ndwi(nir, swir)[0, 0]) == pytest.approx((7000 - 3000) / (7000 + 3000))


def test_arr_stats_insuficiente():
    arr = np.array([np.nan] * 100, dtype="float32")
    assert arr_stats(arr) is None


def test_arr_stats_ok():
    arr = np.linspace(0.1, 0.9, 100, dtype="float32")
    stats = arr_stats(arr)
    assert stats is not None
    assert stats["pixels"] == 100
    assert stats["min"] < stats["max"]
