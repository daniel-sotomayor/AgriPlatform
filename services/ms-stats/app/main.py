import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import health, stats

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("[DINT-005] Agricultural Statistics Agent starting up...")
    yield
    logger.info("[DINT-005] Service shutting down...")

app = FastAPI(
    title="Agricultural Statistics Agent",
    description=(
        "DINT-005 - Agricultural statistics from the World Bank API "
        "(cereal yield/production, land, fertilizer, value added) with "
        "linear trend and anomaly detection"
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
app.include_router(stats.router, prefix="/api/v1/stats", tags=["stats"])


@app.get("/")
async def root():
    return {
        "agent_id": "DINT-005",
        "name": "Agricultural Statistics Agent",
        "status": "active",
        "version": "1.0.0",
    }
