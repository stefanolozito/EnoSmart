from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/serbatoi", tags=["serbatoi"])


class CreaSerbatoioRequest(BaseModel):
    codice: str = Field(min_length=1, max_length=64)
    nome: str = Field(min_length=1, max_length=100)
    capacita_litri: float = Field(gt=0)
    materiale: str = Field(min_length=1, max_length=50)
    note: str | None = Field(default=None, max_length=255)


class SerbatoioResponse(BaseModel):
    codice: str
    nome: str
    capacita_litri: float
    materiale: str
    stato: str
    massa_corrente_id: str | None = None
    volume_corrente_litri: float = 0.0
    note: str | None = None
