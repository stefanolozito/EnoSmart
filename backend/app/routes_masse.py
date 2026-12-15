from typing import Any, Literal

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.auth import get_utente_corrente, richiedi_ruolo
from app.db import get_db, inserisci_eventi_atomici, leggi_eventi_per_tipo
from app.routes_serbatoi import ricostruisci_serbatoi

router = APIRouter(prefix="/masse", tags=["masse"])

TIPI_EVENTO_MASSA = (
    "MASSA_REGISTRATA",
    "MASSA_TRASFERITA",
    "MASSA_CHIUSA",
)

class CreaMassaRequest(BaseModel):
    codice: str = Field(min_length=1, max_length=64)
    tipo: Literal["MOSTO", "VINO"]
    varieta: str = Field(min_length=1, max_length=100)
    annata: int = Field(ge=1900, le=2100)
    volume_litri: float = Field(gt=0)
    serbatoio_codice: str = Field(min_length=1, max_length=64)
    note: str | None = Field(default=None, max_length=255)


class MassaResponse(BaseModel):
    codice: str
    tipo: str
    varieta: str
    annata: int
    volume_litri: float
    serbatoio_codice: str | None = None
    stato: str
    note: str | None = None



