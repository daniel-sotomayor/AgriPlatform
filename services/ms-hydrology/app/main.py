from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.routers import river_flow, health, products
from app.services.usgs_client import USGSClient
from app.services.hydrology_engine import HydrologyEngine
from app.services.cache import CacheService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

usgs_client = USGSClient()
hydrology_engine = HydrologyEngine()
cache_service = CacheService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("[DINT-004] Hydrological & Water Resources Agent starting up...")
    await cache_service.connect()
    await usgs_client.connect()
    logger.info("[DINT-004] Service ready")
    yield
    logger.info("[DINT-004] Service shutting down...")
    await usgs_client.disconnect()
    await cache_service.disconnect()

app = FastAPI(
    title="Hydrological & Water Resources Agent",
    description="DINT-004 - River flow data, multitemporal analysis, projections",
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
app.include_router(river_flow.router, prefix="/api/v1", tags=["river-flow"])
app.include_router(products.router, prefix="/api/v1/hydrology", tags=["products"])

@app.get("/")
async def root():
    return {
        "agent_id": "DINT-004",
        "name": "Hydrological & Water Resources Agent",
        "status": "active",
        "version": "1.0.0",
    }
