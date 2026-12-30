import argparse
import math
import random
import time
from datetime import datetime, timedelta, timezone

from psycopg.types.json import Jsonb

from app.db import apri_connessione, inserisci_evento, inserisci_telemetria
from app.routes_serbatoi import ricostruisci_serbatoi
from app.routes_soglie import ricostruisci_soglie
from app.routes_telemetria import valuta_fuori_soglia


# Genera una curva fermentativa semi-realistica di 2400 letture nell'arco di 6 minuti
def genera_curva_fermentazione(
    num_letture: int,
    intervallo_minuti: int,
    seed: int = 42,
) -> list[tuple[datetime, float, float]]:
    rng = random.Random(seed)
    fine = datetime.now(timezone.utc)
    inizio = fine - timedelta(minutes=intervallo_minuti * (num_letture - 1))
    punti: list[tuple[datetime, float, float]] = []

    for i in range(num_letture):
        progresso = i / max(1, num_letture - 1)
        sigmoide = 1.0 / (1.0 + math.exp(-10.0 * (progresso - 0.45)))

        densita = 1.092 - 0.098 * sigmoide + rng.uniform(-0.0008, 0.0008)
        campana_temp = math.exp(-((progresso - 0.42) ** 2) / 0.045)
        temperatura = 17.0 + 10.5 * campana_temp + rng.uniform(-0.35, 0.35)

        ts = inizio + timedelta(minutes=intervallo_minuti * i)
        punti.append((ts, round(temperatura, 2), round(densita, 4)))

    return punti


# Registra gli eventi di telemetria (dopo ogni simulazione)
def popola_telemetria(
    serbatoio_codice: str,
    num_letture: int = 2400,
    intervallo_minuti: int = 6,
) -> int:
    codice = serbatoio_codice.strip().upper()
    punti = genera_curva_fermentazione(num_letture, intervallo_minuti)

    with apri_connessione() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                serbatoio = ricostruisci_serbatoi(cur).get(codice)
                if not serbatoio or serbatoio["stato"] == "RIMOSSO":
                    raise SystemExit(f"Serbatoio '{codice}' non trovato o rimosso.")

                soglia = (
                    ricostruisci_soglie(cur).get(codice)
                    if serbatoio["stato"] == "OCCUPATO"
                    else None
                )
                massa_id = serbatoio["massa_corrente_id"]

                righe = []
                eventi_allarme = []
                for ts, temp, dens in punti:
                    fuori, dettaglio = valuta_fuori_soglia(temp, dens, soglia)
                    righe.append(
                        (
                            codice,
                            massa_id,
                            ts,
                            temp,
                            dens,
                            fuori,
                            Jsonb(dettaglio) if dettaglio else None,
                        )
                    )
                    if fuori:
                        eventi_allarme.append(
                            (
                                "ALLARME_TELEMETRIA",
                                "SERBATOIO",
                                codice,
                                ts,
                                Jsonb(
                                    {
                                        "massa_id": massa_id,
                                        "temperatura": temp,
                                        "densita": dens,
                                        **(dettaglio or {}),
                                    }
                                ),
                            )
                        )

                cur.executemany(
                    """
                    INSERT INTO eventi_telemetria (
                        serbatoio_id, massa_id, rilevato_il, temperatura,
                        densita, fuori_soglia, dettaglio_allarme
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    righe,
                )
                if eventi_allarme:
                    cur.executemany(
                        """
                        INSERT INTO eventi_cantina (
                            tipo_evento, entita_tipo, entita_id, avvenuto_il, dati
                        )
                        VALUES (%s, %s, %s, %s, %s)
                        """,
                        eventi_allarme,
                    )

    return len(righe)


# Simula una curva fermentativa semi-realistica live
# inviando una lettura al secondo per 1 minuto
def simula_telemetria_live(
    serbatoio_codice: str,
    durata_secondi: int = 60,
) -> int:
    codice = serbatoio_codice.strip().upper()
    punti = genera_curva_fermentazione(durata_secondi, intervallo_minuti=1)
    inserite = 0

    try:
        for i, (_, temp, dens) in enumerate(punti, start=1):
            with apri_connessione() as conn:
                with conn.transaction():
                    with conn.cursor() as cur:
                        serbatoio = ricostruisci_serbatoi(cur).get(codice)
                        if not serbatoio or serbatoio["stato"] == "RIMOSSO":
                            raise SystemExit(
                                f"Serbatoio '{codice}' non trovato o rimosso."
                            )

                        soglia = ricostruisci_soglie(cur).get(codice)
                        massa_id = serbatoio["massa_corrente_id"]
                        fuori, dettaglio = valuta_fuori_soglia(temp, dens, soglia)
                        lettura = inserisci_telemetria(
                            cur,
                            serbatoio_id=codice,
                            massa_id=massa_id,
                            temperatura=temp,
                            densita=dens,
                            fuori_soglia=fuori,
                            dettaglio_allarme=dettaglio,
                        )
                        if fuori:
                            inserisci_evento(
                                cur,
                                tipo_evento="ALLARME_TELEMETRIA",
                                entita_tipo="SERBATOIO",
                                entita_id=codice,
                                dati={
                                    "telemetria_id": lettura["id"],
                                    "massa_id": massa_id,
                                    "temperatura": temp,
                                    "densita": dens,
                                    **(dettaglio or {}),
                                },
                            )

            inserite += 1
            stato = " [FUORI SOGLIA]" if fuori else ""
            print(
                f"[{i}/{durata_secondi}] {codice}: {temp} C | densita {dens}{stato}",
                flush=True,
            )
            if i < durata_secondi:
                time.sleep(1)
    except KeyboardInterrupt:
        print("\nSimulazione live interrotta dall'utente.", flush=True)

    return inserite


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Genera letture telemetriche simulate per un serbatoio."
    )
    parser.add_argument("serbatoio", help="Codice del serbatoio (es. S01)")
    parser.add_argument("--letture", type=int, default=2400, help="Numero letture (default: 2400)")
    parser.add_argument("--intervallo", type=int, default=6, help="Minuti tra letture (default: 6)")
    parser.add_argument(
        "--live",
        action="store_true",
        help="Invia 1 lettura al secondo per 60 secondi in tempo reale",
    )
    args = parser.parse_args()

    if args.live:
        inserite = simula_telemetria_live(args.serbatoio, durata_secondi=60)
        print(
            f"Simulazione live completata: {inserite} letture per {args.serbatoio.strip().upper()}."
        )
        return

    inserite = popola_telemetria(args.serbatoio, args.letture, args.intervallo)
    print(f"Inserite {inserite} letture per il serbatoio {args.serbatoio.strip().upper()}.")


if __name__ == "__main__":
    main()
