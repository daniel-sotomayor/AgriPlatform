from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.routers import soil, health
from app.services.cache import CacheService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

cache_service = CacheService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("[DINT-003] Soil Data Agent starting up...")
    await cache_service.connect()
    logger.info("[DINT-003] Service ready")
    yield
    logger.info("[DINT-003] Service shutting down...")
    await cache_service.disconnect()

app = FastAPI(
    title="Soil Data Agent",
    description="DINT-003 - Soil properties, moisture and water balance (SoilGrids + Open-Meteo)",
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
app.include_router(soil.router, prefix="/api/v1", tags=["soil"])

@app.get("/")
async def root():
    return {
        "agent_id": "DINT-003",
        "name": "Soil Data Agent",
        "status": "active",
        "version": "1.0.0",
    }
