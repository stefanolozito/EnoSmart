from typing import Any

import psycopg
from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.db import leggi_eventi_per_tipo

router = APIRouter(prefix="/serbatoi", tags=["serbatoi"])

TIPI_EVENTO_SERBATOIO = (
    "SERBATOIO_AGGIUNTO",
    "SERBATOIO_RIMOSSO",
    "SERBATOIO_OCCUPATO",
    "SERBATOIO_LIBERATO",
)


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


def ricostruisci_serbatoi(cur: psycopg.Cursor) -> dict[str, dict[str, Any]]:
    eventi = leggi_eventi_per_tipo(cur, TIPI_EVENTO_SERBATOIO, entita_tipo="SERBATOIO")
    serbatoi: dict[str, dict[str, Any]] = {}

    for ev in eventi:
        codice = ev["entita_id"]
        dati = ev["dati"]
        tipo = ev["tipo_evento"]

        if tipo == "SERBATOIO_AGGIUNTO":
            serbatoi[codice] = {
                "codice": codice,
                "nome": dati["nome"],
                "capacita_litri": float(dati["capacita_litri"]),
                "materiale": dati["materiale"],
                "stato": "LIBERO",
                "massa_corrente_id": None,
                "volume_corrente_litri": 0.0,
                "note": dati.get("note"),
            }
        elif tipo == "SERBATOIO_RIMOSSO" and codice in serbatoi:
            serbatoi[codice]["stato"] = "RIMOSSO"
        elif tipo == "SERBATOIO_OCCUPATO" and codice in serbatoi:
            serbatoi[codice]["stato"] = "OCCUPATO"
            serbatoi[codice]["massa_corrente_id"] = dati.get("massa_id")
            serbatoi[codice]["volume_corrente_litri"] = float(dati.get("volume_litri", 0.0))
        elif tipo == "SERBATOIO_LIBERATO" and codice in serbatoi:
            serbatoi[codice]["stato"] = "LIBERO"
            serbatoi[codice]["massa_corrente_id"] = None
            serbatoi[codice]["volume_corrente_litri"] = 0.0

    return serbatoi
