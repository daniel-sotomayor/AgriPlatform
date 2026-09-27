"""Modelo RUSLE: A = R × K × LS × C × P (Wischmeier & Smith 1978; Renard et al. 1997).

- R: erosividad de la lluvia — Wischmeier (1977) R_US = 0.0483·P_cm^1.61, con
  conversión a SI ×17.02 (Renard & Freimund 1994): MJ·mm·ha⁻¹·h⁻¹·año⁻¹.
- K: erodibilidad — ecuación del nomograma W&S en unidades SI (Renard et al. 1997):
  K = 2.8e-7·M^1.14·(12−OM) + 4.3e-3·(S−2) + 3.3e-3·(P−3)
  con M = (%limo)·(100−%arcilla), S = código de estructura (2 = fina granular),
  P = código de permeabilidad (4 = moderada), OM = materia orgánica %.
- LS: factor topográfico — L = (λ/22.13)^m (m según pendiente, MBTC-1005) y
  S = 0.065 + 0.0456·sp + 0.006541·sp² (sp = pendiente %; ≈1 en la parcela
  estándar de9 %, Wischmeier & Smith 1978).
- C: cobertura — tabla USLE por cultivo (valor de temporada media).
- P: prácticas de conservación — tabla USLE (contorno/terrazas/fajas).
"""

from typing import List, Optional

CROP_C = {
    "maiz": 0.40,
    "arroz": 0.15,
    "papa": 0.45,
    "tomate": 0.40,
    "frijol": 0.35,
    "cafe": 0.15,
    "cacao": 0.10,
    "yuca": 0.40,
    "platano": 0.20,
    "sorgo": 0.40,
}
DEFAULT_C = 0.40

PRACTICE_P = {"none": 1.0, "contour": 0.50, "strip": 0.25, "terrace": 0.10}

DEFAULT_TEXTURE = {  # (arena, limo, arcilla) % — fallbacks por clase USDA
    "sandy": (85, 8, 7),
    "sandy_loam": (65, 25, 10),
    "loam": (40, 40, 20),
    "silt_loam": (20, 65, 15),
    "clay_loam": (33, 34, 33),
    "clay": (20, 20, 60),
}


def erosivity_r(annual_precip_mm: float) -> float:
    """Factor R (SI) de la lluvia a partir de la precipitación anual media."""
    if annual_precip_mm <= 0:
        return 0.0
    p_cm = annual_precip_mm / 10.0
    r_us = 0.0483 * (p_cm**1.61)
    return round(r_us * 17.02, 1)


def erodibility_k(
    sand_pct: float,
    silt_pct: float,
    clay_pct: float,
    organic_matter_pct: float,
    structure_code: int = 2,
    permeability_code: int = 4,
) -> float:
    """Factor K (SI, t·ha·h·ha⁻¹·MJ⁻¹·mm⁻¹) — nomograma W&S1978 (forma Renard)."""
    m = silt_pct * (100.0 - clay_pct)
    om = max(organic_matter_pct, 0.0)
    k = (
        2.8e-7 * (m**1.14) * (12.0 - om)
        + 4.3e-3 * (structure_code - 2)
        + 3.3e-3 * (permeability_code - 3)
    )
    return round(max(k, 0.0), 4)


def slope_factor(slope_pct: float, length_m: float = 10.0) -> float:
    """Factor LS combinado (largo × pendiente)."""
    sp = max(slope_pct, 0.0)
    steepness = 0.065 + 0.0456 * sp + 0.006541 * (sp**2)
    if sp > 5:
        m = 0.5
    elif sp >= 3.5:
        m = 0.4
    else:
        m = 0.3
    length = max(length_m, 1.0) / 22.13
    return round((length**m) * steepness, 3)


def cover_factor(crop_id: Optional[str]) -> float:
    if not crop_id:
        return DEFAULT_C
    return CROP_C.get(crop_id, DEFAULT_C)


def practice_factor(practice: Optional[str]) -> float:
    return PRACTICE_P.get((practice or "none").lower(), 1.0)


def classify(soil_loss: float) -> str:
    if soil_loss < 5:
        return "Leve"
    if soil_loss < 12:
        return "Moderada"
    if soil_loss < 50:
        return "Severa"
    return "Extrema"


TOLERABLE_T_HA_YR = 10.0


def recommendations(level: str) -> List[str]:
    common = ["Mantener cobertura vegetal en entresurcos (mantillo/mulch)"]
    if level == "Leve":
        return common + [
            "Rotación de cultivos con leguminosas",
            "Mantenimiento de las prácticas actuales",
        ]
    if level == "Moderada":
        return common + [
            "Siembra en curvas de nivel",
            "Labranza de conservación (mínima disturbancia)",
            "Barreras vegetales en cabeceras",
        ]
    if level == "Severa":
        return [
            "Terrazas o bancos de tierra en pendientes",
            "Barreras vivas (gramíneas perennes) a intervalos",
            "Cultivos de cobertura entre ciclos",
            "Siembra en curvas de nivel y rotación corta",
        ]
    return [
        "Retiro inmediato de cultivos en pendientes fuertes (>15 %)",
        "Terrazas estructurales y reforestación con especies nativas",
        "Estabulación/Exclusión de ganado hasta recuperar cobertura",
        "Zona de protección permanente en cabeceras y cauces",
    ]
