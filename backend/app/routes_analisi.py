from datetime import datetime

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/analisi", tags=["analisi"])

TIPI_EVENTO_CAMPIONAMENTO = ("CAMPIONAMENTO_RICHIESTO",)
TIPI_EVENTO_ANALISI = ("ANALISI_INSERITA", "ANALISI_AGGIORNATA")


class RichiestaCampionamentoRequest(BaseModel):
    massa_id: str = Field(min_length=1, max_length=64)
    note: str | None = Field(default=None, max_length=255)


class CampionamentoResponse(BaseModel):
    id: str
    massa_id: str
    serbatoio_codice: str | None = None
    stato: str
    note: str | None = None
    richiesto_il: datetime
    utente_id: int | None = None


class ParametriAnalisi(BaseModel):
    grado_alcolico: float = Field(ge=0.0, le=25.0)
    acidita_totale: float = Field(ge=0.0, le=30.0)
    acidita_volatile: float = Field(ge=0.0, le=5.0)
    ph: float = Field(ge=2.0, le=5.0)
    so2_totale: float = Field(ge=0.0, le=500.0)
    so2_libera: float = Field(ge=0.0, le=200.0)
    zuccheri_residui: float = Field(ge=0.0, le=400.0)
    note: str | None = Field(default=None, max_length=255)


class InserisciAnalisiRequest(ParametriAnalisi):
    campionamento_id: str = Field(min_length=1, max_length=64)


class AnalisiResponse(ParametriAnalisi):
    id: str
    campionamento_id: str
    massa_id: str
    versione: int
    superata: bool = False
    aggiornamento_di_id: str | None = None
    rilevata_il: datetime
    utente_id: int | None = None
