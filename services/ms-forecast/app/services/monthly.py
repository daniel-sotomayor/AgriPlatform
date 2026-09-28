"""3.1/3.2 — Serie de pronóstico mensual a12 meses.

Combina tres bases en una sola serie:
- short (meses1–2): mes en curso mezcla previsión Open-Meteo (≤16 días
  extrapolada al mes completo) con la climatología NASA POWER; mes+1
  solo climatología.
- medium (meses3–6): climatología NASA POWER.
- long (meses7–12): climatología escalada con los deltas CMIP6 ≈2040
  (precipitación ×(1+pct/100), tmax/tmin con su delta, tmean con el
  promedio). Si CMIP6 no está disponible se queda en climatología.

Cada punto indica su `basis` para que la interfaz lo distinga.
"""

import calendar
from datetime import date
from typing import Any, Dict, List, Optional


def _cal_month(start_month: int, k: int) -> int:
    """Mes calendario del punto k (1..12) a partir del mes en curso."""
    return (start_month + k - 2) % 12 + 1


def build_monthly(
    clim: Dict[str, Any],
    fc_days: Optional[List[Dict[str, Any]]],
    scen: Optional[Dict[str, Any]],
    today: Optional[date] = None,
) -> Dict[str, List[Dict[str, Any]]]:
    """Arma short/medium/long a partir de climatología, previsión y escenario."""
    today = today or date.today()
    start = today.month
    days_in_first = calendar.monthrange(today.year, start)[1]

    delta = (scen or {}).get("delta") or {}
    d_tmax = float(delta.get("tmax_c") or 0.0)
    d_tmin = float(delta.get("tmin_c") or 0.0)
    d_pct = float(delta.get("precip_pct") or 0.0)
    scale = 1.0 + d_pct / 100.0

    short: List[Dict[str, Any]] = []
    medium: List[Dict[str, Any]] = []
    long: List[Dict[str, Any]] = []

    for k in range(1, 13):
        cal = _cal_month(start, k)
        c = clim["months"][cal - 1]
        tmean = float(c.get("tmean_c") or 0.0)
        point: Dict[str, Any] = {
            "month": k,
            "calendar_month": cal,
            "label": c["label"],
            "precip_mm": float(c.get("precip_mm") or 0.0),
            "tmean_c": tmean,
            "tmax_c": float(c.get("tmax_c") or (tmean + 6.0)),
            "tmin_c": float(c.get("tmin_c") or (tmean - 6.0)),
            "basis": "climatologia",
        }

        if k == 1 and fc_days:
            covered = len(fc_days)
            rate_p = sum(float(d.get("precip_mm") or 0.0) for d in fc_days) / covered
            tmeans = [float(d["tmean_c"]) for d in fc_days if d.get("tmean_c") is not None]
            rate_t = sum(tmeans) / len(tmeans) if tmeans else tmean
            alpha = min(1.0, covered / days_in_first)
            projected = rate_p * days_in_first
            point["precip_mm"] = round(alpha * projected + (1.0 - alpha) * point["precip_mm"], 1)
            point["tmean_c"] = round(alpha * rate_t + (1.0 - alpha) * tmean, 1)
            point["basis"] = "pronostico"
        elif k > 6 and scen and (d_pct or d_tmax or d_tmin):
            point["precip_mm"] = round(point["precip_mm"] * scale, 1)
            point["tmax_c"] = round(point["tmax_c"] + d_tmax, 1)
            point["tmin_c"] = round(point["tmin_c"] + d_tmin, 1)
            point["tmean_c"] = round(tmean + (d_tmax + d_tmin) / 2.0, 1)
            point["basis"] = "cmip6"

        (short if k <= 2 else medium if k <= 6 else long).append(point)

    return {"short": short, "medium": medium, "long": long}
