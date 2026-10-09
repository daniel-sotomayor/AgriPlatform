from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "agent": "SCIP-006",
        "service": "GIS Layer Parser",
    }
