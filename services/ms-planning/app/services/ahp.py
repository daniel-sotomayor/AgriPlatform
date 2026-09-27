"""AHP (Analytic Hierarchy Process): pesos por media geométrica + consistencia CI/CR."""

CRITERIA_NAMES = ["water", "soil", "climate", "slope", "market"]

# Aleatoriedad media de Saaty (RI) para matrices de comparación por pares
RI = {
    1: 0.0,
    2: 0.0,
    3: 0.58,
    4: 0.90,
    5: 1.12,
    6: 1.24,
    7: 1.32,
    8: 1.41,
    9: 1.45,
    10: 1.49,
}


class AhpError(ValueError):
    pass


def validate_matrix(matrix: list[list[float]]) -> int:
    n = len(matrix)
    if n < 2 or n > 10:
        raise AhpError("La matriz debe tener entre 2 y 10 criterios")
    for i, row in enumerate(matrix):
        if len(row) != n:
            raise AhpError(f"La fila {i} debe tener {n} valores (matriz cuadrada)")
        for v in row:
            if v <= 0:
                raise AhpError("Todos los valores deben ser > 0 (escala de Saaty)")
    return n


def ahp(matrix: list[list[float]]) -> dict:
    """Devuelve vector de prioridades, lambda_max, CI y CR (método de la raíz geométrica)."""
    n = validate_matrix(matrix)

    # Media geométrica de cada fila (más estable que el método de la columna)
    geom = [1.0] * n
    for i in range(n):
        prod = 1.0
        for j in range(n):
            prod *= matrix[i][j]
        geom[i] = prod ** (1.0 / n)
    total = sum(geom)
    vector = [g / total for g in geom]

    # lambda_max = promedio de (A·w)_i / w_i
    ratios = []
    for i in range(n):
        aw = sum(matrix[i][j] * vector[j] for j in range(n))
        ratios.append(aw / vector[i])
    lambda_max = sum(ratios) / n

    ci = (lambda_max - n) / (n - 1) if n > 1 else 0.0
    ri = RI.get(n, 1.49)
    cr = ci / ri if ri > 0 else 0.0

    return {
        "n": n,
        "vector": vector,
        "lambda_max": round(lambda_max, 6),
        "ci": round(ci, 6),
        "cr": round(cr, 4),
        "consistent": cr < 0.10,
    }
