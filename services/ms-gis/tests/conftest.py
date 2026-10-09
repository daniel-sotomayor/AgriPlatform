import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import parser


POLY_A = [[0.0, 0.0], [0.01, 0.0], [0.01, 0.01], [0.0, 0.01], [0.0, 0.0]]
POLY_B = [[0.02, 0.0], [0.03, 0.0], [0.03, 0.01], [0.02, 0.01], [0.02, 0.0]]
POLY_C = [[0.04, 0.0], [0.05, 0.0], [0.05, 0.01], [0.04, 0.01], [0.04, 0.0]]


def make_geojson(features: list[dict], path: Path) -> Path:
    import json

    path.write_text(
        json.dumps({"type": "FeatureCollection", "features": features}),
        encoding="utf-8",
    )
    return path


def polygon_feature(ring: list, props: dict | None = None) -> dict:
    return {
        "type": "Feature",
        "properties": props or {},
        "geometry": {"type": "Polygon", "coordinates": [ring]},
    }


def point_feature(x: float, y: float, props: dict | None = None) -> dict:
    return {
        "type": "Feature",
        "properties": props or {},
        "geometry": {"type": "Point", "coordinates": [x, y]},
    }


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(parser, "STORAGE_DIR", tmp_path / "store")
    return TestClient(app)


@pytest.fixture()
def geojson_path(tmp_path) -> Path:
    features = [
        polygon_feature(POLY_A, {"NOMBRE": "Predio Alpha"}),
        polygon_feature(POLY_B, {"NOMBRE": "Predio Beta"}),
        point_feature(0.025, 0.005, {"NOMBRE": "Estación"}),
    ]
    return make_geojson(features, tmp_path / "capa.geojson")


@pytest.fixture()
def gpkg_path(tmp_path) -> Path:
    import geopandas as gpd
    import pandas as pd
    from shapely.geometry import Polygon

    gdf = gpd.GeoDataFrame(
        {
            "NOMBRE": ["Predio Alpha", "Predio Beta"],
            "sup_ha": [1.0, 2.5],
            "visita": pd.to_datetime(["2026-01-15", "2026-02-20"]),
        },
        geometry=[Polygon(POLY_A), Polygon(POLY_B)],
        crs="EPSG:4326",
    )
    path = tmp_path / "predios.gpkg"
    gdf.to_file(path, driver="GPKG", layer="predios_2026")
    return path


@pytest.fixture()
def gpkg_3857_path(tmp_path) -> Path:
    import geopandas as gpd
    from shapely.geometry import Polygon

    # Coordenadas alrededor de Caracas en Web Mercator
    gdf = gpd.GeoDataFrame(
        {"NOMBRE": ["Caracas"]},
        geometry=[Polygon([(-7710000, 1210000), (-7700000, 1210000), (-7700000, 1220000), (-7710000, 1220000)])],
        crs="EPSG:3857",
    )
    path = tmp_path / "mercator.gpkg"
    gdf.to_file(path, driver="GPKG", layer="capa3857")
    return path


@pytest.fixture()
def zip_shapefile_path(tmp_path) -> Path:
    import geopandas as gpd
    from shapely.geometry import Polygon

    gdf = gpd.GeoDataFrame(
        {"NOMBRE": ["Alpha", "Beta"]},
        geometry=[Polygon(POLY_A), Polygon(POLY_B)],
        crs="EPSG:4326",
    )
    shp = tmp_path / "capa.shp"
    gdf.to_file(shp, driver="ESRI Shapefile")
    zip_path = tmp_path / "capa.zip"
    with zipfile.ZipFile(zip_path, "w") as zf:
        for part in tmp_path.glob("capa.*"):
            zf.write(part, part.name)
    return zip_path


def upload(client: TestClient, path: Path, name: str | None = None):
    with open(path, "rb") as fh:
        return client.post(
            "/api/v1/gis/parse",
            files={"file": (name or path.name, fh, "application/octet-stream")},
        )
