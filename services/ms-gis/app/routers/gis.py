from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.services import parser

router = APIRouter()


def _error(detail: str, status: int) -> HTTPException:
    return HTTPException(status_code=status, detail=detail)


@router.post("/parse")
def parse_upload(file: UploadFile = File(...)):
    """Parsea un archivo GIS subido: lista de capas + preview (EPSG:4326)."""
    try:
        path = parser.save_upload(file.filename or "", file.file)
    except parser.GisError as exc:
        raise _error(exc.detail, exc.status) from exc
    try:
        return parser.parse_file(path)
    except parser.GisError as exc:
        parser.delete_stored(path)
        raise _error(exc.detail, exc.status) from exc
    except Exception as exc:  # archivo corrupto / driver indisponible
        parser.delete_stored(path)
        raise _error(f"No se pudo procesar el archivo: {exc}", 400) from exc


class ExportRequest(BaseModel):
    parse_id: str = Field(min_length=1, max_length=64)
    layer: str | None = None
    limit: int = Field(default=5000, ge=1, le=1_000_000)
    # G7c: paginación para importar en lotes sin cargar todo en memoria
    offset: int = Field(default=0, ge=0, le=100_000_000)


@router.post("/export")
def export_features(body: ExportRequest):
    """Exporta hasta `limit` features (desde `offset`) como GeoJSON."""
    try:
        return parser.export_features(
            body.parse_id, body.layer, body.limit, offset=body.offset
        )
    except parser.GisError as exc:
        raise _error(exc.detail, exc.status) from exc


@router.delete("/files/{parse_id}")
def delete_file(parse_id: str):
    """Borra el archivo temporal asociado a un parse_id (best-effort)."""
    deleted = parser.delete_file(parse_id)
    return {"deleted": deleted}
