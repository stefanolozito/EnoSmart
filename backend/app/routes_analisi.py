from datetime import datetime
from typing import Any
from uuid import uuid4

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator

from app.auth import get_utente_corrente, richiedi_ruolo
from app.db import get_db, inserisci_evento, leggi_eventi_per_tipo
from app.routes_masse import ricostruisci_masse

router = APIRouter(prefix="/analisi", tags=["analisi"])

TIPI_EVENTO_CAMPIONAMENTO = ("CAMPIONAMENTO_RICHIESTO",)
TIPI_EVENTO_ANALISI = ("ANALISI_INSERITA", "ANALISI_AGGIORNATA")


class ChiediCampionamentoRequest(BaseModel):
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

    @model_validator(mode="after")
    def verifica_coerenza_chimica(self):
        if self.so2_libera > self.so2_totale:
            raise ValueError("so2_libera non puo superare so2_totale")
        return self


class InserisciAnalisiRequest(ParametriAnalisi):
    campionamento_id: str = Field(min_length=1, max_length=64)


class AnalisiResponse(BaseModel):
    id: str
    campionamento_id: str
    massa_id: str
    versione: int
    superata: bool = False
    aggiornamento_di_id: str | None = None
    grado_alcolico: float
    acidita_totale: float
    acidita_volatile: float
    ph: float
    so2_totale: float
    so2_libera: float
    zuccheri_residui: float
    note: str | None = None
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


@router.post("/campionamenti", response_model=CampionamentoResponse, status_code=201)
def richiedi_campionamento(
    dati: ChiediCampionamentoRequest,
    enologo: dict = Depends(richiedi_ruolo("ENOLOGO")),
    conn: psycopg.Connection = Depends(get_db),
):
    massa_id = dati.massa_id.strip().upper()
    camp_id = f"CAMP-{uuid4().hex[:8].upper()}"

    with conn.transaction():
        with conn.cursor() as cur:
            massa = ricostruisci_masse(cur).get(massa_id)
            if not massa:
                raise HTTPException(status_code=404, detail="Massa non trovata")
            if massa["stato"] == "CHIUSA":
                raise HTTPException(
                    status_code=409,
                    detail="Impossibile campionare una massa chiusa",
                )

            payload = {
                "massa_id": massa_id,
                "serbatoio_codice": massa["serbatoio_codice"],
                "note": dati.note.strip() if dati.note else None,
            }
            evento = inserisci_evento(
                cur,
                tipo_evento="CAMPIONAMENTO_RICHIESTO",
                entita_tipo="CAMPIONAMENTO",
                entita_id=camp_id,
                dati=payload,
                utente_id=enologo["id"],
            )

    return {
        "id": camp_id,
        "stato": "RICHIESTO",
        "richiesto_il": evento["avvenuto_il"],
        "utente_id": enologo["id"],
        **payload,
    }


@router.get("/campionamenti", response_model=list[CampionamentoResponse])
def lista_campionamenti(
    massa_id: str | None = None,
    stato: str | None = None,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        campionamenti = list(ricostruisci_campionamenti(cur).values())

    if massa_id:
        massa_norm = massa_id.strip().upper()
        campionamenti = [c for c in campionamenti if c["massa_id"] == massa_norm]
    if stato:
        stato_norm = stato.strip().upper()
        campionamenti = [c for c in campionamenti if c["stato"] == stato_norm]

    return sorted(campionamenti, key=lambda c: c["richiesto_il"], reverse=True)


def _payload_parametri(dati: ParametriAnalisi) -> dict[str, Any]:
    return {
        "grado_alcolico": dati.grado_alcolico,
        "acidita_totale": dati.acidita_totale,
        "acidita_volatile": dati.acidita_volatile,
        "ph": dati.ph,
        "so2_totale": dati.so2_totale,
        "so2_libera": dati.so2_libera,
        "zuccheri_residui": dati.zuccheri_residui,
        "note": dati.note.strip() if dati.note else None,
    }


@router.post("", response_model=AnalisiResponse, status_code=201)
def inserisci_analisi(
    dati: InserisciAnalisiRequest,
    enologo: dict = Depends(richiedi_ruolo("ENOLOGO")),
    conn: psycopg.Connection = Depends(get_db),
):
    camp_id = dati.campionamento_id.strip().upper()
    analisi_id = f"ANL-{uuid4().hex[:8].upper()}"

    with conn.transaction():
        with conn.cursor() as cur:
            campionamento = ricostruisci_campionamenti(cur).get(camp_id)
            if not campionamento:
                raise HTTPException(status_code=404, detail="Campionamento non trovato")
            if campionamento["stato"] == "ANALIZZATO":
                raise HTTPException(status_code=409, detail="Analisi gia inserita per questo campionamento")
            massa = ricostruisci_masse(cur).get(campionamento["massa_id"])
            if massa and massa["stato"] == "CHIUSA":
                raise HTTPException(status_code=409, detail="Impossibile inserire analisi per una massa chiusa")

            payload = {
                "campionamento_id": camp_id,
                "massa_id": campionamento["massa_id"],
                "versione": 1,
                "aggiornamento_di_id": None,
                **_payload_parametri(dati),
            }
            evento = inserisci_evento(
                cur,
                tipo_evento="ANALISI_INSERITA",
                entita_tipo="ANALISI",
                entita_id=analisi_id,
                dati=payload,
                utente_id=enologo["id"],
            )

    return {
        "id": analisi_id,
        "superata": False,
        "rilevata_il": evento["avvenuto_il"],
        "utente_id": enologo["id"],
        **payload,
    }


@router.post("/{analisi_id}/aggiorna", response_model=AnalisiResponse, status_code=201)
def aggiorna_analisi(
    analisi_id: str,
    dati: ParametriAnalisi,
    enologo: dict = Depends(richiedi_ruolo("ENOLOGO")),
    conn: psycopg.Connection = Depends(get_db),
):
    prec_id = analisi_id.strip().upper()
    nuova_id = f"ANL-{uuid4().hex[:8].upper()}"

    with conn.transaction():
        with conn.cursor() as cur:
            precedente = ricostruisci_analisi(cur).get(prec_id)
            if not precedente:
                raise HTTPException(status_code=404, detail="Analisi non trovata")
            if precedente["superata"]:
                raise HTTPException(status_code=409, detail="Esiste gia un aggiornamento piu recente")
            massa = ricostruisci_masse(cur).get(precedente["massa_id"])
            if massa and massa["stato"] == "CHIUSA":
                raise HTTPException(status_code=409, detail="Impossibile aggiornare analisi per una massa chiusa")

            payload = {
                "campionamento_id": precedente["campionamento_id"],
                "massa_id": precedente["massa_id"],
                "versione": precedente["versione"] + 1,
                "aggiornamento_di_id": prec_id,
                **_payload_parametri(dati),
            }
            evento = inserisci_evento(
                cur,
                tipo_evento="ANALISI_AGGIORNATA",
                entita_tipo="ANALISI",
                entita_id=nuova_id,
                dati=payload,
                utente_id=enologo["id"],
            )

    return {
        "id": nuova_id,
        "superata": False,
        "rilevata_il": evento["avvenuto_il"],
        "utente_id": enologo["id"],
        **payload,
    }


@router.get("", response_model=list[AnalisiResponse])
def lista_analisi(
    massa_id: str | None = None,
    includi_superate: bool = False,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        analisi = list(ricostruisci_analisi(cur).values())

    if massa_id:
        massa_norm = massa_id.strip().upper()
        analisi = [a for a in analisi if a["massa_id"] == massa_norm]
    if not includi_superate:
        analisi = [a for a in analisi if not a["superata"]]

    return sorted(analisi, key=lambda a: a["rilevata_il"], reverse=True)


@router.get("/{analisi_id}/storico", response_model=list[AnalisiResponse])
def storico_analisi(
    analisi_id: str,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        tutte = ricostruisci_analisi(cur)

    corrente = tutte.get(analisi_id.strip().upper())
    if not corrente:
        raise HTTPException(status_code=404, detail="Analisi non trovata")

    versioni = [
        a for a in tutte.values()
        if a["campionamento_id"] == corrente["campionamento_id"]
    ]
    return sorted(versioni, key=lambda a: a["versione"])
