from typing import Any, Literal

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.auth import get_utente_corrente, richiedi_ruolo
from app.db import get_db, inserisci_eventi_atomici, leggi_eventi_per_tipo
from app.routes_serbatoi import ricostruisci_serbatoi

router = APIRouter(prefix="/masse", tags=["masse"])

TIPI_EVENTO_MASSA = (
    "MASSA_REGISTRATA",
    "MASSA_TRASFERITA",
    "MASSA_VOLUME_AGGIORNATO",
    "MASSA_CHIUSA",
)

ColoreVino = Literal["ROSSO", "BIANCO", "ROSATO"]


class CreaMassaRequest(BaseModel):
    codice_lotto: str = Field(min_length=1, max_length=64)
    tipo: Literal["MOSTO", "VINO"]
    colore: ColoreVino = "ROSSO"
    vitigno: str = Field(min_length=1, max_length=100)
    annata: int = Field(ge=1900, le=2100)
    volume_litri: float = Field(gt=0)
    serbatoio_codice: str = Field(min_length=1, max_length=64)
    note: str | None = Field(default=None, max_length=255)

    @field_validator("codice_lotto", "vitigno", "serbatoio_codice")
    @classmethod
    def campo_non_vuoto(cls, valore: str) -> str:
        if not valore.strip():
            raise ValueError("Il campo non puo essere composto da soli spazi")
        return valore


class MassaResponse(BaseModel):
    id: str
    codice_lotto: str
    tipo: str
    colore: str = "ROSSO"
    vitigno: str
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
            stato_default = (
                "IN_FERMENTAZIONE" if dati["tipo"] == "MOSTO" else "IN_STOCCAGGIO"
            )
            masse[codice] = {
                "id": codice,
                "codice_lotto": codice,
                "tipo": dati["tipo"],
                "colore": dati.get("colore", "ROSSO"),
                "vitigno": dati.get("vitigno") or dati.get("varieta", ""),
                "annata": int(dati["annata"]),
                "volume_litri": float(dati["volume_litri"]),
                "serbatoio_codice": dati.get("serbatoio_codice"),
                "stato": dati.get("stato") or stato_default,
                "note": dati.get("note"),
            }
            # specifica il codice serbatoio di destinazione se la massa è stata trasferita
        elif tipo == "MASSA_TRASFERITA" and codice in masse:
            masse[codice]["serbatoio_codice"] = dati.get("serbatoio_destinazione")
            if "volume_litri" in dati:
                masse[codice]["volume_litri"] = float(dati["volume_litri"])
            if "stato" in dati:
                masse[codice]["stato"] = dati["stato"]
        elif tipo == "MASSA_VOLUME_AGGIORNATO" and codice in masse:
            masse[codice]["volume_litri"] = float(dati["volume_litri"])
        elif tipo == "MASSA_CHIUSA" and codice in masse:
            masse[codice]["stato"] = "CHIUSA"
            masse[codice]["serbatoio_codice"] = None

    return masse

# richiesta di POST registrazione massa
@router.post("", response_model=MassaResponse, status_code=201)
def registra_massa(
    dati: CreaMassaRequest,
    utente: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    codice = dati.codice_lotto.strip().upper()
    serbatoio_codice = dati.serbatoio_codice.strip().upper()
    payload_massa = {
        "tipo": dati.tipo,
        "colore": dati.colore,
        "vitigno": dati.vitigno.strip(),
        "annata": dati.annata,
        "volume_litri": dati.volume_litri,
        "serbatoio_codice": serbatoio_codice,
        "note": dati.note.strip() if dati.note else None,
    }

    with conn.transaction():
        with conn.cursor() as cur:
            masse = ricostruisci_masse(cur)

            # Messaggi di errore in caso di registrazione massa già esistente,
            # serbatoio inesistente/già occupato o eccedimento volume serbatoio.
            if codice in masse:
                raise HTTPException(status_code=409, detail="Codice massa gia esistente")
            serbatoi = ricostruisci_serbatoi(cur)
            serbatoio = serbatoi.get(serbatoio_codice)
            if not serbatoio or serbatoio["stato"] == "RIMOSSO":
                raise HTTPException(status_code=404, detail="Serbatoio non trovato")
            if serbatoio["stato"] != "LIBERO":
                raise HTTPException(status_code=409, detail="Serbatoio gia occupato")
            if dati.volume_litri > serbatoio["capacita_litri"]:
                raise HTTPException(
                    status_code=400,
                    detail="Volume superiore alla capacita del serbatoio",
                )

        # registra in contemporanea sia (con lo stesso gruppo operazione) la massa registrata
        # che lo stato del serbatoio di destinazione su "OCCUPATO"
        inserisci_eventi_atomici(
            conn,
            [
                {
                    "tipo_evento": "MASSA_REGISTRATA",
                    "entita_tipo": "MASSA",
                    "entita_id": codice,
                    "dati": payload_massa,
                    "utente_id": utente["id"],
                },
                {
                    "tipo_evento": "SERBATOIO_OCCUPATO",
                    "entita_tipo": "SERBATOIO",
                    "entita_id": serbatoio_codice,
                    "dati": {"massa_id": codice, "volume_litri": dati.volume_litri},
                    "utente_id": utente["id"],
                },
            ],
        )

    stato = "IN_FERMENTAZIONE" if dati.tipo == "MOSTO" else "IN_STOCCAGGIO"
    return {"id": codice, "codice_lotto": codice, "stato": stato, **payload_massa}

# richiesta di GET lista masse (ordinate per codice)
@router.get("", response_model=list[MassaResponse])
def lista_masse(
    includi_chiuse: bool = False,
    tipo: Literal["MOSTO", "VINO"] | None = None,
    colore: ColoreVino | None = None,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        masse = ricostruisci_masse(cur)

    elenco = list(masse.values())
    if not includi_chiuse:
        elenco = [m for m in elenco if m["stato"] != "CHIUSA"]
    if tipo is not None:
        elenco = [m for m in elenco if m["tipo"] == tipo]
    if colore is not None:
        elenco = [m for m in elenco if m.get("colore", "ROSSO") == colore]
    return sorted(elenco, key=lambda m: m["codice_lotto"])

# richiesta di GET stato corrente singola massa
@router.get("/{codice_lotto}", response_model=MassaResponse)
def dettaglio_massa(
    codice_lotto: str,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        masse = ricostruisci_masse(cur)

    # errore 404 se la massa non viene trovata
    massa = masse.get(codice_lotto.strip().upper())
    if not massa:
        raise HTTPException(status_code=404, detail="Massa non trovata")
    return massa


