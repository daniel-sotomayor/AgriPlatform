from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "agent": "SCIP-005",
        "service": "Territorial Planning Agent",
    }
