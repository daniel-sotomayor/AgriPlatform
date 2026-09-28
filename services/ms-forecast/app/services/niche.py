"""5.5 — Aptitud agroclimática (agricultural niche) por cultivo.

Compara la climatología anual del punto (TMEAN y precipitación) con
rangos indicativos por cultivo y devuelve un score 0–100 por cultivo
(promedio de temperatura y lluvia): ≥80 Muy adecuado, ≥60 Adecuado,
≥40 Limitado, <40 No adecuado. Rangos de orden de magnitud FAO; es
aptitud climática de referencia, no zonificación detallada.
"""

from typing import Any, Dict, List, Tuple

CROPS: List[Tuple[str, str, float, float, float, float]] = [
    ("maiz", "Maíz", 17.0, 30.0, 450.0, 1500.0),
    ("arroz", "Arroz", 20.0, 32.0, 900.0, 2500.0),
    ("frijol", "Frijol", 15.0, 30.0, 400.0, 1200.0),
    ("trigo", "Trigo", 7.0, 25.0, 350.0, 900.0),
    ("soya", "Soya", 18.0, 30.0, 550.0, 1400.0),
    ("sorgo", "Sorgo", 15.0, 32.0, 400.0, 1000.0),
    ("papa", "Papa", 8.0, 24.0, 450.0, 1300.0),
    ("cana", "Caña de azúcar", 20.0, 35.0, 1200.0, 2500.0),
    ("cafe", "Café", 15.0, 28.0, 1200.0, 3000.0),
    ("platano", "Plátano", 22.0, 34.0, 1000.0, 2500.0),
]

T_LABEL = "Temperatura"
P_LABEL = "Precipitación"


def classify_score(score: float) -> str:
    if score >= 80:
        return "Muy adecuado"
    if score >= 60:
        return "Adecuado"
    if score >= 40:
        return "Limitado"
    return "No adecuado"


def variable_score(value: float, low: float, high: float, label: str) -> Tuple[int, str | None]:
    """100 dentro del rango; fuera decae linealmente hasta0 a media anchura."""
    if low <= value <= high:
        return 100, None
    half = max(high - low, 1e-6) / 2.0
    over = low - value if value < low else value - high
    score = max(0.0, 100.0 - 100.0 * over / half)
    direction = "bajo" if value < low else "por encima de"
    note = f"{label} {over:.0f} {'°C' if label == T_LABEL else 'mm'} {direction} el rango ({low:.0f}–{high:.0f})"
    return round(score), note


def evaluate_niche(clim: Dict[str, Any], limit: int = 10) -> List[Dict[str, Any]]:
    """Evalúa los10 cultivos contra la climatología anual y ordena desc."""
    tmean = float(clim.get("annual_tmean_c") or 0.0)
    precip = float(clim.get("annual_precip_mm") or 0.0)

    out: List[Dict[str, Any]] = []
    for crop_id, name, t_lo, t_hi, p_lo, p_hi in CROPS:
        t_score, t_note = variable_score(tmean, t_lo, t_hi, T_LABEL)
        p_score, p_note = variable_score(precip, p_lo, p_hi, P_LABEL)
        score = round((t_score + p_score) / 2)
        notes = [n for n in (t_note, p_note) if n] or [
            "Temperatura y lluvia dentro de los rangos óptimos del cultivo"
        ]
        out.append(
            {
                "crop_id": crop_id,
                "name": name,
                "tmean_c": tmean,
                "tmean_min": t_lo,
                "tmean_max": t_hi,
                "precip_mm": precip,
                "precip_min": p_lo,
                "precip_max": p_hi,
                "score": score,
                "classification": classify_score(float(score)),
                "notes": notes,
            }
        )

    out.sort(key=lambda c: (-c["score"], c["crop_id"]))
    return out[: max(1, min(limit, len(out)))]
