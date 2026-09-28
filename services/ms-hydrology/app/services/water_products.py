"""Productos hidrológicos del PDF — 4.5, 4.6 y 5.4.

4.6/5.4 — Escurrimiento superficial con el método SCS-CN (USDA-NRCS,
Curve Number):  S = 25400/CN − 254;  Q = (P − 0.2S)² / (P + 0.8S) si
P > 0.2S, en caso contrario Q = 0. CN de cultivo en hileras sobre
pendiente suave (tabla USDA): A=60, B=72, C=81, D=88. Grupo hidrológico
(A–D) derivado de la textura USDA del suelo.

4.5 — Balance hídrico de embalse (modelo propio "precipitación − ET0"):
ET0 por Hargreaves (FAO-56): ET0 = 0.0023·Ra·(Tmed+17.8)·√(Tmáx−Tmín),
con Ra radiación extraterrestre diaria (FAO-56 anexo). Tendencia del
nivel a partir de los balances de30 días pasados y7 días pronosticados.
"""

import math
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

HSG_BY_TEXTURE = {
    "sand": "A",
    "loamy_sand": "A",
    "sandy_loam": "B",
    "loam": "B",
    "silt": "C",
    "silt_loam": "C",
    "sandy_clay_loam": "C",
    "clay_loam": "D",
    "sandy_clay": "D",
    "silt_clay": "D",
    "clay": "D",
}
DEFAULT_HSG = "B"

# CN cultivo en hileras, pendiente suave (USDA-NRCS Table2, dry/normal)
CROPLAND_CN = {"A": 60.0, "B": 72.0, "C": 81.0, "D": 88.0}


def hydrologic_group(soil_type: Optional[str]) -> str:
    if not soil_type:
        return DEFAULT_HSG
    return HSG_BY_TEXTURE.get(soil_type.lower().replace("-", "_"), DEFAULT_HSG)


def curve_number(soil_type: Optional[str], cn_override: Optional[float] = None) -> Tuple[float, str]:
    hsg = hydrologic_group(soil_type)
    if cn_override is not None:
        return float(cn_override), hsg
    return CROPLAND_CN[hsg], hsg


def scs_runoff_mm(precip_mm: float, cn: float) -> float:
    if precip_mm <= 0 or cn <= 0:
        return 0.0
    s = 25400.0 / cn - 254.0
    ia = 0.2 * s
    if precip_mm <= ia:
        return 0.0
    q = (precip_mm - ia) ** 2 / (precip_mm - ia + s)
    return round(max(q, 0.0), 2)


def classify_runoff(q_mm: float) -> str:
    if q_mm < 2:
        return "Bajo"
    if q_mm < 10:
        return "Moderado"
    if q_mm < 25:
        return "Alto"
    return "Muy alto"


def extraterrestrial_radiation(lat_deg: float, doy: int) -> float:
    """Ra MJ/m²/día (FAO-56)."""
    lat = math.radians(lat_deg)
    j = max(1, min(366, doy))
    dr = 1 + 0.033 * math.cos(2 * math.pi * j / 365)
    delta = 0.409 * math.sin(2 * math.pi * j / 365 - 1.39)
    cos_ws = -math.tan(lat) * math.tan(delta)
    ws = math.acos(max(-1.0, min(1.0, cos_ws)))
    gsc = 0.0820
    ra = (24 * 60 / math.pi) * gsc * dr * (
        ws * math.sin(lat) * math.sin(delta)
        + math.cos(lat) * math.cos(delta) * math.sin(ws)
    )
    return round(max(ra, 0.0), 2)


def hargreaves_et0(tmax_c: float, tmin_c: float, ra: float) -> float:
    """ET0 Hargreaves (FAO-56) mm/día."""
    tmean = (tmax_c + tmin_c) / 2
    trange = max(tmax_c - tmin_c, 0.5)
    et0 = 0.0023 * ra * (tmean + 17.8) * math.sqrt(trange)
    return round(max(et0, 0.0), 2)


def _et0_for_day(lat: float, day: Dict[str, Any]) -> float:
    try:
        doy = datetime.strptime(day["date"], "%Y-%m-%d").timetuple().tm_yday
    except (KeyError, ValueError):
        doy = 180
    ra = extraterrestrial_radiation(lat, doy)
    tmax = day.get("tmax_c")
    tmin = day.get("tmin_c")
    if tmax is None or tmin is None:
        return 0.0
    return hargreaves_et0(float(tmax), float(tmin), ra)


def balance_period(lat: float, days: List[Dict[str, Any]]) -> Dict[str, float]:
    precip = round(sum(float(d.get("precip_mm") or 0) for d in days), 1)
    et0 = round(sum(_et0_for_day(lat, d) for d in days), 1)
    return {
        "precip_mm": precip,
        "et0_mm": et0,
        "balance_mm": round(precip - et0, 1),
    }


def classify_trend(past_balance_mm: float, future_balance_mm: float) -> str:
    total = past_balance_mm + future_balance_mm
    if total > 20:
        return "Subiendo"
    if total < -20:
        return "Bajando"
    return "Estable"


def runoff_recommendations(max_q: float, total_q: float) -> List[str]:
    recs = ["Verificar drenajes y zanjas antes de las lluvias pronosticadas"]
    if max_q >= 10:
        recs.append(
            "Escurrimiento alto previsto: reforzar cobertura del suelo y evitar labranza"
        )
    if max_q >= 25:
        recs.append(
            "Riesgo de escorrentía severa: instalar barreras temporales y retirar "
            "ganado de laderas durante el evento"
        )
    if total_q >= 50:
        recs.append(
            "Volumen semanal elevado: evaluar canalización y puntos de convergencia"
        )
    return recs
