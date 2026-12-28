from datetime import datetime
from typing import Any

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.auth import get_utente_corrente
from app.db import get_db
from app.routes_analisi import ricostruisci_analisi, ricostruisci_campionamenti
from app.routes_esiti import ricostruisci_esiti
from app.routes_lavorazioni import ricostruisci_lavorazioni
from app.routes_masse import MassaResponse, ricostruisci_masse

router = APIRouter(prefix="/tracciabilita", tags=["tracciabilita"])

class VoceTimeline(BaseModel):
    evento_id: int
    avvenuto_il: datetime
    categoria: str
    tipo_evento: str
    entita_tipo: str
    entita_id: str
    titolo: str
    dettagli: dict[str, Any]
    utente_id: int | None = None
    operatore: str | None = None


class RiepilogoTelemetria(BaseModel):
    totale_letture: int = 0
    allarmi_fuori_soglia: int = 0
    temp_min: float | None = None
    temp_max: float | None = None
    temp_media: float | None = None
    densita_min: float | None = None
    densita_max: float | None = None
    prima_lettura: datetime | None = None
    ultima_lettura: datetime | None = None


class TracciabilitaResponse(BaseModel):
    massa: MassaResponse
    masse_origine: list[str] = []
    timeline: list[VoceTimeline] = []
    campionamenti: list[dict[str, Any]] = []
    analisi: list[dict[str, Any]] = []
    lavorazioni: list[dict[str, Any]] = []
    esiti: list[dict[str, Any]] = []
    riepilogo_telemetria: RiepilogoTelemetria
    telemetria: list[dict[str, Any]] = []


def _mappa_operatori(cur: psycopg.Cursor) -> dict[int, str]:
    cur.execute("SELECT id, nome, cognome FROM utenti")
    return {r["id"]: f"{r['nome']} {r['cognome']}" for r in cur.fetchall()}

def _leggi_eventi_massa(cur: psycopg.Cursor, massa_id: str) -> list[dict[str, Any]]:
    cur.execute(
        """
        SELECT id, tipo_evento, entita_tipo, entita_id,
               gruppo_operazione, utente_id, avvenuto_il, dati
        FROM eventi_cantina
        WHERE (entita_tipo = 'MASSA' AND entita_id = %s)
           OR (entita_tipo IN ('CAMPIONAMENTO', 'ANALISI') AND dati->>'massa_id' = %s)
           OR (
               entita_tipo = 'SERBATOIO'
               AND tipo_evento IN ('SOGLIE_CONFIGURATE', 'ALLARME_TELEMETRIA')
               AND (dati->>'massa_id' = %s OR dati->>'massa_corrente_id' = %s)
           )
           OR (
               entita_tipo = 'ESITO'
               AND (
                   dati->>'nuova_massa_id' = %s
                   OR COALESCE(dati->'masse_coinvolte', '[]'::jsonb) @> to_jsonb(ARRAY[%s]::text[])
               )
           )
        ORDER BY avvenuto_il ASC, id ASC
        """,
        (massa_id, massa_id, massa_id, massa_id, massa_id, massa_id),
    )
    return list(cur.fetchall())

