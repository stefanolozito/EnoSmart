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


CURVE_DISPONIBILI = (
    "rosso",
    "bianco",
    "surriscaldamento",
    "arresto",
    "stoccaggio",
    "sotto_soglia",
)


def _calcola_punto(
    progresso: float,
    curva: str,
    rng: random.Random,
) -> tuple[float, float]:
    if curva == "bianco":
        sigmoide = 1.0 / (1.0 + math.exp(-9.0 * (progresso - 0.48)))
        densita = 1.088 - 0.095 * sigmoide + rng.uniform(-0.0006, 0.0006)
        campana = math.exp(-((progresso - 0.45) ** 2) / 0.06)
        temperatura = 14.0 + 4.5 * campana + rng.uniform(-0.25, 0.25)
    elif curva == "surriscaldamento":
        sigmoide = 1.0 / (1.0 + math.exp(-11.0 * (progresso - 0.40)))
        densita = 1.095 - 0.098 * sigmoide + rng.uniform(-0.0008, 0.0008)
        picco = math.exp(-((progresso - 0.45) ** 2) / 0.035)
        temperatura = 19.0 + 16.0 * picco + rng.uniform(-0.4, 0.4)
    elif curva == "arresto":
        sigmoide = 1.0 / (1.0 + math.exp(-12.0 * (progresso - 0.25)))
        densita = 1.090 - 0.055 * sigmoide + rng.uniform(-0.0006, 0.0006)
        campana = math.exp(-((progresso - 0.22) ** 2) / 0.025)
        temperatura = 14.5 + 8.5 * campana + rng.uniform(-0.3, 0.3)
    elif curva == "stoccaggio":
        densita = 0.994 + rng.uniform(-0.0003, 0.0003)
        temperatura = 15.0 + 0.6 * math.sin(progresso * 2 * math.pi) + rng.uniform(-0.2, 0.2)
    elif curva == "sotto_soglia":
        sigmoide = 1.0 / (1.0 + math.exp(-10.0 * (progresso - 0.45)))
        densita = 1.085 - 0.040 * sigmoide + rng.uniform(-0.0006, 0.0006)
        calo = math.exp(-((progresso - 0.55) ** 2) / 0.04)
        temperatura = 16.0 - 8.5 * calo + rng.uniform(-0.3, 0.3)
    else:
        sigmoide = 1.0 / (1.0 + math.exp(-10.0 * (progresso - 0.45)))
        densita = 1.092 - 0.098 * sigmoide + rng.uniform(-0.0008, 0.0008)
        campana = math.exp(-((progresso - 0.42) ** 2) / 0.045)
        temperatura = 17.0 + 10.5 * campana + rng.uniform(-0.35, 0.35)
    return temperatura, densita


def genera_curva_fermentazione(
    num_letture: int,
    intervallo_minuti: int,
    curva: str = "rosso",
    seed: int = 42,
) -> list[tuple[datetime, float, float]]:
    rng = random.Random(seed)
    fine = datetime.now(timezone.utc)
    inizio = fine - timedelta(minutes=intervallo_minuti * (num_letture - 1))
    punti: list[tuple[datetime, float, float]] = []

    for i in range(num_letture):
        progresso = i / max(1, num_letture - 1)
        temperatura, densita = _calcola_punto(progresso, curva, rng)
        ts = inizio + timedelta(minutes=intervallo_minuti * i)
        punti.append((ts, round(temperatura, 2), round(densita, 4)))

    return punti


def popola_telemetria(
    serbatoio_codice: str,
    num_letture: int = 2400,
    intervallo_minuti: int = 6,
    curva: str = "rosso",
) -> int:
    codice = serbatoio_codice.strip().upper()
    punti = genera_curva_fermentazione(num_letture, intervallo_minuti, curva=curva)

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


def simula_telemetria_live(
    serbatoio_codice: str,
    durata_secondi: int = 60,
    curva: str = "rosso",
) -> int:
    codice = serbatoio_codice.strip().upper()
    punti = genera_curva_fermentazione(durata_secondi, intervallo_minuti=1, curva=curva)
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
        "--curva",
        choices=CURVE_DISPONIBILI,
        default="rosso",
        help="Profilo di curva simulata (default: rosso)",
    )
    parser.add_argument(
        "--durata",
        type=int,
        default=60,
        help="Durata in secondi della simulazione live (default: 60)",
    )
    parser.add_argument(
        "--live",
        action="store_true",
        help="Invia 1 lettura al secondo in tempo reale",
    )
    args = parser.parse_args()

    if args.live:
        inserite = simula_telemetria_live(
            args.serbatoio,
            durata_secondi=args.durata,
            curva=args.curva,
        )
        print(
            f"Simulazione live ({args.curva}) completata: {inserite} letture per {args.serbatoio.strip().upper()}."
        )
        return

    inserite = popola_telemetria(
        args.serbatoio,
        args.letture,
        args.intervallo,
        curva=args.curva,
    )
    print(
        f"Inserite {inserite} letture ({args.curva}) per il serbatoio {args.serbatoio.strip().upper()}."
    )


if __name__ == "__main__":
    main()