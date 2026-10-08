from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.routers import irrigation, health
from app.services.fao56 import FAO56Service
from app.services.irrigation_engine import IrrigationEngine
from app.services.cache import CacheService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

fao56_service = FAO56Service()
irrigation_engine = IrrigationEngine()
cache_service = CacheService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("[SCIP-001] Evapotranspiration & Irrigation Engine starting up...")
    await cache_service.connect()
    logger.info("[SCIP-001] Service ready")
    yield
    logger.info("[SCIP-001] Service shutting down...")
    await cache_service.disconnect()

app = FastAPI(
    title="Evapotranspiration & Irrigation Engine Agent",
    description="SCIP-001 - FAO-56 Penman-Monteith ET0, crop ETc, irrigation scheduling",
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
app.include_router(irrigation.router, prefix="/api/v1", tags=["irrigation"])

@app.get("/")
async def root():
    return {
        "agent_id": "SCIP-001",
        "name": "Evapotranspiration & Irrigation Engine",
        "status": "active",
        "version": "1.0.0",
    }
