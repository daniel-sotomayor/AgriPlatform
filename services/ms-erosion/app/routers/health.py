from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "agent": "SCIP-002",
        "service": "Soil Erosion & Conservation Agent",
    }
