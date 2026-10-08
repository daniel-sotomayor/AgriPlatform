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
app.include_router(erosion.router, prefix="/api/v1/erosion", tags=["erosion"])


@app.get("/")
async def root():
    return {
        "agent_id": "SCIP-002",
        "name": "Soil Erosion & Conservation Agent",
        "status": "active",
        "version": "1.0.0",
    }
