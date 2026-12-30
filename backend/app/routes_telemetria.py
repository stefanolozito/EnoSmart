from datetime import datetime
from typing import Any

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.auth import get_utente_corrente
from app.db import (
    get_db,
    inserisci_evento,
    inserisci_telemetria,
    leggi_storico_telemetria,
    ultima_telemetria_serbatoio,
)
from app.routes_serbatoi import ricostruisci_serbatoi
from app.routes_soglie import ricostruisci_soglie

router = APIRouter(prefix="/telemetria", tags=["telemetria"])


class LetturaTelemetriaRequest(BaseModel):
    temperatura: float = Field(ge=-50.0, le=100.0)
    densita: float = Field(ge=0.8000, le=1.5000)
    rilevato_il: datetime | None = None


class TelemetriaResponse(BaseModel):
    id: int
    serbatoio_id: str
    massa_id: str | None = None
    rilevato_il: datetime
    temperatura: float
    densita: float
    fuori_soglia: bool
    dettaglio_allarme: dict[str, Any] | None = None


def valuta_fuori_soglia(
    temperatura: float,
    densita: float,
    soglia: dict[str, Any] | None,
) -> tuple[bool, dict[str, Any] | None]:
    if not soglia:
        return False, None

    anomalie: list[str] = []
    if temperatura < soglia["temp_min"]:
        anomalie.append(f"Temperatura sotto soglia minima ({soglia['temp_min']} C)")
    elif temperatura > soglia["temp_max"]:
        anomalie.append(f"Temperatura sopra soglia massima ({soglia['temp_max']} C)")

    if densita < soglia["densita_min"]:
        anomalie.append(f"Densita sotto soglia minima ({soglia['densita_min']})")
    elif densita > soglia["densita_max"]:
        anomalie.append(f"Densita sopra soglia massima ({soglia['densita_max']})")

    if not anomalie:
        return False, None

    return True, {
        "anomalie": anomalie,
        "temp_min": soglia["temp_min"],
        "temp_max": soglia["temp_max"],
        "densita_min": soglia["densita_min"],
        "densita_max": soglia["densita_max"],
    }


@router.post("/{serbatoio_codice}", response_model=TelemetriaResponse, status_code=201)
def acquisisci_telemetria(
    serbatoio_codice: str,
    dati: LetturaTelemetriaRequest,
    utente: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    codice = serbatoio_codice.strip().upper()

    with conn.transaction():
        with conn.cursor() as cur:
            serbatoi = ricostruisci_serbatoi(cur)
            serbatoio = serbatoi.get(codice)
            if not serbatoio or serbatoio["stato"] == "RIMOSSO":
                raise HTTPException(status_code=404, detail="Serbatoio non trovato")

            temp = round(dati.temperatura, 2)
            dens = round(dati.densita, 4)
            soglia = (
                ricostruisci_soglie(cur).get(codice)
                if serbatoio["stato"] == "OCCUPATO"
                else None
            )
            fuori_soglia, dettaglio = valuta_fuori_soglia(temp, dens, soglia)
            lettura = inserisci_telemetria(
                cur,
                serbatoio_id=codice,
                massa_id=serbatoio["massa_corrente_id"],
                rilevato_il=dati.rilevato_il,
                temperatura=temp,
                densita=dens,
                fuori_soglia=fuori_soglia,
                dettaglio_allarme=dettaglio,
            )

            if fuori_soglia:
                inserisci_evento(
                    cur,
                    tipo_evento="ALLARME_TELEMETRIA",
                    entita_tipo="SERBATOIO",
                    entita_id=codice,
                    dati={
                        "telemetria_id": lettura["id"],
                        "massa_id": serbatoio["massa_corrente_id"],
                        "temperatura": temp,
                        "densita": dens,
                        **(dettaglio or {}),
                    },
                    utente_id=utente["id"],
                    avvenuto_il=lettura["rilevato_il"],
                )

    return lettura


@router.get("/realtime", response_model=list[TelemetriaResponse])
def telemetria_realtime(
    solo_allarmi: bool = False,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        serbatoi = ricostruisci_serbatoi(cur)
        cur.execute(
            """
            SELECT DISTINCT ON (serbatoio_id)
                   id, serbatoio_id, massa_id, rilevato_il,
                   temperatura, densita, fuori_soglia, dettaglio_allarme
            FROM eventi_telemetria
            ORDER BY serbatoio_id ASC, rilevato_il DESC, id DESC
            """
        )
        ultime = list(cur.fetchall())

    risultato = []
    for r in ultime:
        serb = serbatoi.get(r["serbatoio_id"])
        if not serb or serb["stato"] == "RIMOSSO":
            continue
        if solo_allarmi:
            if (
                not r["fuori_soglia"]
                or serb["stato"] != "OCCUPATO"
                or r["massa_id"] != serb["massa_corrente_id"]
            ):
                continue
        risultato.append(r)
    return risultato


# Mostra gli ultimi 10 allarmi nel banner "Allarmi recenti"
@router.get("/allarmi", response_model=list[TelemetriaResponse])
def storico_allarmi(
    limite: int = Query(default=10, ge=1, le=200),
    serbatoio_codice: str | None = None,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    condizioni = ["fuori_soglia = TRUE"]
    parametri: list[Any] = []
    if serbatoio_codice:
        condizioni.append("serbatoio_id = %s")
        parametri.append(serbatoio_codice.strip().upper())
    parametri.append(limite)

    with conn.cursor() as cur:
        cur.execute(
            f"""
            SELECT id, serbatoio_id, massa_id, rilevato_il,
                   temperatura, densita, fuori_soglia, dettaglio_allarme
            FROM eventi_telemetria
            WHERE {' AND '.join(condizioni)}
            ORDER BY rilevato_il DESC, id DESC
            LIMIT %s
            """,
            parametri,
        )
        return list(cur.fetchall())


@router.get("/{serbatoio_codice}/ultima", response_model=TelemetriaResponse)
def ultima_lettura_serbatoio(
    serbatoio_codice: str,
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    codice = serbatoio_codice.strip().upper()
    with conn.cursor() as cur:
        lettura = ultima_telemetria_serbatoio(cur, codice)

    if not lettura:
        raise HTTPException(
            status_code=404,
            detail="Nessuna lettura telemetrica per questo serbatoio",
        )
    return lettura


@router.get("/{serbatoio_codice}/storico", response_model=list[TelemetriaResponse])
def storico_telemetria(
    serbatoio_codice: str,
    da: datetime | None = None,
    a: datetime | None = None,
    massa_id: str | None = None,
    limite: int = Query(default=2500, ge=1, le=20000),
    _: dict = Depends(get_utente_corrente),
    conn: psycopg.Connection = Depends(get_db),
):
    codice = serbatoio_codice.strip().upper()
    massa_norm = massa_id.strip().upper() if massa_id else None
    with conn.cursor() as cur:
        return leggi_storico_telemetria(
            cur,
            codice,
            da=da,
            a=a,
            massa_id=massa_norm,
            limite=limite,
        )
