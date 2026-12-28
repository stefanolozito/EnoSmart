from datetime import datetime
from typing import Any, Literal

import psycopg
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field, model_validator

from app.auth import get_utente_corrente
from app.db import get_db, leggi_eventi_per_tipo
from app.routes_analisi import ricostruisci_analisi

router = APIRouter(prefix="/esiti", tags=["esiti"])

TIPI_EVENTO_ESITO = ("ESITO_REGISTRATO",)
TipoEsito = Literal["BLEND", "CONFEZIONAMENTO", "VENDITA_SFUSO", "DISTRUZIONE"]

LIMITI_CHIMICI_QUALITA: dict[str, dict[str, float]] = {
    "grado_alcolico": {"min": 8.5, "max": 16.0},
    "acidita_totale": {"min": 3.5, "max": 15.0},
    "acidita_volatile": {"max": 1.2},
    "ph": {"min": 2.8, "max": 4.0},
    "so2_totale": {"max": 200.0},
    "so2_libera": {"max": 60.0},
}


class RegistraEsitoRequest(BaseModel):
    tipo: TipoEsito
    massa_id: str | None = Field(default=None, max_length=64)
    masse_origine_ids: list[str] | None = None
    nuovo_codice_lotto: str | None = Field(default=None, max_length=64)
    serbatoio_destinazione: str | None = Field(default=None, max_length=64)
    vitigno: str | None = Field(default=None, max_length=100)
    annata: int | None = Field(default=None, ge=1900, le=2100)
    lotto_confezionamento: str | None = Field(default=None, max_length=64)
    acquirente: str | None = Field(default=None, max_length=120)
    motivo: str | None = Field(default=None, max_length=255)
    note: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def verifica_campi_per_tipo(self):
        if self.tipo == "BLEND":
            origini = [m.strip().upper() for m in (self.masse_origine_ids or []) if m.strip()]
            if len(set(origini)) < 2:
                raise ValueError("Un blend richiede almeno 2 masse di origine distinte")
            if not (self.nuovo_codice_lotto or "").strip():
                raise ValueError("nuovo_codice_lotto obbligatorio per un blend")
            if not (self.serbatoio_destinazione or "").strip():
                raise ValueError("serbatoio_destinazione obbligatorio per un blend")
            if not (self.vitigno or "").strip() or self.annata is None:
                raise ValueError("vitigno e annata obbligatori per un blend")
        else:
            if not (self.massa_id or "").strip():
                raise ValueError("massa_id obbligatorio per questo tipo di esito")
            if self.tipo == "DISTRUZIONE" and not (self.motivo or "").strip():
                raise ValueError("motivo obbligatorio per la distruzione")
        return self


class EsitoResponse(BaseModel):
    id: str
    tipo: str
    masse_coinvolte: list[str]
    nuova_massa_id: str | None = None
    serbatoio_destinazione: str | None = None
    volume_totale_litri: float
    lotto_confezionamento: str | None = None
    acquirente: str | None = None
    motivo: str | None = None
    note: str | None = None
    verifica_chimica: dict[str, Any]
    registrato_il: datetime
    utente_id: int | None = None


def _ultima_analisi_massa(
    analisi_map: dict[str, dict[str, Any]],
    massa_id: str,
) -> dict[str, Any] | None:
    attive = [
        a for a in analisi_map.values()
        if a["massa_id"] == massa_id and not a["superata"]
    ]
    if not attive:
        return None
    return max(attive, key=lambda a: a["rilevata_il"])


def verifica_limiti_chimici(
    analisi_map: dict[str, dict[str, Any]],
    massa_id: str,
) -> dict[str, Any]:
    ultima = _ultima_analisi_massa(analisi_map, massa_id)
    if not ultima:
        return {
            "conforme": False,
            "analisi_id": None,
            "violazioni": [f"Nessuna analisi di laboratorio registrata per {massa_id}"],
        }

    violazioni: list[str] = []
    for parametro, soglie in LIMITI_CHIMICI_QUALITA.items():
        valore = ultima[parametro]
        if "min" in soglie and valore < soglie["min"]:
            violazioni.append(f"{massa_id}: {parametro} ({valore}) sotto minimo ({soglie['min']})")
        if "max" in soglie and valore > soglie["max"]:
            violazioni.append(f"{massa_id}: {parametro} ({valore}) oltre massimo ({soglie['max']})")

    return {
        "conforme": len(violazioni) == 0,
        "analisi_id": ultima["id"],
        "violazioni": violazioni,
    }


def ricostruisci_esiti(cur: psycopg.Cursor) -> list[dict[str, Any]]:
    eventi = leggi_eventi_per_tipo(cur, TIPI_EVENTO_ESITO, entita_tipo="ESITO")
    esiti: list[dict[str, Any]] = []

    for ev in eventi:
        dati = ev["dati"]
        esiti.append(
            {
                "id": ev["entita_id"],
                "tipo": dati["tipo"],
                "masse_coinvolte": dati.get("masse_coinvolte", []),
                "nuova_massa_id": dati.get("nuova_massa_id"),
                "serbatoio_destinazione": dati.get("serbatoio_destinazione"),
                "volume_totale_litri": float(dati.get("volume_totale_litri", 0.0)),
                "lotto_confezionamento": dati.get("lotto_confezionamento"),
                "acquirente": dati.get("acquirente"),
                "motivo": dati.get("motivo"),
                "note": dati.get("note"),
                "verifica_chimica": dati.get("verifica_chimica", {}),
                "registrato_il": ev["avvenuto_il"],
                "utente_id": ev["utente_id"],
            }
        )

    return esiti


@router.get("/limiti")
def get_limiti_chimici(_: dict = Depends(get_utente_corrente)):
    return LIMITI_CHIMICI_QUALITA


@router.get("", response_model=list[EsitoResponse])
def lista_esiti(
    massa_id: str | None = None,
    tipo: TipoEsito | None = None,
    limite: int = Query(default=100, ge=1, le=500),
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        esiti = ricostruisci_esiti(cur)

    if massa_id:
        massa_norm = massa_id.strip().upper()
        esiti = [
            e for e in esiti
            if massa_norm in e["masse_coinvolte"] or e["nuova_massa_id"] == massa_norm
        ]
    if tipo:
        esiti = [e for e in esiti if e["tipo"] == tipo]

    esiti.sort(key=lambda e: e["registrato_il"], reverse=True)
    return esiti[:limite]
