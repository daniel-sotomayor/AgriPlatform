"""Serie temporal del World Bank API (sin clave) + tendencia/anomalía.

Indicadores agrícolas WB (agregación oficial FAO/IFPRI compilada por WB):
- AG.YLD.CREL.KG  Rendimiento de cereales (kg/ha)
- AG.PRD.CREL.MT  Producción de cereales (t)
- AG.LND.AGRI.K2  Tierra agrícola (km²)
- AG.CON.FERT.ZS  Consumo de fertilizantes (kg/ha tierra arable)
- NV.AGR.TOTL.ZS  Valor agregado agrícola (% PIB)
"""

import logging
import time
from typing import List, Optional

import httpx

logger = logging.getLogger(__name__)

WB_URL = "https://api.worldbank.org/v2/country/{country}/indicator/{code}"

INDICATORS = {
    "AG.YLD.CREL.KG": {"name": "Rendimiento de cereales", "unit": "kg/ha"},
    "AG.PRD.CREL.MT": {"name": "Producción de cereales", "unit": "t"},
    "AG.LND.AGRI.K2": {"name": "Tierra agrícola", "unit": "km²"},
    "AG.CON.FERT.ZS": {"name": "Consumo de fertilizantes", "unit": "kg/ha"},
    "NV.AGR.TOTL.ZS": {"name": "Valor agregado agropecuario", "unit": "% PIB"},
}

_TTL = 86400.0
_cache: dict = {}


def _cached(key: str):
    entry = _cache.get(key)
    if entry and time.time() - entry[0] < _TTL:
        return entry[1]
    return None


def linear_trend(values: List[float]) -> Optional[float]:
    """Pendiente de mínimos cuadrados por año (kg/ha por año si la serie lo es)."""
    n = len(values)
    if n < 3:
        return None
    xs = list(range(n))
    mx = sum(xs) / n
    my = sum(values) / n
    denom = sum((x - mx) ** 2 for x in xs)
    if denom == 0:
        return None
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, values)) / denom
    return round(slope, 2)


def zscore_latest(values: List[float]) -> Optional[float]:
    """z-score del último valor frente a la serie (detecta anomalías)."""
    if len(values) < 5:
        return None
    mean = sum(values) / len(values)
    var = sum((v - mean) ** 2 for v in values) / len(values)
    std = var**0.5
    if std == 0:
        return None
    return round((values[-1] - mean) / std, 2)


async def fetch_indicator(
    country: str, code: str, start: int, end: int
) -> Optional[dict]:
    """{name, series:[{year, value}]} (sin nulos) para un país e indicador."""
    key = f"{country}:{code}:{start}:{end}"
    hit = _cached(key)
    if hit is not None:
        return hit
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(
                WB_URL.format(country=country, code=code),
                params={"format": "json", "per_page": 400, "date": f"{start}:{end}"},
            )
            resp.raise_for_status()
            payload = resp.json()
        if not payload or len(payload) < 2 or not payload[1]:
            raise ValueError("respuesta vacía")
        name = payload[1][0].get("country", {}).get("value") or country
        series = [
            {"year": int(row["date"]), "value": row["value"]}
            for row in payload[1]
            if row.get("value") is not None
        ]
        series.sort(key=lambda r: r["year"])
        result = {"name": name, "series": series}
        _cache[key] = (time.time(), result)
        return result
    except Exception as e:
        logger.warning(f"[ms-stats] World Bank falló ({country}/{code}): {e!r}")
        return None
