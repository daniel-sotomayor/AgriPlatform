"""Grados-Día de Crecimiento (GDD) FAO/UC Davis: max(0, (Tmax+Tmin)/2 - base)."""

from typing import List, Optional


def compute_gdd(days: List[dict], base: float = 10.0) -> List[dict]:
    """days: [{date, temperature_max, temperature_min}] → gdd diario + acumulado."""
    out: List[dict] = []
    acc = 0.0
    for d in days:
        tmax = d.get("temperature_max")
        tmin = d.get("temperature_min")
        if tmax is None or tmin is None:
            continue
        gdd = max(0.0, (tmax + tmin) / 2 - base)
        acc += gdd
        out.append(
            {
                "date": d.get("date"),
                "tmax": tmax,
                "tmin": tmin,
                "gdd": round(gdd, 1),
                "accumulated": round(acc, 1),
            }
        )
    return out
