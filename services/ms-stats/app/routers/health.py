from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "agent": "DINT-005",
        "service": "Agricultural Statistics Agent",
    }
