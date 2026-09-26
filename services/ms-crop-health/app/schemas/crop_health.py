from typing import List, Optional
from pydantic import BaseModel


class NdvPoint(BaseModel):
    date: str
    ndvi: float
    ndwi: float


class HistoryMeta(BaseModel):
    source: str = "sentinel-2"
    scene_count: int = 0
    scene_date: Optional[str] = None
    cloud_cover: Optional[float] = None
    reason: Optional[str] = None
    cached: bool = False
    computed_at: Optional[str] = None


class HistoryResponse(BaseModel):
    data: List[NdvPoint]
    meta: HistoryMeta
