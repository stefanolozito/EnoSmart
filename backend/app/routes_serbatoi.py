from typing import Any

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.auth import get_utente_corrente, richiedi_ruolo
from app.db import get_db, inserisci_evento, leggi_eventi_per_tipo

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

    @field_validator("codice", "nome", "materiale")
    @classmethod
    def campo_non_vuoto(cls, valore: str) -> str:
        if not valore.strip():
            raise ValueError("Il campo non puo essere composto da soli spazi")
        return valore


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


@router.post("", response_model=SerbatoioResponse, status_code=201)
def aggiungi_serbatoio(
    dati: CreaSerbatoioRequest,
    manager: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    codice = dati.codice.strip().upper()
    payload = {
        "nome": dati.nome.strip(),
        "capacita_litri": dati.capacita_litri,
        "materiale": dati.materiale.strip(),
        "note": dati.note.strip() if dati.note else None,
    }

    with conn.transaction():
        with conn.cursor() as cur:
            serbatoi = ricostruisci_serbatoi(cur)
            if codice in serbatoi and serbatoi[codice]["stato"] != "RIMOSSO":
                raise HTTPException(status_code=409, detail="Codice serbatoio gia esistente")
            inserisci_evento(
                cur,
                tipo_evento="SERBATOIO_AGGIUNTO",
                entita_tipo="SERBATOIO",
                entita_id=codice,
                dati=payload,
                utente_id=manager["id"],
            )

    return {"codice": codice, "stato": "LIBERO", **payload}


@router.get("", response_model=list[SerbatoioResponse])
def lista_serbatoi(
    includi_rimossi: bool = False,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        serbatoi = ricostruisci_serbatoi(cur)

    elenco = list(serbatoi.values())
    if not includi_rimossi:
        elenco = [s for s in elenco if s["stato"] != "RIMOSSO"]
    return sorted(elenco, key=lambda s: s["codice"])


@router.get("/{codice}", response_model=SerbatoioResponse)
def dettaglio_serbatoio(
    codice: str,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        serbatoi = ricostruisci_serbatoi(cur)

    serbatoio = serbatoi.get(codice.strip().upper())
    if not serbatoio:
        raise HTTPException(status_code=404, detail="Serbatoio non trovato")
    return serbatoio


@router.delete("/{codice}", response_model=SerbatoioResponse)
def rimuovi_serbatoio(
    codice: str,
    motivo: str | None = None,
    manager: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    codice_norm = codice.strip().upper()

    with conn.transaction():
        with conn.cursor() as cur:
            serbatoi = ricostruisci_serbatoi(cur)
            serbatoio = serbatoi.get(codice_norm)
            if not serbatoio or serbatoio["stato"] == "RIMOSSO":
                raise HTTPException(status_code=404, detail="Serbatoio non trovato")
            if serbatoio["stato"] == "OCCUPATO":
                raise HTTPException(
                    status_code=409,
                    detail="Impossibile rimuovere un serbatoio occupato",
                )
            inserisci_evento(
                cur,
                tipo_evento="SERBATOIO_RIMOSSO",
                entita_tipo="SERBATOIO",
                entita_id=codice_norm,
                dati={"motivo": motivo.strip() if motivo else None},
                utente_id=manager["id"],
            )

    return {**serbatoio, "stato": "RIMOSSO"}
