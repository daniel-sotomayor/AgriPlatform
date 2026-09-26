"""Pedotransfer: clasificación textural USDA y parámetros hidráulicos FAO.

Fuentes: tabla de clases texturales USDA/FAO (FAO Training, x6706e)
y valores típicos de capacidad de campo (FC) y punto de marchitez (WP)
en base volumétrica (% v/v).
"""

# Centroides representativos (sand, silt, clay) de las 12 clases USDA
# para clasificación por vecino más cercano en el triángulo textural.
_TEXTURE_CENTROIDS: dict[str, tuple[float, float, float]] = {
    "sand": (95, 3, 2),
    "loamy_sand": (82, 12, 6),
    "sandy_loam": (65, 25, 10),
    "loam": (42, 40, 18),
    "silt_loam": (20, 65, 15),
    "silt": (8, 86, 6),
    "sandy_clay_loam": (60, 15, 25),
    "clay_loam": (33, 34, 33),
    "silty_clay_loam": (10, 56, 34),
    "sandy_clay": (52, 6, 42),
    "silty_clay": (7, 48, 45),
    "clay": (20, 20, 60),
}

_TEXTURE_LABELS_ES = {
    "sand": "Arena",
    "loamy_sand": "Franco arenosa",
    "sandy_loam": "Franco arenosa fina",
    "loam": "Franco",
    "silt_loam": "Franco limoso",
    "silt": "Limo",
    "sandy_clay_loam": "Franco arcilloso arenoso",
    "clay_loam": "Franco arcilloso",
    "silty_clay_loam": "Franco arcilloso limoso",
    "sandy_clay": "Arcilloso arenoso",
    "silty_clay": "Arcilloso limoso",
    "clay": "Arcilloso",
}

# FC / WP típicos (% v/v) por clase textural
_TEXTURE_HYDRAULICS: dict[str, dict[str, float]] = {
    "sand": {"fc": 10, "wp": 4},
    "loamy_sand": {"fc": 15, "wp": 6},
    "sandy_loam": {"fc": 25, "wp": 10},
    "loam": {"fc": 30, "wp": 15},
    "silt_loam": {"fc": 33, "wp": 15},
    "silt": {"fc": 28, "wp": 10},
    "sandy_clay_loam": {"fc": 32, "wp": 17},
    "clay_loam": {"fc": 35, "wp": 18},
    "silty_clay_loam": {"fc": 37, "wp": 20},
    "sandy_clay": {"fc": 34, "wp": 21},
    "silty_clay": {"fc": 39, "wp": 22},
    "clay": {"fc": 40, "wp": 22},
}

# Equivalencias de los tipos de suelo del frontend (parcel.soil_type)
_NAMED_SOIL_TO_TEXTURE = {
    "sandy": "loamy_sand",
    "sandy_loam": "sandy_loam",
    "loam": "loam",
    "clay_loam": "clay_loam",
    "clay": "clay",
    "silt": "silt",
    "silt_loam": "silt_loam",
}

# Requisitos FAO-56 por cultivo: kc medio, profundidad de raíz (m) y
# fracción de agotamiento admisible (p).
CROP_REQUIREMENTS: dict[str, dict] = {
    "maiz": {"name": "Maíz", "kc": 1.20, "root_depth_m": 1.0, "depletion": 0.55},
    "arroz": {"name": "Arroz", "kc": 1.20, "root_depth_m": 0.6, "depletion": 0.80},
    "papa": {"name": "Papa", "kc": 1.15, "root_depth_m": 0.5, "depletion": 0.45},
    "tomate": {"name": "Tomate", "kc": 1.15, "root_depth_m": 0.7, "depletion": 0.50},
    "frijol": {"name": "Frijol", "kc": 1.15, "root_depth_m": 0.4, "depletion": 0.45},
    "cafe": {"name": "Café", "kc": 1.00, "root_depth_m": 1.2, "depletion": 0.45},
    "cacao": {"name": "Cacao", "kc": 1.00, "root_depth_m": 1.0, "depletion": 0.45},
    "yuca": {"name": "Yuca", "kc": 1.10, "root_depth_m": 0.7, "depletion": 0.45},
    "platano": {"name": "Plátano", "kc": 1.10, "root_depth_m": 0.6, "depletion": 0.50},
    "sorgo": {"name": "Sorgo", "kc": 1.15, "root_depth_m": 0.8, "depletion": 0.55},
}


def classify_usda(sand: float, silt: float, clay: float) -> str:
    """Clasifica textura USDA por vecino más cercano al centroide de clase."""
    total = sand + silt + clay
    if total <= 0:
        return "loam"
    s, si, c = 100 * sand / total, 100 * silt / total, 100 * clay / total
    best, best_d = "loam", float("inf")
    for name, (cs, csi, cc) in _TEXTURE_CENTROIDS.items():
        d = (s - cs) ** 2 + (si - csi) ** 2 + (c - cc) ** 2
        if d < best_d:
            best, best_d = name, d
    return best


def hydraulics_for_texture(texture: str) -> dict[str, float]:
    return _TEXTURE_HYDRAULICS.get(texture, _TEXTURE_HYDRAULICS["loam"])


def hydraulics_for_soil_type(soil_type: str | None) -> tuple[str, dict[str, float]]:
    """FC/WP a partir del tipo de suelo declarado en la parcela."""
    texture = _NAMED_SOIL_TO_TEXTURE.get((soil_type or "loam").lower(), "loam")
    return texture, _TEXTURE_HYDRAULICS[texture]


def crop_requirements(crop_id: str) -> dict:
    return CROP_REQUIREMENTS.get(crop_id, {"name": crop_id, "kc": 1.0, "root_depth_m": 0.8, "depletion": 0.5})
