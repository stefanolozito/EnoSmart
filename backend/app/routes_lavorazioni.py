from datetime import datetime
from typing import Any, Literal
from uuid import uuid4

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, model_validator

from app.auth import get_utente_corrente, richiedi_ruolo
from app.db import (
    get_db,
    inserisci_eventi_atomici,
    inserisci_evento,
    leggi_eventi_per_tipo,
)
from app.routes_masse import ricostruisci_masse
from app.routes_serbatoi import ricostruisci_serbatoi

router = APIRouter(prefix="/lavorazioni", tags=["lavorazioni"])

TIPI_EVENTO_LAVORAZIONE = ("LAVORAZIONE_REGISTRATA",)
TipoLavorazione = Literal["TRAVASO", "FILTRAGGIO", "AGGIUNTA_PRODOTTO", "GENERICA"]


class RegistraLavorazioneRequest(BaseModel):
    massa_id: str = Field(min_length=1, max_length=64)
    tipo: TipoLavorazione
    serbatoio_destinazione: str | None = Field(default=None, max_length=64)
    volume_litri: float | None = Field(default=None, gt=0)
    nuovo_stato_massa: Literal["IN_FERMENTAZIONE", "IN_STOCCAGGIO"] | None = None
    prodotto: str | None = Field(default=None, max_length=100)
    quantita: float | None = Field(default=None, gt=0)
    unita_misura: str | None = Field(default=None, max_length=20)
    descrizione: str | None = Field(default=None, max_length=255)
    note: str | None = Field(default=None, max_length=255)

