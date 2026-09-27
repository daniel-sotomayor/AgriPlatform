from datetime import datetime, timezone
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field

Suitability = Literal["Excelente", "Buena", "Moderada", "Limitada", "No apta"]


class CriteriaWeights(BaseModel):
    water: float = Field(30, ge=0, le=100)
    soil: float = Field(25, ge=0, le=100)
    climate: float = Field(20, ge=0, le=100)
    slope: float = Field(15, ge=0, le=100)
    market: float = Field(10, ge=0, le=100)

    def normalized(self) -> "CriteriaWeights":
        total = self.water + self.soil + self.climate + self.slope + self.market
        if total <= 0:
            raise ValueError("La suma de pesos debe ser mayor que 0")
        return CriteriaWeights(
            water=self.water / total * 100,
            soil=self.soil / total * 100,
            climate=self.climate / total * 100,
            slope=self.slope / total * 100,
            market=self.market / total * 100,
        )


class ParcelIn(BaseModel):
    id: str
    name: str
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    soil_type: Optional[str] = None
    crop_id: Optional[str] = None
    irrigation_method: Optional[str] = None


class RankRequest(BaseModel):
    weights: CriteriaWeights = CriteriaWeights()
    parcels: List[ParcelIn] = Field(default_factory=list, max_length=50)


class ZoneCriteria(BaseModel):
    water: float
    soil: float
    climate: float
    slope: float
    market: float


class ZoneOut(BaseModel):
    id: str
    name: str
    score: float
    suitability: Suitability
    color: str
    crops: List[str]
    criteria: ZoneCriteria
    recommendation: str


class RankMeta(BaseModel):
    sources: Dict[str, int] = Field(default_factory=dict)
    computed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RankResponse(BaseModel):
    data: List[ZoneOut]
    meta: RankMeta


class AhpRequest(BaseModel):
    matrix: List[List[float]]


class AhpResponse(BaseModel):
    n: int
    vector: List[float] = Field(description="Prioridades normalizadas (suma = 1)")
    weights_pct: Dict[str, float] = Field(
        description="Pesos en % con nombre de criterio (si n = 5)"
    )
    lambda_max: float
    ci: float
    cr: float
    consistent: bool
