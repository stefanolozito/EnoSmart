from datetime import datetime
from typing import Any

import psycopg
from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.db import leggi_eventi_per_tipo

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


def ricostruisci_analisi(cur: psycopg.Cursor) -> dict[str, dict[str, Any]]:
    eventi = leggi_eventi_per_tipo(cur, TIPI_EVENTO_ANALISI, entita_tipo="ANALISI")
    analisi: dict[str, dict[str, Any]] = {}

    for ev in eventi:
        analisi_id = ev["entita_id"]
        dati = ev["dati"]
        prec_id = dati.get("aggiornamento_di_id")
        if ev["tipo_evento"] == "ANALISI_AGGIORNATA" and prec_id in analisi:
            analisi[prec_id]["superata"] = True

        analisi[analisi_id] = {
            "id": analisi_id,
            "campionamento_id": dati["campionamento_id"],
            "massa_id": dati["massa_id"],
            "versione": int(dati.get("versione", 1)),
            "superata": False,
            "aggiornamento_di_id": prec_id,
            "grado_alcolico": float(dati["grado_alcolico"]),
            "acidita_totale": float(dati["acidita_totale"]),
            "acidita_volatile": float(dati["acidita_volatile"]),
            "ph": float(dati["ph"]),
            "so2_totale": float(dati["so2_totale"]),
            "so2_libera": float(dati["so2_libera"]),
            "zuccheri_residui": float(dati["zuccheri_residui"]),
            "note": dati.get("note"),
            "rilevata_il": ev["avvenuto_il"],
            "utente_id": ev["utente_id"],
        }

    return analisi


def ricostruisci_campionamenti(
    cur: psycopg.Cursor,
    analisi: dict[str, dict[str, Any]] | None = None,
) -> dict[str, dict[str, Any]]:
    eventi = leggi_eventi_per_tipo(cur, TIPI_EVENTO_CAMPIONAMENTO, entita_tipo="CAMPIONAMENTO")
    analisi_map = analisi if analisi is not None else ricostruisci_analisi(cur)
    camp_analizzati = {a["campionamento_id"] for a in analisi_map.values()}
    campionamenti: dict[str, dict[str, Any]] = {}

    for ev in eventi:
        camp_id = ev["entita_id"]
        dati = ev["dati"]
        campionamenti[camp_id] = {
            "id": camp_id,
            "massa_id": dati["massa_id"],
            "serbatoio_codice": dati.get("serbatoio_codice"),
            "stato": "ANALIZZATO" if camp_id in camp_analizzati else "RICHIESTO",
            "note": dati.get("note"),
            "richiesto_il": ev["avvenuto_il"],
            "utente_id": ev["utente_id"],
        }

    return campionamenti
