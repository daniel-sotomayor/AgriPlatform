"""Cálculo de NDVI/NDWI leyendo ventanas de los COG de Sentinel-2 con rasterio."""
from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import rasterio
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds

logger = logging.getLogger(__name__)

WGS84 = "EPSG:4326"


def parse_bbox(raw: str) -> tuple[float, float, float, float]:
    """Parsea 'minx,miny,maxx,maxy' validando rangos y orden."""
    parts = [p.strip() for p in raw.split(",")]
    if len(parts) != 4:
        raise ValueError("bbox debe ser 'minx,miny,maxx,maxy'")
    minx, miny, maxx, maxy = (float(p) for p in parts)
    if not (-180 <= minx < maxx <= 180 and -90 <= miny < maxy <= 90):
        raise ValueError("bbox fuera de rango o con orden inválido")
    return minx, miny, maxx, maxy


def ndvi(nir: np.ndarray, red: np.ndarray) -> np.ndarray:
    """NDVI = (NIR - Rojo) / (NIR + Rojo); NaN donde no hay datos válidos."""
    nir = nir.astype("float32")
    red = red.astype("float32")
    denom = nir + red
    out = np.full(nir.shape, np.nan, dtype="float32")
    np.divide(nir - red, denom, out=out, where=denom > 0)
    return out


def ndwi(nir: np.ndarray, swir: np.ndarray) -> np.ndarray:
    """NDWI de Gao = (NIR - SWIR) / (NIR + SWIR): contenido de agua de la vegetación
    (positivo con vegetación húmeda, negativo con estrés hídrico)."""
    nir = nir.astype("float32")
    swir = swir.astype("float32")
    denom = nir + swir
    out = np.full(nir.shape, np.nan, dtype="float32")
    np.divide(nir - swir, denom, out=out, where=denom > 0)
    return out


def arr_stats(arr: np.ndarray) -> dict | None:
    valid = arr[~np.isnan(arr)]
    if valid.size < 10:
        return None
    return {
        "mean": float(valid.mean()),
        "min": float(valid.min()),
        "max": float(valid.max()),
        "pixels": int(valid.size),
    }


def _read_window(href: str, bbox: tuple[float, float, float, float], out_shape=None) -> np.ndarray:
    with rasterio.open(href) as src:
        bounds = transform_bounds(WGS84, src.crs, *bbox)
        window = from_bounds(*bounds, transform=src.transform)
        return src.read(
            1,
            window=window,
            out_shape=out_shape,
            boundless=True,
            fill_value=0,
            masked=True,
        ).filled(0)


def compute_scene(scene: dict, bbox: tuple[float, float, float, float]) -> dict | None:
    """NDVI/NDWI medios de una escena sobre el bbox de la parcela (o None si no hay píxeles)."""
    import time

    try:
        t0 = time.time()
        red = _read_window(scene["red"], bbox)
        t_red = time.time() - t0
        t0 = time.time()
        nir = _read_window(scene["nir"], bbox, out_shape=red.shape)
        t_nir = time.time() - t0
        t0 = time.time()
        swir = _read_window(scene["swir16"], bbox, out_shape=red.shape)
        t_swir = time.time() - t0
        logger.info(
            "[NDVI] escena %s leída en %.1fs (rojo %.1fs, nir %.1fs, swir %.1fs)",
            scene["date"], t_red + t_nir + t_swir, t_red, t_nir, t_swir,
        )
    except Exception as e:  # GDAL/red caída: se descarta la escena
        logger.warning("[NDVI] fallo leyendo escena %s: %s", scene["id"], e)
        return None

    ndvi_stats = arr_stats(ndvi(nir, red))
    ndwi_stats = arr_stats(ndwi(nir, swir))
    if not ndvi_stats:
        return None

    return {
        "date": scene["date"],
        "ndvi": round(ndvi_stats["mean"], 4),
        "ndwi": round((ndwi_stats or {"mean": 0.0})["mean"], 4),
        "cloud": round(scene["cloud"], 1),
        "scene_id": scene["id"],
        "pixels": ndvi_stats["pixels"],
    }


def compute_history(scenes: list[dict], bbox: tuple[float, float, float, float], max_scenes: int) -> list[dict]:
    """NDVI/NDWI de las últimas escenas, en paralelo (4 hilos), orden ascendente por fecha."""
    selected = scenes[:max_scenes]
    if not selected:
        return []
    with ThreadPoolExecutor(max_workers=min(4, len(selected))) as pool:
        results = list(pool.map(lambda s: compute_scene(s, bbox), selected))
    points = [r for r in results if r]
    points.sort(key=lambda p: p["date"])
    return points
