"""Clasificación de capacidad de uso de la tierra — 2.2/2.4 (metodología USDA).

Adaptación documentada de la Clasificación de Capacidad de Uso de la Tierra
(USDA Handbook No. 210, sistema de clases I–VIII, subclases de limitación).

Reglas de decisión (MVP determinista y testeable):

1. Clase VIII si la pérdida real A > 5·T (T = 10 t/ha/año) — terreno no
   apto para cultivo con manejo actual.
2. Clase VII si la precipitación anual < 200 mm (árido extremo sin
   riego) o pendiente > 30 % con A > 3·T.
3. Matriz pendiente × erosión (A vs T):

   pendiente   A ≤ T      A ≤ 3·T     A > 3·T
   < 2 %       I          II          II (e)
   2–7 %       II         III         III
   7–12 %      III        IV          IV
   12–18 %     IV         V           VI
   18–30 %     V          VI          VII
   > 30 %      VI         VII         VIII

4. Piso climático: con precipitación < 500 mm la clase mínima es III
   (limitación climática permanente).

Subclases (limitación dominante):
- e: erosión efectiva (pendiente > 7 % o A > 0.5·T)
- s: suelo (arcilla > 40 % = drenaje, arcilla < 15 % = pobreza/estructura,
  arena > 70 % = retención)
- c: clima (precip < 500 mm o > 2500 mm)
"""

from typing import List, Optional

from app.services.rusle import TOLERABLE_T_HA_YR

_ORDER = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"]

USES = {
    "I": "Cultivos anuales, perennes y pastos sin restricciones de uso.",
    "II": "Cultivos anuales y perennes con prácticas básicas de conservación "
    "(cobertura, rotación, siembra en contorno).",
    "III": "Cultivos con prácticas intensivas de conservación (barreras en "
    "contorno, labranza mínima); pastoreo rotacional.",
    "IV": "Cultivos tolerantes y pastos mejorados con terrazas o barreras "
    "permanentes; sin labranza profunda.",
    "V": "Pastos y arbroses; cultivos solo con protección permanente y "
    "corto ciclo.",
    "VI": "Pastoreo restringido y reforestación; cultivos solo en parcelas "
    "con protección total.",
    "VII": "Conservación: reforestación, pastos nativos, protección de "
    "cabeceras y cauces.",
    "VIII": "Protección permanente: área natural, bosque o reserva; sin "
    "actividad agrícola.",
}


def capability_class(
    slope_pct: float,
    soil_loss: float,
    annual_precip_mm: Optional[float],
) -> str:
    t = TOLERABLE_T_HA_YR
    s = slope_pct if slope_pct is not None else 2.0

    if soil_loss > 5 * t:
        return "VIII"
    if annual_precip_mm is not None and annual_precip_mm < 200:
        return "VII"

    if s < 2:
        cls = "I" if soil_loss <= t else "II"
    elif s < 7:
        cls = "II" if soil_loss <= t else "III"
    elif s < 12:
        cls = "III" if soil_loss <= t else "IV"
    elif s < 18:
        cls = "IV" if soil_loss <= t else ("V" if soil_loss <= 3 * t else "VI")
    elif s <= 30:
        cls = "V" if soil_loss <= t else ("VI" if soil_loss <= 3 * t else "VII")
    else:
        cls = "VI" if soil_loss <= t else ("VII" if soil_loss <= 3 * t else "VIII")

    if annual_precip_mm is not None and annual_precip_mm < 500 and _ORDER.index(cls) < 2:
        cls = "III"
    return cls


def subclasses(
    slope_pct: Optional[float],
    soil_loss: float,
    annual_precip_mm: Optional[float],
    clay_pct: Optional[float],
    sand_pct: Optional[float],
) -> List[str]:
    t = TOLERABLE_T_HA_YR
    subs: List[str] = []
    if (slope_pct or 0) > 7 or soil_loss > 0.5 * t:
        subs.append("e")
    if (
        clay_pct is not None and clay_pct > 40
    ) or (
        clay_pct is not None and clay_pct < 15
    ) or (
        sand_pct is not None and sand_pct > 70
    ):
        subs.append("s")
    if annual_precip_mm is not None and (
        annual_precip_mm < 500 or annual_precip_mm > 2500
    ):
        subs.append("c")
    return subs


def conservation_measures(cls: str, subs: List[str], slope_pct: Optional[float]) -> List[str]:
    """2.1 — medidas prácticas de conservación según clase y limitaciones."""
    idx = _ORDER.index(cls)
    slope = slope_pct or 0.0
    m = ["Cobertura vegetal o rastrojo en entresurcos (reducción de salpicadura)"]
    if idx >= 1:
        m.append("Rotación de cultivos con leguminosas fijadoras de nitrógeno")
    if idx >= 2 or slope >= 7:
        m.append("Siembra en curvas de nivel / contorno de la pendiente")
        m.append("Barreras vivas o muertas en cabeceras y límites de parcela")
    if slope >= 7 or idx >= 3:
        m.append("Terrazas de corrimiento o bancos de tierra a intervalos según pendiente")
        m.append("Cultivos de cobertura entre ciclos (evita suelo desnudo)")
    if idx >= 4:
        m.append("Labranza mínima o cero (siembra directa sobre cobertura)")
        m.append("Franjas riparias y protección de cauces")
    if idx >= 5:
        m.append("Reforestación con especies nativas en laderas y cabeceras")
    if idx >= 6:
        m.append("Exclusión total de ganado y regeneración natural asistida")
    if "c" in subs:
        m.append("Acolchado orgánico y cosecha de agua de lluvia (zona árida)")
    if "s" in subs:
        m.append("Enmiendas orgánicas (compost) para mejorar estructura y agregado")
    return m


def limitations_text(cls: str, subs: List[str], soil_loss: float) -> List[str]:
    """2.4 — límites y condiciones de manejo derivados de la clasificación."""
    t = TOLERABLE_T_HA_YR
    out: List[str] = []
    if "e" in subs:
        out.append(
            f"Limitación de erosión (e): pérdida actual {soil_loss:.1f} t/ha/año "
            f"con tolerable {t:.0f}; mantener cobertura > 80 % del suelo."
        )
    if "s" in subs:
        out.append(
            "Limitación de suelo (s): textura fuera del rango intermedio "
            "(arcilla > 40 % con drenaje lento, o arena/arcilla baja con pobre "
            "agregado); manejo con enmiendas y evitar labranza en húmedo."
        )
    if "c" in subs:
        out.append(
            "Limitación climática (c): precipitación fuera de500–2500 mm/año; "
            "ajuste de fechas de siembra y cultivos tolerantes a estrés hídrico/tropical."
        )
    if not out:
        out.append("Sin limitaciones importantes para cultivos anuales y perennes.")
    out.append(f"Uso permitido: {USES[cls]}")
    return out
