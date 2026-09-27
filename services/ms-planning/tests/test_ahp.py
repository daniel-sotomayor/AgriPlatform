import pytest

from app.services.ahp import AhpError, ahp, validate_matrix


def test_matrix_consistente_pesos_iguales():
    m = [[1, 1, 1], [1, 1, 1], [1, 1, 1]]
    r = ahp(m)
    assert r["n"] == 3
    assert all(abs(v - 1 / 3) < 1e-6 for v in r["vector"])
    assert r["cr"] == 0
    assert r["consistent"] is True


def test_ejemplo_saaty_consistente():
    # Matriz clásica de Saaty (CR < 0.10)
    m = [
        [1, 3, 5],
        [1 / 3, 1, 3],
        [1 / 5, 1 / 3, 1],
    ]
    r = ahp(m)
    assert abs(sum(r["vector"]) - 1.0) < 1e-9
    assert r["vector"][0] > r["vector"][1] > r["vector"][2]
    assert r["cr"] < 0.10
    assert r["consistent"] is True


def test_matriz_inconsistente_cr_alto():
    m = [
        [1, 5, 9],
        [1 / 5, 1, 9],
        [1 / 9, 1 / 9, 1],
    ]
    r = ahp(m)
    assert r["cr"] > 0.10
    assert r["consistent"] is False


def test_matriz_5x5_suma_100():
    m = [[1 if i == j else 2 if i < j else 0.5 for j in range(5)] for i in range(5)]
    r = ahp(m)
    assert r["n"] == 5
    assert abs(sum(r["vector"]) - 1.0) < 1e-9
    assert r["ci"] >= 0


def test_validacion_errores():
    with pytest.raises(AhpError):
        validate_matrix([[1, 2]])  # no cuadrada
    with pytest.raises(AhpError):
        validate_matrix([[1, 0], [0, 1]])  # valores <= 0
    with pytest.raises(AhpError):
        validate_matrix([[1]])  # n < 2
