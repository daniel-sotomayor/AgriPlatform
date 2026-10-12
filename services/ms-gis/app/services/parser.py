"""Parser de capas GIS (Fase G — SCIP-006).

Recibe archivos .gpkg / .geojson / .zip (shapefile) / .kml / .kmz, lista sus
capas, genera un preview reproyectado a EPSG:4326 y permite exportar hasta un
límite de features como GeoJSON para convertirlos en parcelas.

Los archivos se guardan en disco (GIS_STORAGE_DIR) y se registran con un
parse_id temporal (GIS_FILE_TTL_HOURS) — la memoria no crece con el tamaño.
"""

from __future__ import annotations

import math
import os
import shutil
import time
import uuid
import zipfile
from pathlib import Path
from typing import Any

import pyogrio

SUPPORTED_EXTENSIONS = {".gpkg", ".geojson", ".json", ".zip", ".kml", ".kmz"}

STORAGE_DIR = Path(os.environ.get("GIS_STORAGE_DIR", "/tmp/ms-gis-layers"))
TTL_HOURS = float(os.environ.get("GIS_FILE_TTL_HOURS", "6"))
PREVIEW_FEATURES = int(os.environ.get("GIS_PREVIEW_FEATURES", "200"))
MAX_EXPORT_FEATURES = int(os.environ.get("GIS_MAX_EXPORT_FEATURES", "5000"))
MAX_UPLOAD_MB = int(os.environ.get("GIS_MAX_UPLOAD_MB", "512"))

_registry: dict[str, dict[str, Any]] = {}


class GisError(Exception):
    """Error de negocio mapeado a HTTP (status + detail)."""

    def __init__(self, detail: str, status: int = 400):
        super().__init__(detail)
        self.detail = detail
        self.status = status


def _cleanup_expired() -> None:
    now = time.time()
    expired = [
        pid
        for pid, entry in _registry.items()
        if now - entry["created_at"] > TTL_HOURS * 3600
    ]
    for pid in expired:
        entry = _registry.pop(pid, None)
        if entry:
            try:
                Path(entry["path"]).unlink(missing_ok=True)
            except OSError:
                pass


def _resolve_dataset_path(path: Path) -> str:
    """Devuelve la ruta que GDAL debe abrir (resuelve .zip → interno)."""
    if path.suffix.lower() != ".zip":
        return str(path)
    try:
        with zipfile.ZipFile(path) as zf:
            names = zf.namelist()
    except zipfile.BadZipFile as exc:
        raise GisError(f"ZIP inválido: {exc}", 400) from exc

    def usable(name: str) -> bool:
        return not name.startswith("__MACOSX") and not name.endswith("/")

    shp = next(
        (n for n in names if usable(n) and n.lower().endswith(".shp")), None
    )
    if shp is not None:
        return f"/vsizip/{path}/{shp}"
    other = next(
        (
            n
            for n in names
            if usable(n) and n.lower().endswith((".geojson", ".gpkg", ".json"))
        ),
        None,
    )
    if other is None:
        raise GisError(
            "El .zip no contiene ningún .shp/.geojson/.gpkg utilizable", 400
        )
    return f"/vsizip/{path}/{other}"


def _normalize_crs(crs: Any) -> str | None:
    """Normaliza el CRS a 'EPSG:XXXX' corto (la columna de BD es varchar(64))."""
    if crs is None:
        return None
    text = str(crs).strip()
    if not text:
        return None
    if text.upper().startswith("EPSG:"):
        return text.upper()[:64]
    try:
        from pyproj import CRS

        parsed = CRS.from_user_input(text)
        epsg = parsed.to_epsg()
        if epsg:
            return f"EPSG:{epsg}"
    except Exception:
        pass
    return text[:64]


def _transform_bbox(bbox: list[float] | None, crs: str | None) -> list[float] | None:
    """Reproyecta las 4 esquinas del bbox a EPSG:4326 (aprox. suficiente)."""
    if not bbox or len(bbox) != 4:
        return bbox
    if not crs or crs.upper() in {"EPSG:4326", "WGS84", "OGC:CRS84"}:
        return bbox
    try:
        from pyproj import Transformer
    except ImportError:
        return bbox
    try:
        transformer = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)
        minx, miny, maxx, maxy = bbox
        xs: list[float] = []
        ys: list[float] = []
        for x, y in ((minx, miny), (minx, maxy), (maxx, miny), (maxx, maxy)):
            tx, ty = transformer.transform(x, y)
            xs.append(tx)
            ys.append(ty)
        return [min(xs), min(ys), max(xs), max(ys)]
    except Exception:
        return bbox


def _scalar(value: Any) -> Any:
    """Convierte valores de fila (numpy/pandas/datetime) a JSON-safe."""
    if value is None:
        return None
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if hasattr(value, "item"):  # numpy scalar
        try:
            value = value.item()
        except Exception:
            pass
    if hasattr(value, "isoformat") and not isinstance(value, (str, bytes)):
        try:
            return value.isoformat()
        except Exception:
            return str(value)
    if isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def _gdf_to_feature_collection(gdf: Any) -> dict[str, Any]:
    """GeoDataFrame → FeatureCollection (EPSG:4326, propiedades JSON-safe)."""
    if gdf is None or len(gdf) == 0:
        return {"type": "FeatureCollection", "features": []}
    if gdf.crs is not None:
        try:
            epsg = gdf.crs.to_epsg()
        except Exception:
            epsg = None
        if epsg is not None and epsg != 4326:
            gdf = gdf.to_crs(4326)
    geom_col = gdf.geometry.name
    features: list[dict[str, Any]] = []
    for _, row in gdf.iterrows():
        geom = row[geom_col]
        if geom is None or geom.is_empty:
            continue
        properties = {
            key: _scalar(val) for key, val in row.items() if key != geom_col
        }
        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": geom.geom_type,
                    "coordinates": _coords_json(geom),
                },
                "properties": properties,
            }
        )
    return {"type": "FeatureCollection", "features": features}


def _coords_json(geom: Any) -> Any:
    """Coordenadas de shapely → listas anidadas JSON-safe (sin NaN)."""
    mapping = geom.__geo_interface__["coordinates"]
    return _clean_coords(mapping)


def _clean_coords(coords: Any) -> Any:
    if isinstance(coords, (list, tuple)):
        return [_clean_coords(c) for c in coords]
    if isinstance(coords, float):
        return coords if math.isfinite(coords) else None
    if isinstance(coords, int):
        return coords
    try:
        value = float(coords)
        return value if math.isfinite(value) else None
    except (TypeError, ValueError):
        return None


def save_upload(filename: str, source_file: Any) -> Path:
    """Guarda el upload en Storage; valida extensión y tamaño."""
    ext = Path(filename or "").suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise GisError(
            f"Formato no soportado: {ext or '(sin extensión)'} — "
            f"use {', '.join(sorted(SUPPORTED_EXTENSIONS))}",
            415,
        )
    _cleanup_expired()
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    path = STORAGE_DIR / f"{uuid.uuid4().hex}{ext}"
    with open(path, "wb") as out:
        shutil.copyfileobj(source_file, out)
    size_mb = path.stat().st_size / (1024 * 1024)
    if size_mb > MAX_UPLOAD_MB:
        path.unlink(missing_ok=True)
        raise GisError(f"El archivo supera el límite de {MAX_UPLOAD_MB} MB", 413)
    if path.stat().st_size == 0:
        path.unlink(missing_ok=True)
        raise GisError("El archivo está vacío", 400)
    return path


def _list_layers(dataset_path: str) -> list[dict[str, Any]]:
    try:
        raw = pyogrio.list_layers(dataset_path)
    except Exception as exc:
        raise GisError(f"No se pudo leer el archivo GIS: {exc}", 400) from exc
    layers: list[dict[str, Any]] = []
    for row in raw:
        name = str(row[0])
        geom_type = str(row[1]) if row[1] is not None else "Unknown"
        layers.append(
            {
                "name": name,
                "geometry_type": geom_type,
                "features": 0,
                "crs": None,
                "bbox": None,
            }
        )
    if not layers:
        raise GisError("El archivo no contiene capas", 400)
    return layers


def _layer_info(dataset_path: str, layer: str) -> dict[str, Any]:
    try:
        info = pyogrio.read_info(
            dataset_path,
            layer=layer,
            force_feature_count=True,
            force_total_bounds=True,
        )
    except Exception as exc:
        raise GisError(f"No se pudo leer la capa '{layer}': {exc}", 400) from exc
    crs = _normalize_crs(info.get("crs"))
    raw_bbox = info.get("total_bounds")
    bbox = [float(v) for v in raw_bbox] if raw_bbox is not None else None
    return {
        "geometry_type": str(info.get("geometry_type") or "Unknown"),
        "features": int(info.get("features") or 0),
        "crs": crs,
        "bbox": _transform_bbox(bbox, crs),
    }


def parse_file(path: Path, selected_layer: str | None = None) -> dict[str, Any]:
    """Parsea el archivo: lista de capas + preview + registro temporal."""
    dataset_path = _resolve_dataset_path(path)
    warnings: list[str] = []
    layers = _list_layers(dataset_path)

    for layer in layers:
        layer.update(_layer_info(dataset_path, layer["name"]))

    selected = next(
        (l for l in layers if l["name"] == selected_layer), layers[0]
    )
    if selected_layer and selected["name"] != selected_layer:
        raise GisError(f"La capa '{selected_layer}' no existe en el archivo", 400)

    if selected["crs"] is None:
        warnings.append(
            "La capa no declara CRS: se asume EPSG:4326 (coordenadas sin reproyectar)"
        )

    preview = _read_preview(dataset_path, selected["name"], selected["crs"], warnings)

    parse_id = uuid.uuid4().hex
    _registry[parse_id] = {
        "path": str(path),
        "dataset_path": dataset_path,
        "layers": [l["name"] for l in layers],
        "created_at": time.time(),
    }
    return {
        "parse_id": parse_id,
        "layers": layers,
        "selected": selected,
        "preview": preview,
        "warnings": warnings,
    }


def _read_preview(
    dataset_path: str, layer: str, crs: str | None, warnings: list[str]
) -> dict[str, Any]:
    import geopandas as gpd  # noqa: F401  (garantiza import de geopandas)

    try:
        gdf = pyogrio.read_dataframe(
            dataset_path,
            layer=layer,
            max_features=PREVIEW_FEATURES,
            datetime_as_string=True,
        )
    except Exception as exc:
        raise GisError(f"No se pudo generar el preview: {exc}", 400) from exc
    if crs is None and gdf.crs is None:
        try:
            gdf = gdf.set_crs(4326, allow_override=True)
        except Exception:
            warnings.append("No se pudo asignar CRS al preview")
    try:
        return _gdf_to_feature_collection(gdf)
    except Exception as exc:
        raise GisError(f"Error al serializar el preview: {exc}", 400) from exc


def export_features(
    parse_id: str,
    layer: str | None = None,
    limit: int = MAX_EXPORT_FEATURES,
    offset: int = 0,
) -> dict[str, Any]:
    """Exporta hasta `limit` features (desde `offset`) como GeoJSON (EPSG:4326)."""
    entry = _registry.get(parse_id)
    if entry is None or time.time() - entry["created_at"] > TTL_HOURS * 3600:
        if entry:
            _registry.pop(parse_id, None)
        raise GisError("El archivo expiró o no existe; vuelve a subirlo", 404)

    path = Path(entry["path"])
    if not path.exists():
        _registry.pop(parse_id, None)
        raise GisError("El archivo ya no está disponible; vuelve a subirlo", 404)

    dataset_path = entry["dataset_path"]
    target_layer = layer or _list_layers(dataset_path)[0]["name"]
    if target_layer not in entry["layers"]:
        raise GisError(f"La capa '{target_layer}' no existe en el archivo", 400)

    safe_limit = max(1, min(int(limit), MAX_EXPORT_FEATURES))
    safe_offset = max(0, int(offset))
    info = _layer_info(dataset_path, target_layer)
    warnings: list[str] = []
    if info["crs"] is None:
        warnings.append("CRS desconocido: se asume EPSG:4326")

    try:
        gdf = pyogrio.read_dataframe(
            dataset_path,
            layer=target_layer,
            max_features=safe_limit,
            skip_features=safe_offset,
            datetime_as_string=True,
        )
    except Exception as exc:
        raise GisError(f"No se pudo exportar la capa: {exc}", 400) from exc
    if info["crs"] is None and gdf.crs is None:
        try:
            gdf = gdf.set_crs(4326, allow_override=True)
        except Exception:
            pass

    fc = _gdf_to_feature_collection(gdf)
    return {
        "type": "FeatureCollection",
        "features": fc["features"],
        "returned": len(fc["features"]),
        "total": info["features"],
        "capped": info["features"] > len(fc["features"]),
        "warnings": warnings,
    }


def delete_file(parse_id: str) -> bool:
    entry = _registry.pop(parse_id, None)
    if entry is None:
        return False
    try:
        Path(entry["path"]).unlink(missing_ok=True)
    except OSError:
        pass
    return True


def delete_stored(path: Path) -> None:
    """Borra un archivo guardado sin pasar por el registry (error al parsear)."""
    try:
        path.unlink(missing_ok=True)
    except OSError:
        pass
