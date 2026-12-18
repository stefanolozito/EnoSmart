from datetime import datetime
from typing import Any

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator

from app.auth import get_utente_corrente, richiedi_ruolo
from app.db import get_db, inserisci_evento, leggi_eventi_per_tipo
from app.routes_serbatoi import ricostruisci_serbatoi

router = APIRouter(prefix="/soglie", tags=["soglie"])

TIPI_EVENTO_SOGLIE = ("SOGLIE_CONFIGURATE",)


class ConfiguraSoglieRequest(BaseModel):
    temp_min: float = Field(ge=-10.0, le=60.0)
    temp_max: float = Field(ge=-10.0, le=60.0)
    densita_min: float = Field(ge=0.9000, le=1.3000)
    densita_max: float = Field(ge=0.9000, le=1.3000)
    note: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def verifica_intervalli(self):
        if self.temp_min >= self.temp_max:
            raise ValueError("temp_min deve essere minore di temp_max")
        if self.densita_min >= self.densita_max:
            raise ValueError("densita_min deve essere minore di densita_max")
        return self


class SoglieResponse(BaseModel):
    serbatoio_codice: str
    massa_corrente_id: str | None = None
    temp_min: float
    temp_max: float
    densita_min: float
    densita_max: float
    note: str | None = None
    aggiornato_il: datetime
    utente_id: int | None = None


def ricostruisci_soglie(cur: psycopg.Cursor) -> dict[str, dict[str, Any]]:
    eventi = leggi_eventi_per_tipo(cur, TIPI_EVENTO_SOGLIE, entita_tipo="SERBATOIO")
    soglie: dict[str, dict[str, Any]] = {}

    for ev in eventi:
        codice = ev["entita_id"]
        dati = ev["dati"]
        soglie[codice] = {
            "serbatoio_codice": codice,
            "massa_corrente_id": dati.get("massa_corrente_id"),
            "temp_min": float(dati["temp_min"]),
            "temp_max": float(dati["temp_max"]),
            "densita_min": float(dati["densita_min"]),
            "densita_max": float(dati["densita_max"]),
            "note": dati.get("note"),
            "aggiornato_il": ev["avvenuto_il"],
            "utente_id": ev["utente_id"],
        }

    return soglie




