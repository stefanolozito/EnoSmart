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
    nuova_massa_id: str | None = None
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
                "nuova_massa_id": dati.get("nuova_massa_id"),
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


def _genera_codice_sottolotto(
    massa_id: str,
    masse_map: dict[str, dict[str, Any]],
) -> str:
    indice = 1
    while True:
        suffisso = f"-T{indice}"
        base = massa_id[: 64 - len(suffisso)]
        candidato = f"{base}{suffisso}"
        if candidato not in masse_map:
            return candidato
        indice += 1


def _prepara_eventi_trasferimento(
    cur: psycopg.Cursor,
    masse_map: dict[str, dict[str, Any]],
    massa: dict[str, Any],
    payload: dict[str, Any],
    dati: RegistraLavorazioneRequest,
    utente_id: int,
) -> list[dict[str, Any]]:
    orig = massa["serbatoio_codice"]
    dest = (dati.serbatoio_destinazione or "").strip().upper()
    if dest == orig:
        raise HTTPException(status_code=400, detail="Destinazione uguale al serbatoio di origine")
    if dati.nuovo_stato_massa and massa["stato"] == "IN_STOCCAGGIO":
        raise HTTPException(status_code=400, detail="La massa e gia in stoccaggio")

    serbatoio_dest = ricostruisci_serbatoi(cur).get(dest)
    if not serbatoio_dest or serbatoio_dest["stato"] == "RIMOSSO":
        raise HTTPException(status_code=404, detail="Serbatoio di destinazione non trovato")
    if serbatoio_dest["stato"] != "LIBERO":
        raise HTTPException(status_code=409, detail="Serbatoio di destinazione gia occupato")

    volume = dati.volume_litri if dati.volume_litri is not None else massa["volume_litri"]
    if volume > massa["volume_litri"]:
        raise HTTPException(status_code=400, detail="Volume superiore al volume disponibile nella massa")
    if volume > serbatoio_dest["capacita_litri"]:
        raise HTTPException(status_code=400, detail="Volume superiore alla capacita di destinazione")

    payload["serbatoio_destinazione"] = dest
    payload["volume_litri"] = volume
    residuo = round(massa["volume_litri"] - volume, 4)

    if residuo > 0:
        nuovo_codice = _genera_codice_sottolotto(massa["id"], masse_map)
        stato_nuova = dati.nuovo_stato_massa or massa["stato"]
        payload["nuova_massa_id"] = nuovo_codice
        payload["volume_residuo_litri"] = residuo
        eventi = [
            {"tipo_evento": "LAVORAZIONE_REGISTRATA", "entita_tipo": "MASSA", "entita_id": massa["id"], "dati": payload, "utente_id": utente_id},
            {"tipo_evento": "MASSA_VOLUME_AGGIORNATO", "entita_tipo": "MASSA", "entita_id": massa["id"], "dati": {"volume_litri": residuo, "motivo": dati.tipo, "nuova_massa_id": nuovo_codice}, "utente_id": utente_id},
            {"tipo_evento": "MASSA_REGISTRATA", "entita_tipo": "MASSA", "entita_id": nuovo_codice, "dati": {"tipo": massa["tipo"], "colore": massa.get("colore", "ROSSO"), "vitigno": massa["vitigno"], "annata": massa["annata"], "volume_litri": volume, "serbatoio_codice": dest, "stato": stato_nuova, "masse_origine": [massa["id"]], "note": dati.note.strip() if dati.note else None}, "utente_id": utente_id},
            {"tipo_evento": "SERBATOIO_OCCUPATO", "entita_tipo": "SERBATOIO", "entita_id": dest, "dati": {"massa_id": nuovo_codice, "volume_litri": volume}, "utente_id": utente_id},
        ]
        if orig:
            eventi.insert(2, {"tipo_evento": "SERBATOIO_OCCUPATO", "entita_tipo": "SERBATOIO", "entita_id": orig, "dati": {"massa_id": massa["id"], "volume_litri": residuo}, "utente_id": utente_id})
        return eventi

    dati_trasf: dict[str, Any] = {"serbatoio_destinazione": dest, "volume_litri": volume}
    if dati.nuovo_stato_massa:
        dati_trasf["stato"] = dati.nuovo_stato_massa

    eventi = [
        {"tipo_evento": "LAVORAZIONE_REGISTRATA", "entita_tipo": "MASSA", "entita_id": massa["id"], "dati": payload, "utente_id": utente_id},
        {"tipo_evento": "MASSA_TRASFERITA", "entita_tipo": "MASSA", "entita_id": massa["id"], "dati": dati_trasf, "utente_id": utente_id},
        {"tipo_evento": "SERBATOIO_OCCUPATO", "entita_tipo": "SERBATOIO", "entita_id": dest, "dati": {"massa_id": massa["id"], "volume_litri": volume}, "utente_id": utente_id},
    ]
    if orig:
        eventi.insert(2, {"tipo_evento": "SERBATOIO_LIBERATO", "entita_tipo": "SERBATOIO", "entita_id": orig, "dati": {"massa_id": massa["id"]}, "utente_id": utente_id})
    return eventi


@router.post("", response_model=LavorazioneResponse, status_code=201)
def registra_lavorazione(
    dati: RegistraLavorazioneRequest,
    manager: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    massa_id = dati.massa_id.strip().upper()
    lav_id = f"LAV-{uuid4().hex[:8].upper()}"

    with conn.transaction():
        with conn.cursor() as cur:
            masse_map = ricostruisci_masse(cur)
            massa = masse_map.get(massa_id)
            if not massa:
                raise HTTPException(status_code=404, detail="Massa non trovata")
            if massa["stato"] == "CHIUSA":
                raise HTTPException(status_code=409, detail="Impossibile lavorare una massa chiusa")

            payload: dict[str, Any] = {
                "lavorazione_id": lav_id,
                "tipo": dati.tipo,
                "serbatoio_origine": massa["serbatoio_codice"],
                "serbatoio_destinazione": None,
                "volume_litri": dati.volume_litri,
                "nuova_massa_id": None,
                "prodotto": dati.prodotto.strip() if dati.prodotto else None,
                "quantita": dati.quantita,
                "unita_misura": dati.unita_misura.strip() if dati.unita_misura else None,
                "descrizione": dati.descrizione.strip() if dati.descrizione else None,
                "note": dati.note.strip() if dati.note else None,
            }
            con_spostamento = dati.tipo == "TRAVASO" or (
                dati.tipo == "FILTRAGGIO" and bool((dati.serbatoio_destinazione or "").strip())
            )
            if con_spostamento:
                eventi = _prepara_eventi_trasferimento(cur, masse_map, massa, payload, dati, manager["id"])
                evento_lav = inserisci_eventi_atomici(conn, eventi)[0]
            else:
                evento_lav = inserisci_evento(
                    cur,
                    tipo_evento="LAVORAZIONE_REGISTRATA",
                    entita_tipo="MASSA",
                    entita_id=massa_id,
                    dati=payload,
                    utente_id=manager["id"],
                )

    return {"id": lav_id, "massa_id": massa_id, "eseguita_il": evento_lav["avvenuto_il"], "utente_id": manager["id"], **payload}


@router.get("", response_model=list[LavorazioneResponse])
def lista_lavorazioni(
    massa_id: str | None = None,
    tipo: TipoLavorazione | None = None,
    limite: int = Query(default=100, ge=1, le=500),
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        lavorazioni = ricostruisci_lavorazioni(cur)

    if massa_id:
        massa_norm = massa_id.strip().upper()
        lavorazioni = [l for l in lavorazioni if l["massa_id"] == massa_norm]
    if tipo:
        lavorazioni = [l for l in lavorazioni if l["tipo"] == tipo]

    lavorazioni.sort(key=lambda l: l["eseguita_il"], reverse=True)
    return lavorazioni[:limite]
