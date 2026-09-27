"""Puntuación de aptitud (0-100) por criterio con fuentes reales/heurísticas documentadas."""

from typing import List, Optional

SUITABILITY_COLORS = {
    "Excelente": "#22c55e",
    "Buena": "#84cc16",
    "Moderada": "#eab308",
    "Limitada": "#f97316",
    "No apta": "#ef4444",
}

RECOMMENDATIONS = {
    "Excelente": "Zona de alta productividad. Priorizar inversión en infraestructura de riego.",
    "Buena": "Buena aptitud con mejoras menores. Considerar riego suplementario.",
    "Moderada": "Aptitud limitada. Requiere manejo especial de suelos y agua.",
    "Limitada": "Restricciones significativas. Evaluar cultivos tolerantes a estrés.",
    "No apta": "No apta para agricultura intensiva. Considerar reforestación o pastoreo.",
}

# Acceso a mercado: índice heurístico por cultivo (tabla estática documentada)
CROP_MARKET = {
    "cafe": 90,
    "cacao": 88,
    "tomate": 85,
    "papa": 80,
    "arroz": 75,
    "maiz": 70,
    "platano": 68,
    "frijol": 65,
    "sorgo": 62,
    "yuca": 60,
}
DEFAULT_MARKET = 65

# Base de agua según sistema de riego declarado en la parcela
WATER_BY_IRRIGATION = {
    "drip": 90,
    "sprinkler": 80,
    "flood": 65,
    "rainfed": 45,
}
DEFAULT_WATER = 60

# Textura USDA → calidad de suelo (drenaje/retención)
TEXTURE_SCORE = {
    "loam": 90,
    "silt_loam": 90,
    "silty_clay_loam": 75,
    "clay_loam": 80,
    "sandy_loam": 80,
    "loam_sand": 70,
    "sandy_clay_loam": 70,
    "sand": 55,
    "sandy_clay": 50,
    "clay": 60,
    "silty_clay": 55,
}

# Fallback cuando ms-soil no responde: textura declarada en la parcela
SOIL_TYPE_SCORE = {
    "loam": 85,
    "silt": 85,
    "silty_loam": 85,
    "clay_loam": 78,
    "sandy_loam": 78,
    "loam_sand": 70,
    "clay": 62,
    "clayey": 62,
    "sandy": 55,
    "sand": 55,
}

NEUTRAL = 70.0  # valor neutro cuando no hay datos de un criterio


def clamp(v: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, v))


def score_temperature(t: Optional[float]) -> float:
    if t is None:
        return NEUTRAL
    if 18 <= t <= 28:
        return 100.0
    if t < 18:
        return clamp(100 - (18 - t) * 6, 40, 100)
    return clamp(100 - (t - 28) * 5, 40, 100)


def score_humidity(h: Optional[float]) -> float:
    if h is None:
        return NEUTRAL
    if 40 <= h <= 80:
        return 100.0
    return 75.0


def score_climate(current: Optional[dict]) -> float:
    """Confort térmico + humedad del clima actual (ms-climate / Open-Meteo)."""
    if not current:
        return NEUTRAL
    temp = score_temperature(current.get("temperature_2m"))
    hum = score_humidity(current.get("humidity_2m"))
    return round((temp + hum) / 2, 1)


def score_water(irrigation_method: Optional[str], precip_mm: Optional[float]) -> float:
    """Acceso al agua: método de riego + lluvia actual (mm/h)."""
    base = WATER_BY_IRRIGATION.get((irrigation_method or "").lower(), DEFAULT_WATER)
    if precip_mm is not None and precip_mm > 0:
        base += min(10.0, precip_mm * 2)
    return round(clamp(base), 1)


def score_soil(props: Optional[dict]) -> Optional[float]:
    """Textura USDA + pH + materia orgánica (%), desde ms-soil (SoilGrids/pedotransfer)."""
    if not props:
        return None
    parts: List[float] = []
    texture = (props.get("texture") or {}).get("usda_class")
    if texture in TEXTURE_SCORE:
        parts.append(float(TEXTURE_SCORE[texture]))
    ph = props.get("ph")
    if ph is not None:
        parts.append(100.0 if 6.0 <= ph <= 7.5 else (80.0 if 5.5 <= ph < 8.0 else 55.0))
    om = props.get("organic_carbon_pct")
    if om is not None:
        parts.append(90.0 if om >= 2 else (75.0 if om >= 1 else (60.0 if om >= 0.5 else 45.0)))
    if not parts:
        return None
    return round(sum(parts) / len(parts), 1)


def score_soil_fallback(soil_type: Optional[str]) -> float:
    key = (soil_type or "").lower().strip()
    return float(SOIL_TYPE_SCORE.get(key, NEUTRAL))


def score_slope(slope_pct: Optional[float]) -> float:
    """Pendiente en %: terreno plano es óptimo para cultivos (>=25% → 20)."""
    if slope_pct is None:
        return NEUTRAL
    if slope_pct <= 2:
        return 100.0
    return round(clamp(100 - (slope_pct - 2) * 3.4, 20, 100), 1)


def score_market(crop_id: Optional[str]) -> float:
    return float(CROP_MARKET.get((crop_id or "").lower(), DEFAULT_MARKET))


def suitability_of(score: float) -> str:
    if score >= 80:
        return "Excelente"
    if score >= 65:
        return "Buena"
    if score >= 50:
        return "Moderada"
    if score >= 35:
        return "Limitada"
    return "No apta"


def crops_for(criteria: dict) -> List[str]:
    """Reglas de cultivo idénticas a las de la interfaz (basadas solo en criterios)."""
    water, soil = criteria["water"], criteria["soil"]
    climate, slope = criteria["climate"], criteria["slope"]
    crops: List[str] = []
    if water >= 70 and soil >= 65:
        crops += ["🌽 Maíz", "🍅 Tomate"]
    if water >= 60 and soil >= 70:
        crops += ["🥔 Papa", "🫘 Frijol"]
    if water >= 85 and soil >= 60:
        crops += ["🌾 Arroz"]
    if climate >= 75 and water >= 55:
        crops += ["☕ Café", "🍫 Cacao"]
    if slope >= 80 and soil >= 75:
        crops += ["🌿 Sorgo"]
    if not crops:
        crops.append("🌱 Uso de conservación")
    return crops[:4]
