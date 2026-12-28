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


def _formatta_voce_timeline(
    ev: dict[str, Any],
    operatori: dict[int, str],
) -> dict[str, Any]:
    tipo = ev["tipo_evento"]
    dati = ev["dati"] or {}
    mappa = {
        "MASSA_REGISTRATA": ("MASSA", f"Registrazione massa {ev['entita_id']} ({dati.get('tipo', '')})"),
        "MASSA_TRASFERITA": ("MASSA", f"Trasferimento su serbatoio {dati.get('serbatoio_destinazione', '')}"),
        "MASSA_CHIUSA": ("MASSA", f"Chiusura massa ({dati.get('tipo_esito', '')})"),
        "CAMPIONAMENTO_RICHIESTO": ("CAMPIONAMENTO", f"Richiesta campionamento {ev['entita_id']}"),
        "ANALISI_INSERITA": ("ANALISI", f"Analisi inserita {ev['entita_id']} (v{dati.get('versione', 1)})"),
        "ANALISI_AGGIORNATA": ("ANALISI", f"Analisi aggiornata {ev['entita_id']} (v{dati.get('versione', 1)})"),
        "LAVORAZIONE_REGISTRATA": ("LAVORAZIONE", f"Lavorazione: {dati.get('tipo', '')}"),
        "ESITO_REGISTRATO": ("ESITO", f"Esito finale: {dati.get('tipo', '')}"),
        "SOGLIE_CONFIGURATE": ("SOGLIE", f"Soglie configurate su {ev['entita_id']}"),
        "ALLARME_TELEMETRIA": ("ALLARME", f"Allarme telemetria su {ev['entita_id']}"),
    }
    categoria, titolo = mappa.get(tipo, (ev["entita_tipo"], tipo))
    utente_id = ev["utente_id"]
    return {
        "evento_id": ev["id"],
        "avvenuto_il": ev["avvenuto_il"],
        "categoria": categoria,
        "tipo_evento": tipo,
        "entita_tipo": ev["entita_tipo"],
        "entita_id": ev["entita_id"],
        "titolo": titolo,
        "dettagli": dati,
        "utente_id": utente_id,
        "operatore": operatori.get(utente_id) if utente_id is not None else None,
    }


def _riepilogo_e_serie_telemetria(
    cur: psycopg.Cursor,
    massa_id: str,
    includi_telemetria: bool,
    limite: int,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    cur.execute(
        """
        SELECT COUNT(*) AS totale_letture,
               COUNT(*) FILTER (WHERE fuori_soglia) AS allarmi_fuori_soglia,
               MIN(temperatura) AS temp_min,
               MAX(temperatura) AS temp_max,
               ROUND(AVG(temperatura)::numeric, 2) AS temp_media,
               MIN(densita) AS densita_min,
               MAX(densita) AS densita_max,
               MIN(rilevato_il) AS prima_lettura,
               MAX(rilevato_il) AS ultima_lettura
        FROM eventi_telemetria
        WHERE massa_id = %s
        """,
        (massa_id,),
    )
    row = cur.fetchone()
    riepilogo = {
        "totale_letture": int(row["totale_letture"]),
        "allarmi_fuori_soglia": int(row["allarmi_fuori_soglia"]),
        "temp_min": float(row["temp_min"]) if row["temp_min"] is not None else None,
        "temp_max": float(row["temp_max"]) if row["temp_max"] is not None else None,
        "temp_media": float(row["temp_media"]) if row["temp_media"] is not None else None,
        "densita_min": float(row["densita_min"]) if row["densita_min"] is not None else None,
        "densita_max": float(row["densita_max"]) if row["densita_max"] is not None else None,
        "prima_lettura": row["prima_lettura"],
        "ultima_lettura": row["ultima_lettura"],
    }

    serie: list[dict[str, Any]] = []
    if includi_telemetria and riepilogo["totale_letture"] > 0:
        cur.execute(
            """
            SELECT id, serbatoio_id, massa_id, rilevato_il,
                   temperatura::float, densita::float, fuori_soglia, dettaglio_allarme
            FROM (
                SELECT id, serbatoio_id, massa_id, rilevato_il,
                       temperatura, densita, fuori_soglia, dettaglio_allarme
                FROM eventi_telemetria
                WHERE massa_id = %s
                ORDER BY rilevato_il DESC, id DESC
                LIMIT %s
            ) ultime
            ORDER BY rilevato_il ASC, id ASC
            """,
            (massa_id, limite),
        )
        serie = list(cur.fetchall())

    return riepilogo, serie


