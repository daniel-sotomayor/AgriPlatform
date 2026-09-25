from fastapi import APIRouter

router = APIRouter()

@router.get("/health")
async def health_check():
    return {"status": "healthy", "agent": "DINT-004"}

@router.get("/health/ready")
async def readiness_check():
    return {"status": "ready"}
