from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.routers import climate, health
from app.services.nasa_power import NASAPowerService
from app.services.open_meteo import OpenMeteoService
from app.services.cache import CacheService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

nasa_power_service = NASAPowerService()
open_meteo_service = OpenMeteoService()
cache_service = CacheService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("[DINT-001] Climate Service starting up...")
    await cache_service.connect()
    logger.info("[DINT-001] Climate Service ready")
    yield
    logger.info("[DINT-001] Climate Service shutting down...")
    await cache_service.disconnect()

app = FastAPI(
    title="Climate & Weather Integration Agent",
    description="DINT-001 - Integrates data from NASA POWER, Open-Meteo, and regional sources",
    version="1.0.0",
    lifespan=lifespan,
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
app.include_router(climate.router, prefix="/api/v1/weather", tags=["climate"])

@app.get("/")
async def root():
    return {
        "agent_id": "DINT-001",
        "name": "Climate & Weather Integration Agent",
        "status": "active",
        "version": "1.0.0",
    }
