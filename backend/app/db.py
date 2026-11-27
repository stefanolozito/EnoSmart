from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.config import settings


@contextmanager
def apri_connessione() -> Iterator[psycopg.Connection]:
    with psycopg.connect(settings.database_url, row_factory=dict_row) as conn:
        yield conn


def get_db() -> Iterator[psycopg.Connection]:
    with apri_connessione() as conn:
        yield conn


def verifica_connessione() -> bool:
    with apri_connessione() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 AS ok")
            row = cur.fetchone()
            return bool(row and row["ok"] == 1)


def inserisci_evento(
    cur: psycopg.Cursor,
    *,
    tipo_evento: str,
    entita_tipo: str,
    entita_id: str,
    dati: dict[str, Any],
    utente_id: int | None = None,
    gruppo_operazione: UUID | str | None = None,
    avvenuto_il: datetime | None = None,
) -> dict[str, Any]:
    if avvenuto_il is not None:
        cur.execute(
            """
            INSERT INTO eventi_cantina (
                tipo_evento, entita_tipo, entita_id, gruppo_operazione,
                utente_id, avvenuto_il, dati
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id, tipo_evento, entita_tipo, entita_id,
                      gruppo_operazione, utente_id, avvenuto_il, dati
            """,
            (
                tipo_evento,
                entita_tipo,
                entita_id,
                str(gruppo_operazione) if gruppo_operazione is not None else None,
                utente_id,
                avvenuto_il,
                Jsonb(dati),
            ),
        )
    else:
        cur.execute(
            """
            INSERT INTO eventi_cantina (
                tipo_evento, entita_tipo, entita_id, gruppo_operazione,
                utente_id, dati
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id, tipo_evento, entita_tipo, entita_id,
                      gruppo_operazione, utente_id, avvenuto_il, dati
            """,
            (
                tipo_evento,
                entita_tipo,
                entita_id,
                str(gruppo_operazione) if gruppo_operazione is not None else None,
                utente_id,
                Jsonb(dati),
            ),
        )
    return cur.fetchone()


def inserisci_eventi_atomici(
    conn: psycopg.Connection,
    eventi: Sequence[dict[str, Any]],
    gruppo_operazione: UUID | str | None = None,
) -> list[dict[str, Any]]:
    if not eventi:
        return []

    gruppo = str(gruppo_operazione) if gruppo_operazione is not None else str(uuid4())
    inseriti: list[dict[str, Any]] = []

    with conn.transaction():
        with conn.cursor() as cur:
            for evento in eventi:
                riga = inserisci_evento(
                    cur,
                    tipo_evento=evento["tipo_evento"],
                    entita_tipo=evento["entita_tipo"],
                    entita_id=evento["entita_id"],
                    dati=evento.get("dati", {}),
                    utente_id=evento.get("utente_id"),
                    gruppo_operazione=gruppo,
                    avvenuto_il=evento.get("avvenuto_il"),
                )
                inseriti.append(riga)

    return inseriti


def leggi_eventi_entita(
    cur: psycopg.Cursor,
    entita_tipo: str,
    entita_id: str,
) -> list[dict[str, Any]]:
    cur.execute(
        """
        SELECT id, tipo_evento, entita_tipo, entita_id,
               gruppo_operazione, utente_id, avvenuto_il, dati
        FROM eventi_cantina
        WHERE entita_tipo = %s AND entita_id = %s
        ORDER BY id ASC
        """,
        (entita_tipo, entita_id),
    )
    return list(cur.fetchall())


def leggi_eventi_per_tipo(
    cur: psycopg.Cursor,
    tipi_evento: Sequence[str],
    *,
    entita_tipo: str | None = None,
    limite: int | None = None,
) -> list[dict[str, Any]]:
    if not tipi_evento:
        return []

    condizioni = ["tipo_evento = ANY(%s)"]
    parametri: list[Any] = [list(tipi_evento)]

    if entita_tipo is not None:
        condizioni.append("entita_tipo = %s")
        parametri.append(entita_tipo)

    query = f"""
        SELECT id, tipo_evento, entita_tipo, entita_id,
               gruppo_operazione, utente_id, avvenuto_il, dati
        FROM eventi_cantina
        WHERE {' AND '.join(condizioni)}
        ORDER BY id ASC
    """

    if limite is not None:
        query += " LIMIT %s"
        parametri.append(limite)

    cur.execute(query, parametri)
    return list(cur.fetchall())


def inserisci_telemetria(
    cur: psycopg.Cursor,
    *,
    serbatoio_id: str,
    temperatura: float | Decimal,
    densita: float | Decimal,
    massa_id: str | None = None,
    rilevato_il: datetime | None = None,
    fuori_soglia: bool = False,
    dettaglio_allarme: dict[str, Any] | None = None,
) -> dict[str, Any]:
    dettaglio = Jsonb(dettaglio_allarme) if dettaglio_allarme is not None else None

    if rilevato_il is not None:
        cur.execute(
            """
            INSERT INTO eventi_telemetria (
                serbatoio_id, massa_id, rilevato_il, temperatura,
                densita, fuori_soglia, dettaglio_allarme
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id, serbatoio_id, massa_id, rilevato_il,
                      temperatura, densita, fuori_soglia, dettaglio_allarme
            """,
            (
                serbatoio_id,
                massa_id,
                rilevato_il,
                temperatura,
                densita,
                fuori_soglia,
                dettaglio,
            ),
        )
    else:
        cur.execute(
            """
            INSERT INTO eventi_telemetria (
                serbatoio_id, massa_id, temperatura,
                densita, fuori_soglia, dettaglio_allarme
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id, serbatoio_id, massa_id, rilevato_il,
                      temperatura, densita, fuori_soglia, dettaglio_allarme
            """,
            (
                serbatoio_id,
                massa_id,
                temperatura,
                densita,
                fuori_soglia,
                dettaglio,
            ),
        )
    return cur.fetchone()


def leggi_storico_telemetria(
    cur: psycopg.Cursor,
    serbatoio_id: str,
    *,
    da: datetime | None = None,
    a: datetime | None = None,
    massa_id: str | None = None,
    limite: int = 5000,
) -> list[dict[str, Any]]:
    condizioni = ["serbatoio_id = %s"]
    parametri: list[Any] = [serbatoio_id]

    if massa_id is not None:
        condizioni.append("massa_id = %s")
        parametri.append(massa_id)
    if da is not None:
        condizioni.append("rilevato_il >= %s")
        parametri.append(da)
    if a is not None:
        condizioni.append("rilevato_il <= %s")
        parametri.append(a)

    parametri.append(limite)

    # Estrae al piu `limite` letture piu recenti sfruttando l'indice DESC
    # e le riordina in senso cronologico per i grafici cinetici
    query = f"""
        SELECT id, serbatoio_id, massa_id, rilevato_il,
               temperatura, densita, fuori_soglia, dettaglio_allarme
        FROM (
            SELECT id, serbatoio_id, massa_id, rilevato_il,
                   temperatura, densita, fuori_soglia, dettaglio_allarme
            FROM eventi_telemetria
            WHERE {' AND '.join(condizioni)}
            ORDER BY rilevato_il DESC, id DESC
            LIMIT %s
        ) ultime
        ORDER BY rilevato_il ASC, id ASC
    """
    cur.execute(query, parametri)
    return list(cur.fetchall())


def ultima_telemetria_serbatoio(
    cur: psycopg.Cursor,
    serbatoio_id: str,
) -> dict[str, Any] | None:
    cur.execute(
        """
        SELECT id, serbatoio_id, massa_id, rilevato_il,
               temperatura, densita, fuori_soglia, dettaglio_allarme
        FROM eventi_telemetria
        WHERE serbatoio_id = %s
        ORDER BY rilevato_il DESC, id DESC
        LIMIT 1
        """,
        (serbatoio_id,),
    )
    return cur.fetchone()


def anonimizza_utenti_scaduti(
    conn: psycopg.Connection,
    giorni: int = 30,
) -> int:
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE utenti
                SET email = 'anonimo_' || id || '@enosmart.local',
                    nome = 'Anonimo',
                    cognome = 'GDPR',
                    password_hash = '',
                    anonimizzato_il = NOW()
                WHERE attivo = FALSE
                  AND anonimizzato_il IS NULL
                  AND disattivato_il IS NOT NULL
                  AND disattivato_il <= NOW() - make_interval(days => %s)
                """,
                (giorni,),
            )
            return cur.rowcount
