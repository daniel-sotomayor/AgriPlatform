"""Cliente de SoilGrids v2.0 (ISRIC) con caché agresiva y reintentos.

SoilGrids limita la tasa de peticiones (503 tras varias consultas) y a veces
responde con valores nulos: se cachea 30 días por coordenada, se serializan
las consultas con un lock global y se reintenta con backoff. Si no hay datos,
el router cae a los valores pedotransfer.
"""

import asyncio
import logging
import time
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

SOILGRIDS_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query"
_PROPERTIES = ["clay", "sand", "silt", "phh2o", "soc"]
_DEPTHS = ["0-5cm", "5-15cm"]
_CACHE_TTL = 30 * 24 * 3600  # el suelo no cambia: caché de 30 días
_FAIL_TTL = 600  # si ISRIC está limitado (503), no volver a preguntar 10 min


_MISSING = object()


class SoilGridsClient:
    def __init__(self):
        self._cache: dict[str, tuple[float, Optional[dict]]] = {}
        self._lock = asyncio.Lock()
        self._inflight: set[str] = set()

    @staticmethod
    def _key(lat: float, lon: float) -> str:
        return f"{round(lat, 3)}:{round(lon, 3)}"

    def _fresh(self, key: str):
        """Devuelve el valor cacheado (puede ser None = fallo cacheado)
        o _MISSING si no hay entrada vigente."""
        hit = self._cache.get(key)
        if not hit:
            return _MISSING
        ts, value = hit
        ttl = _FAIL_TTL if value is None else _CACHE_TTL
        if time.time() - ts < ttl:
            return value
        return _MISSING

    async def get_properties(self, lat: float, lon: float) -> Optional[dict]:
        """Consulta bloqueante (usada por /soil/properties)."""
        key = self._key(lat, lon)
        cached = self._fresh(key)
        if cached is not _MISSING:
            return cached

        async with self._lock:  # serializa: respeta el rate-limit de ISRIC
            cached = self._fresh(key)
            if cached is not _MISSING:
                return cached
            result = await self._fetch(lat, lon)
            self._cache[key] = (time.time(), result)  # cachea aciertos y fallos
            return result

    def get_cached(self, lat: float, lon: float) -> Optional[dict]:
        """Solo caché: nunca bloquea (usada por /soil/balance)."""
        cached = self._fresh(self._key(lat, lon))
        return cached if cached is not _MISSING else None

    def warm(self, lat: float, lon: float) -> None:
        """Refresca SoilGrids en segundo plano si no hay entrada vigente."""
        key = self._key(lat, lon)
        if self._fresh(key) is not _MISSING or key in self._inflight:
            return
        self._inflight.add(key)

        async def _bg():
            try:
                result = await self._fetch(lat, lon)
                self._cache[key] = (time.time(), result)
            except Exception as e:
                logger.warning(f"[SoilGrids] warm falló: {e}")
            finally:
                self._inflight.discard(key)

        asyncio.create_task(_bg())

    async def _fetch(self, lat: float, lon: float) -> Optional[dict]:
        params: list[tuple[str, str]] = [("lon", str(lon)), ("lat", str(lat))]
        for p in _PROPERTIES:
            params.append(("property", p))
        for d in _DEPTHS:
            params.append(("depth", d))

        async with httpx.AsyncClient(timeout=25.0) as client:
            for attempt, delay in enumerate((0.0, 3.0)):
                if delay:
                    await asyncio.sleep(delay)
                try:
                    resp = await client.get(SOILGRIDS_URL, params=params)
                    if resp.status_code != 200:
                        logger.warning(f"[SoilGrids] HTTP {resp.status_code} (intento {attempt + 1})")
                        continue
                    parsed = self._parse(resp.json())
                    if parsed:
                        return parsed
                    logger.warning("[SoilGrids] respuesta sin valores útiles")
                    return None  # sin datos: no insistir (rate-limit)
                except Exception as e:
                    logger.warning(f"[SoilGrids] error (intento {attempt + 1}): {e}")
        return None

    @staticmethod
    def _parse(payload: dict) -> Optional[dict]:
        layers = payload.get("properties", {}).get("layers", [])
        out: dict = {"layers": {}}
        for layer in layers:
            name = layer.get("name")
            unit = layer.get("unit_measure", {})
            factor = unit.get("d_factor", 1) or 1
            target = unit.get("target_units", "")
            for depth in layer.get("depths", []):
                label = depth.get("label")
                mean = depth.get("values", {}).get("mean")
                if mean is None:
                    continue
                value = round(mean / factor, 2)
                out["layers"].setdefault(label, {})[name] = {"value": value, "unit": target}
        if not out["layers"] or "0-5cm" not in out["layers"]:
            return None
        top = out["layers"]["0-5cm"]
        if not all(k in top for k in ("clay", "sand", "silt")):
            return None
        soc = top.get("soc", {}).get("value")
        # SoilGrids entrega SOC en g/kg (target_units); convertir a %
        soc_pct = round(soc / 10, 2) if soc is not None else None
        return {
            "sand_pct": top["sand"]["value"],
            "silt_pct": top["silt"]["value"],
            "clay_pct": top["clay"]["value"],
            "ph": top.get("phh2o", {}).get("value"),
            "organic_carbon_pct": soc_pct,
            "ph_5_15cm": (out["layers"].get("5-15cm", {}) or {}).get("phh2o", {}).get("value"),
            "source": "soilgrids",
        }
