"""SPI (Standardized Precipitation Index) con ajuste gamma por mes calendario.

Referencia metodológica: McKee et al. (1993) / Dougles et al. (1984):
1. Agregar precipitación diaria a totales mensuales (escala 1) o sumas móviles
   (escala N meses).
2. Para cada mes calendario, ajustar la distribución gamma (MLE, loc=0) a los
   totales históricos de ese mes, tratando los ceros como masa puntual.
3. SPI = Φ⁻¹(F(x)) con F(x) = q + (1-q)·G(x); q = fracción de meses secos.
"""

from datetime import date
from typing import Dict, List, Optional, Tuple

import numpy as np
from scipy import stats


def aggregate_monthly(dates: List[str], precip: List[Optional[float]]) -> List[Tuple[str, float]]:
    """Suma diaria → total por mes calendario (YYYY-MM)."""
    buckets: Dict[str, float] = {}
    for d, p in zip(dates, precip):
        if p is None:
            continue
        buckets[d[:7]] = buckets.get(d[:7], 0.0) + float(p)
    return sorted(buckets.items())


def _rolling(series: List[Tuple[str, float]], scale: int) -> List[Tuple[str, float]]:
    """Suma móvil de `scale` meses terminando en cada mes."""
    if scale <= 1:
        return series
    out: List[Tuple[str, float]] = []
    for i in range(len(series)):
        window = series[max(0, i - scale + 1) : i + 1]
        if len(window) < scale:
            out.append((series[i][0], -1.0))  # insuficiente
        else:
            out.append((series[i][0], sum(v for _, v in window)))
    return out


def label_for_spi(spi: Optional[float]) -> str:
    if spi is None:
        return "Sin datos"
    if spi >= 2:
        return "Extremadamente húmedo"
    if spi >= 1.5:
        return "Muy húmedo"
    if spi >= 1:
        return "Húmedo"
    if spi > -1:
        return "Normal"
    if spi > -1.5:
        return "Sequía moderada"
    if spi > -2:
        return "Sequía severa"
    return "Sequía extrema"


def compute_spi(
    dates: List[str],
    precip: List[Optional[float]],
    scale: int = 1,
    months: int = 24,
    min_samples: int = 12,
) -> List[dict]:
    """SPI mensual de los últimos `months` meses (None si no hay muestra suficiente)."""
    monthly = aggregate_monthly(dates, precip)
    series = _rolling(monthly, scale)

    # muestras por mes calendario (solo con valores válidos)
    by_month: Dict[int, List[float]] = {}
    for ym, total in series:
        if total < 0:
            continue
        by_month.setdefault(int(ym[5:7]), []).append(total)

    fitted: Dict[int, tuple] = {}
    stats_by_month: Dict[int, Tuple[float, float]] = {}
    for m, values in by_month.items():
        arr = np.array(values, dtype=float)
        stats_by_month[m] = (float(arr.mean()), float(arr.std(ddof=1)) if len(arr) > 1 else 0.0)
        positives = arr[arr > 0]
        q = float((arr <= 0).mean())
        if len(arr) >= min_samples and len(positives) >= min_samples:
            try:
                a, loc, c = stats.gamma.fit(positives, floc=0)
                fitted[m] = (q, a, loc, c)
            except Exception:
                fitted[m] = None
        else:
            fitted[m] = None

    valid = [(ym, total) for ym, total in series if total >= 0]
    tail = valid[-months:]
    out: List[dict] = []
    for ym, total in tail:
        m = int(ym[5:7])
        spi: Optional[float] = None
        spec = fitted.get(m)
        if spec is not None:
            q, a, loc, c = spec
            if total <= 0:
                cdf = max(q, 1e-6) if q > 0 else 1e-6
            else:
                cdf = q + (1 - q) * stats.gamma.cdf(total, a, loc=loc, scale=c)
            cdf = min(max(cdf, 1e-6), 1 - 1e-6)
            spi = round(float(stats.norm.ppf(cdf)), 2)
        else:
            mean, std = stats_by_month.get(m, (0.0, 0.0))
            if std and std > 0:
                # respaldo: z-score estandarizado (muestra insuficiente para gamma)
                z = (total - mean) / std
                spi = round(float(np.clip(z, -3.5, 3.5)), 2)
        out.append({"month": ym, "precip_mm": round(total, 1), "spi": spi})
    return out
