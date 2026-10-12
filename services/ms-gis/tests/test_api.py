from pathlib import Path

from app.services import parser
from tests.conftest import POLY_A, POLY_B, POLY_C, make_geojson, polygon_feature, upload


def test_health_y_root(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["agent"] == "SCIP-006"

    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["status"] == "active"


def test_parse_geojson_ok(client, geojson_path):
    res = upload(client, geojson_path)
    assert res.status_code == 200, res.text
    body = res.json()

    assert body["parse_id"]
    assert len(body["layers"]) == 1
    assert body["selected"]["features"] == 3
    assert body["selected"]["crs"] in ("EPSG:4326", None)
    assert len(body["preview"]["features"]) == 3

    names = [f["properties"].get("NOMBRE") for f in body["preview"]["features"]]
    assert "Predio Alpha" in names

    # bbox coherente con las coordenadas del archivo
    bbox = body["selected"]["bbox"]
    assert bbox is not None
    assert -0.001 <= bbox[0] <= 0.06
    assert -0.001 <= bbox[1] <= 0.02


def test_parse_extension_no_soportada(client, tmp_path):
    bad = tmp_path / "datos.txt"
    bad.write_text("hola")
    res = upload(client, bad)
    assert res.status_code == 415


def test_parse_archivo_vacio(client, tmp_path):
    empty = tmp_path / "vacio.geojson"
    empty.write_text("")
    res = upload(client, empty)
    assert res.status_code == 400


def test_parse_geojson_corrupto(client, tmp_path):
    broken = tmp_path / "roto.geojson"
    broken.write_text("{esto no es geojson")
    res = upload(client, broken)
    assert res.status_code == 400


def test_preview_respeta_limite_configurado(client, tmp_path, monkeypatch):
    features = [
        polygon_feature(POLY_A),
        polygon_feature(POLY_B),
        polygon_feature(POLY_C),
    ]
    src = make_geojson(features, tmp_path / "tres.geojson")
    monkeypatch.setattr(parser, "PREVIEW_FEATURES", 2)
    res = upload(client, src)
    assert res.status_code == 200
    assert len(res.json()["preview"]["features"]) == 2


def test_parse_gpkg_multipropiedades_datetime(client, gpkg_path):
    res = upload(client, gpkg_path)
    assert res.status_code == 200, res.text
    body = res.json()

    assert body["selected"]["name"] == "predios_2026"
    assert body["selected"]["features"] == 2
    assert body["selected"]["crs"] == "EPSG:4326"

    props = body["preview"]["features"][0]["properties"]
    assert props["NOMBRE"] == "Predio Alpha"
    assert props["sup_ha"] == 1.0
    # datetime serializado como string ISO (no objeto)
    assert isinstance(props["visita"], str)
    assert props["visita"].startswith("2026-01-15")


def test_parse_gpkg_reproyecta_bbox_a_4326(client, gpkg_3857_path):
    res = upload(client, gpkg_3857_path)
    assert res.status_code == 200, res.text
    body = res.json()

    assert body["selected"]["crs"] == "EPSG:3857"
    minx, miny, maxx, maxy = body["selected"]["bbox"]
    # EPSG:3857 de Caracas → grados decimales ~-69.9, 10.5
    assert -71 < minx < -68
    assert -71 < maxx < -68
    assert 9 < miny < 12
    assert 9 < maxy < 12

    # el preview viene en 4326
    geom = body["preview"]["features"][0]["geometry"]
    lng = geom["coordinates"][0][0][0]
    assert -71 < lng < -68


def test_parse_zip_shapefile(client, zip_shapefile_path):
    res = upload(client, zip_shapefile_path)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["selected"]["features"] == 2
    assert len(body["preview"]["features"]) == 2


def test_parse_zip_sin_capas_utiles(client, tmp_path):
    import zipfile

    bad_zip = tmp_path / "sin.shp.zip"
    with zipfile.ZipFile(bad_zip, "w") as zf:
        zf.writestr("leeme.txt", "nada")
    res = upload(client, bad_zip)
    assert res.status_code == 400


def test_export_limit_y_capped(client, geojson_path):
    parse_id = upload(client, geojson_path).json()["parse_id"]

    res = client.post(
        "/api/v1/gis/export", json={"parse_id": parse_id, "limit": 2}
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["returned"] == 2
    assert body["total"] == 3
    assert body["capped"] is True
    assert len(body["features"]) == 2
    assert all(f["type"] == "Feature" for f in body["features"])


def test_export_offset_paginacion(client, geojson_path):
    """G7c: offset (skip_features) permite importar en lotes sin repetir."""
    parse_id = upload(client, geojson_path).json()["parse_id"]

    res = client.post(
        "/api/v1/gis/export", json={"parse_id": parse_id, "limit": 2, "offset": 1}
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["returned"] == 2
    assert body["total"] == 3
    names = [f["properties"]["NOMBRE"] for f in body["features"]]
    assert names == ["Predio Beta", "Estación"]

    # offset mas alla del total → lote vacio (el gateway corta el loop)
    res2 = client.post(
        "/api/v1/gis/export", json={"parse_id": parse_id, "limit": 2, "offset": 10}
    )
    assert res2.status_code == 200
    assert res2.json()["returned"] == 0


def test_export_incluye_geometrias_no_poligonas(client, geojson_path):
    """El gateway descarta Points; aquí se exportan tal cual."""
    parse_id = upload(client, geojson_path).json()["parse_id"]
    res = client.post("/api/v1/gis/export", json={"parse_id": parse_id, "limit": 10})
    types = {f["geometry"]["type"] for f in res.json()["features"]}
    assert "Point" in types
    assert "Polygon" in types


def test_export_clampa_a_maximo_configurado(client, geojson_path, monkeypatch):
    monkeypatch.setattr(parser, "MAX_EXPORT_FEATURES", 1)
    parse_id = upload(client, geojson_path).json()["parse_id"]
    res = client.post(
        "/api/v1/gis/export", json={"parse_id": parse_id, "limit": 999999}
    )
    assert res.status_code == 200
    assert res.json()["returned"] == 1


def test_export_parse_id_inexistente(client):
    res = client.post("/api/v1/gis/export", json={"parse_id": "no-existe"})
    assert res.status_code == 404


def test_export_con_nombre_de_capa_invalido(client, gpkg_path):
    parse_id = upload(client, gpkg_path).json()["parse_id"]
    res = client.post(
        "/api/v1/gis/export", json={"parse_id": parse_id, "layer": "otra"}
    )
    assert res.status_code == 400


def test_delete_y_luego_export_da_404(client, geojson_path):
    parse_id = upload(client, geojson_path).json()["parse_id"]

    res = client.delete(f"/api/v1/gis/files/{parse_id}")
    assert res.status_code == 200
    assert res.json()["deleted"] is True

    res = client.post("/api/v1/gis/export", json={"parse_id": parse_id})
    assert res.status_code == 404

    # borrar dos veces: el segundo es best-effort
    res = client.delete(f"/api/v1/gis/files/{parse_id}")
    assert res.json()["deleted"] is False


def test_upload_rechaza_extensiones_invalidas_directamente():
    import io

    try:
        parser.save_upload("archivo.txt", io.BytesIO(b"x"))
        raise AssertionError("debió fallar")
    except parser.GisError as exc:
        assert exc.status == 415


def test_registro_expira_por_ttl(client, geojson_path, monkeypatch):
    parse_id = upload(client, geojson_path).json()["parse_id"]
    monkeypatch.setitem(
        parser._registry,
        parse_id,
        {**parser._registry[parse_id], "created_at": 0},
    )
    res = client.post("/api/v1/gis/export", json={"parse_id": parse_id})
    assert res.status_code == 404
