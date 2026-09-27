import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import erosion, health

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("[SCIP-002] Soil Erosion & Conservation Agent starting up...")
    yield
    logger.info("[SCIP-002] Service shutting down...")

app = FastAPI(
    title="Soil Erosion & Conservation Agent",
    description=(
        "SCIP-002 - RUSLE soil loss estimation (A = R·K·LS·C·P) using free data: "
        "Open-Meteo archive (R), ms-soil SoilGrids (K), elevation APIs (LS), "
        "USLE crop/practice tables (C, P)"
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
app.include_router(erosion.router, prefix="/api/v1/erosion", tags=["erosion"])


@app.get("/")
async def root():
    return {
        "agent_id": "SCIP-002",
        "name": "Soil Erosion & Conservation Agent",
        "status": "active",
        "version": "1.0.0",
    }
