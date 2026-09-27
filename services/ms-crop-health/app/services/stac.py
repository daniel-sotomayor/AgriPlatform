"""Cliente del catálogo STAC Earth Search (Sentinel-2 L2A en AWS, sin API key)."""
from __future__ import annotations

import datetime as dt
import json
import logging

import httpx

logger = logging.getLogger(__name__)

STAC_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search"
COLLECTION = "sentinel-2-l2a"


def search_scenes(
    bbox: tuple[float, float, float, float],
    days: int = 60,
    max_cloud: float = 30.0,
    limit: int = 50,
) -> list[dict]:
    """Devuelve escenas Sentinel-2 con nube < max_cloud, ordenadas por fecha desc.

    Cada escena: {id, date, cloud, red, nir, green} (hrefs COG https).
    """
    end = dt.datetime.now(dt.timezone.utc)
    start = end - dt.timedelta(days=days)
    params = {
        "collections": COLLECTION,
        "bbox": ",".join(f"{v:.6f}" for v in bbox),
        "datetime": f"{start.strftime('%Y-%m-%dT00:00:00Z')}/{end.strftime('%Y-%m-%dT%H:%M:%SZ')}",
        "limit": str(limit),
        "query": json.dumps({"eo:cloud_cover": {"lt": max_cloud}}),
    }
    resp = httpx.get(STAC_SEARCH_URL, params=params, timeout=60.0)
    resp.raise_for_status()
    features = resp.json().get("features", [])

    scenes: list[dict] = []
    for feat in features:
        assets = feat.get("assets", {})
        red = assets.get("red", {}).get("href")
        nir = assets.get("nir", {}).get("href")
        swir16 = assets.get("swir16", {}).get("href")
        if not (red and nir and swir16):
            continue
        props = feat.get("properties", {})
        scenes.append(
            {
                "id": feat.get("id", ""),
                "date": (props.get("datetime") or "")[:10],
                "cloud": float(props.get("eo:cloud_cover") or 0.0),
                "red": red,
                "nir": nir,
                "swir16": swir16,
            }
        )
    scenes.sort(key=lambda s: s["date"], reverse=True)
    logger.info("[STAC] %d escenas con nube < %.0f%% para bbox %s", len(scenes), max_cloud, bbox)
    return scenes
