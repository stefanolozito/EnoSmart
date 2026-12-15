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


def ricostruisci_masse(cur: psycopg.Cursor) -> dict[str, dict[str, Any]]:
    eventi = leggi_eventi_per_tipo(cur, TIPI_EVENTO_MASSA, entita_tipo="MASSA")
    masse: dict[str, dict[str, Any]] = {}

    for ev in eventi:
        codice = ev["entita_id"]
        dati = ev["dati"]
        tipo = ev["tipo_evento"]

        if tipo == "MASSA_REGISTRATA":
            # imposta uno stato iniziale se la massa non è stata trasferita o chiusa
            stato_iniziale = (
                "IN_FERMENTAZIONE" if dati["tipo"] == "MOSTO" else "IN_STOCCAGGIO"
            )
            masse[codice] = {
                "codice": codice,
                "tipo": dati["tipo"],
                "varieta": dati["varieta"],
                "annata": int(dati["annata"]),
                "volume_litri": float(dati["volume_litri"]),
                "serbatoio_codice": dati.get("serbatoio_codice"),
                "stato": stato_iniziale,
                "note": dati.get("note"),
            }
            # specifica il codice serbatoio di destinazione se la massa è stata trasferita
        elif tipo == "MASSA_TRASFERITA" and codice in masse:
            masse[codice]["serbatoio_codice"] = dati.get("serbatoio_destinazione")
            if "volume_litri" in dati:
                masse[codice]["volume_litri"] = float(dati["volume_litri"])
            if "stato" in dati:
                masse[codice]["stato"] = dati["stato"]
        elif tipo == "MASSA_CHIUSA" and codice in masse:
            masse[codice]["stato"] = "CHIUSA"
            masse[codice]["serbatoio_codice"] = None

    return masse


