from datetime import datetime
from typing import Any

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.auth import get_utente_corrente
from app.db import get_db
from app.routes_analisi import ricostruisci_analisi, ricostruisci_campionamenti
from app.routes_esiti import ricostruisci_esiti
from app.routes_lavorazioni import ricostruisci_lavorazioni
from app.routes_masse import MassaResponse, ricostruisci_masse

router = APIRouter(prefix="/tracciabilita", tags=["tracciabilita"])


class VoceTimeline(BaseModel):
    evento_id: int
    avvenuto_il: datetime
    categoria: str
    tipo_evento: str
    entita_tipo: str
    entita_id: str
    titolo: str
    dettagli: dict[str, Any]
    utente_id: int | None = None
    operatore: str | None = None


class RiepilogoTelemetria(BaseModel):
    totale_letture: int = 0
    allarmi_fuori_soglia: int = 0
    temp_min: float | None = None
    temp_max: float | None = None
    temp_media: float | None = None
    densita_min: float | None = None
    densita_max: float | None = None
    prima_lettura: datetime | None = None
    ultima_lettura: datetime | None = None


class TracciabilitaResponse(BaseModel):
    massa: MassaResponse
    masse_origine: list[str] = []
    timeline: list[VoceTimeline] = []
    campionamenti: list[dict[str, Any]] = []
    analisi: list[dict[str, Any]] = []
    lavorazioni: list[dict[str, Any]] = []
    esiti: list[dict[str, Any]] = []
    riepilogo_telemetria: RiepilogoTelemetria
    telemetria: list[dict[str, Any]] = []