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

    @model_validator(mode="after")
    def verifica_campi_per_tipo(self):
        if self.tipo == "TRAVASO" and not (self.serbatoio_destinazione or "").strip():
            raise ValueError("serbatoio_destinazione obbligatorio per un travaso")
        if self.tipo == "AGGIUNTA_PRODOTTO":
            if not (self.prodotto or "").strip():
                raise ValueError("prodotto obbligatorio per un'aggiunta enologica")
            if self.quantita is None or not (self.unita_misura or "").strip():
                raise ValueError("quantita e unita_misura obbligatorie per un'aggiunta")
        if self.tipo == "GENERICA" and not (self.descrizione or "").strip():
            raise ValueError("descrizione obbligatoria per una lavorazione generica")
        return self


class LavorazioneResponse(BaseModel):
    id: str
    massa_id: str
    tipo: str
    serbatoio_origine: str | None = None
    serbatoio_destinazione: str | None = None
    volume_litri: float | None = None
    prodotto: str | None = None
    quantita: float | None = None
    unita_misura: str | None = None
    descrizione: str | None = None
    note: str | None = None
    eseguita_il: datetime
    utente_id: int | None = None


def ricostruisci_lavorazioni(cur: psycopg.Cursor) -> list[dict[str, Any]]:
    eventi = leggi_eventi_per_tipo(cur, TIPI_EVENTO_LAVORAZIONE, entita_tipo="MASSA")
    lavorazioni: list[dict[str, Any]] = []

    for ev in eventi:
        dati = ev["dati"]
        lavorazioni.append(
            {
                "id": dati.get("lavorazione_id") or f"LAV-{ev['id']}",
                "massa_id": ev["entita_id"],
                "tipo": dati["tipo"],
                "serbatoio_origine": dati.get("serbatoio_origine"),
                "serbatoio_destinazione": dati.get("serbatoio_destinazione"),
                "volume_litri": (
                    float(dati["volume_litri"]) if dati.get("volume_litri") is not None else None
                ),
                "prodotto": dati.get("prodotto"),
                "quantita": (
                    float(dati["quantita"]) if dati.get("quantita") is not None else None
                ),
                "unita_misura": dati.get("unita_misura"),
                "descrizione": dati.get("descrizione"),
                "note": dati.get("note"),
                "eseguita_il": ev["avvenuto_il"],
                "utente_id": ev["utente_id"],
            }
        )

    return lavorazioni

