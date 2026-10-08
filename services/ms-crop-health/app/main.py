import os
import pathlib

# El sistema local exporta PROJ_LIB hacia PostGIS (db antigua) y rompe PROJ de
# rasterio; se fuerza el PROJ empaquetado del wheel si existe. En Render no hay
# PROJ_LIB de sistema, así que esto simplemente fija el valor por defecto.
try:
    import rasterio  # noqa: F401

    _proj_data = pathlib.Path(rasterio.__file__).parent / "proj_data"
    if (_proj_data / "proj.db").exists():
        os.environ["PROJ_LIB"] = str(_proj_data)
        os.environ["PROJ_DATA"] = str(_proj_data)
except ImportError:
    pass

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging

from app.routers import crop_health, health

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Crop Health Agent",
    description="DINT-007 - NDVI/NDWI real de Sentinel-2 vía Earth Search (AWS)",
    version="1.0.0",
)

@app.middleware("http")
async def add_cache_control_header(request, call_next):
    """Caché HTTP de 30 s para GET exitosos (nivel HTTP de la caché multinivel)."""
    response = await call_next(request)
    if request.method == "GET" and response.status_code == 200:
        response.headers.setdefault("Cache-Control", "public, max-age=30")
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, tags=["health"])
app.include_router(crop_health.router, prefix="/api/v1/crop-health", tags=["crop-health"])


@app.get("/")
async def root():
    return {
        "agent_id": "DINT-007",
        "name": "Crop Health Agent",
        "status": "active",
        "version": "1.0.0",
    }


@app.on_event("startup")
async def startup_log():
    logger.info("[DINT-007] Crop Health Agent starting up...")
