import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import gis, health

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("[SCIP-006] GIS Layer Parser starting up...")
    yield
    logger.info("[SCIP-006] Service shutting down...")


app = FastAPI(
    title="GIS Layer Parser",
    description=(
        "SCIP-006 - Parseo de capas GIS (.gpkg/.geojson/.zip/.kml) para el "
        "Plan Territorial: lista de capas, preview GeoJSON (EPSG:4326) y "
        "exportación limitada de features para importarlas como parcelas."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, tags=["health"])
app.include_router(gis.router, prefix="/api/v1/gis", tags=["gis"])


@app.get("/")
async def root():
    return {
        "agent_id": "SCIP-006",
        "name": "GIS Layer Parser",
        "status": "active",
        "version": "1.0.0",
    }
