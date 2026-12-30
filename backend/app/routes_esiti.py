from datetime import datetime
from typing import Any, Literal
from uuid import uuid4

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, model_validator

from app.auth import get_utente_corrente, richiedi_ruolo
from app.db import get_db, inserisci_eventi_atomici, leggi_eventi_per_tipo
from app.routes_analisi import ricostruisci_analisi, ricostruisci_campionamenti
from app.routes_masse import ColoreVino, ricostruisci_masse
from app.routes_serbatoi import ricostruisci_serbatoi

router = APIRouter(prefix="/esiti", tags=["esiti"])

TIPI_EVENTO_ESITO = ("ESITO_REGISTRATO",)
TipoEsito = Literal["BLEND", "CONFEZIONAMENTO", "VENDITA_SFUSO", "DISTRUZIONE"]

LIMITI_CHIMICI_QUALITA: dict[str, Any] = {
    "grado_alcolico": {"min": 9.0, "max": 15.0},
    "acidita_totale": {"min": 4.5, "max": 10.0},
    "ph": {"min": 2.9, "max": 3.85},
    "so2_libera": {"min": 10.0, "max": 50.0},
    "per_colore": {
        "ROSSO": {
            "acidita_volatile": {"max": 1.20},
            "so2_totale_secco": {"max": 150.0},
            "so2_totale_dolce": {"max": 200.0},
        },
        "BIANCO": {
            "acidita_volatile": {"max": 1.08},
            "so2_totale_secco": {"max": 200.0},
            "so2_totale_dolce": {"max": 250.0},
        },
        "ROSATO": {
            "acidita_volatile": {"max": 1.08},
            "so2_totale_secco": {"max": 200.0},
            "so2_totale_dolce": {"max": 250.0},
        },
    },
    "soglia_zuccheri_so2_g_l": 5.0,
}


class RegistraEsitoRequest(BaseModel):
    tipo: TipoEsito
    massa_id: str | None = Field(default=None, max_length=64)
    volume_litri: float | None = Field(default=None, gt=0)
    masse_origine_ids: list[str] | None = None
    volumi_origine: dict[str, float] | None = None
    nuovo_codice_lotto: str | None = Field(default=None, max_length=64)
    serbatoio_destinazione: str | None = Field(default=None, max_length=64)
    colore: ColoreVino = "ROSSO"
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
    campionamenti_map: dict[str, dict[str, Any]],
    massa_id: str,
) -> dict[str, Any] | None:
    attive = [
        a for a in analisi_map.values()
        if a["massa_id"] == massa_id and not a["superata"]
    ]
    if not attive:
        return None
    return max(
        attive,
        key=lambda a: (
            campionamenti_map.get(a["campionamento_id"], {}).get("richiesto_il", a["rilevata_il"]),
            a["rilevata_il"],
        ),
    )


def verifica_limiti_chimici(
    analisi_map: dict[str, dict[str, Any]],
    campionamenti_map: dict[str, dict[str, Any]],
    massa: dict[str, Any],
) -> dict[str, Any]:
    massa_id = massa["id"]
    colore = massa.get("colore", "ROSSO")
    ultima = _ultima_analisi_massa(analisi_map, campionamenti_map, massa_id)
    if not ultima:
        return {
            "conforme": False,
            "analisi_id": None,
            "colore": colore,
            "violazioni": [f"Nessuna analisi di laboratorio registrata per {massa_id}"],
        }

    limiti_colore = LIMITI_CHIMICI_QUALITA["per_colore"].get(
        colore, LIMITI_CHIMICI_QUALITA["per_colore"]["ROSSO"]
    )
    so2_chiave = (
        "so2_totale_dolce"
        if ultima["zuccheri_residui"] >= LIMITI_CHIMICI_QUALITA["soglia_zuccheri_so2_g_l"]
        else "so2_totale_secco"
    )
    regole: dict[str, dict[str, float]] = {
        "grado_alcolico": LIMITI_CHIMICI_QUALITA["grado_alcolico"],
        "acidita_totale": LIMITI_CHIMICI_QUALITA["acidita_totale"],
        "acidita_volatile": limiti_colore["acidita_volatile"],
        "ph": LIMITI_CHIMICI_QUALITA["ph"],
        "so2_totale": limiti_colore[so2_chiave],
        "so2_libera": LIMITI_CHIMICI_QUALITA["so2_libera"],
    }

    violazioni: list[str] = []
    for parametro, soglie in regole.items():
        valore = ultima[parametro]
        if "min" in soglie and valore < soglie["min"]:
            violazioni.append(f"{massa_id}: {parametro} ({valore}) sotto minimo ({soglie['min']})")
        if "max" in soglie and valore > soglie["max"]:
            violazioni.append(f"{massa_id}: {parametro} ({valore}) oltre massimo ({soglie['max']})")

    return {
        "conforme": len(violazioni) == 0,
        "analisi_id": ultima["id"],
        "colore": colore,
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


def _prepara_esito_singola_massa(
    cur: psycopg.Cursor,
    esito_id: str,
    dati: RegistraEsitoRequest,
    utente_id: int,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    massa_id = (dati.massa_id or "").strip().upper()
    massa = ricostruisci_masse(cur).get(massa_id)
    if not massa:
        raise HTTPException(status_code=404, detail="Massa non trovata")
    if massa["stato"] == "CHIUSA":
        raise HTTPException(status_code=409, detail="Massa gia chiusa")
    if dati.tipo == "CONFEZIONAMENTO" and massa["stato"] == "IN_FERMENTAZIONE":
        raise HTTPException(status_code=409, detail="Impossibile confezionare un mosto in fermentazione")

    volume = dati.volume_litri if dati.volume_litri is not None else massa["volume_litri"]
    if volume > massa["volume_litri"]:
        raise HTTPException(status_code=400, detail="Volume superiore al volume disponibile nella massa")
    residuo = round(massa["volume_litri"] - volume, 4)

    analisi_map = ricostruisci_analisi(cur)
    campionamenti_map = ricostruisci_campionamenti(cur, analisi_map)
    verifica = verifica_limiti_chimici(analisi_map, campionamenti_map, massa)
    if dati.tipo == "CONFEZIONAMENTO" and not verifica["conforme"]:
        raise HTTPException(status_code=422, detail="; ".join(verifica["violazioni"]))

    payload: dict[str, Any] = {
        "tipo": dati.tipo,
        "masse_coinvolte": [massa_id],
        "nuova_massa_id": None,
        "serbatoio_destinazione": None,
        "volume_totale_litri": volume,
        "lotto_confezionamento": dati.lotto_confezionamento.strip() if dati.lotto_confezionamento else None,
        "acquirente": dati.acquirente.strip() if dati.acquirente else None,
        "motivo": dati.motivo.strip() if dati.motivo else None,
        "note": dati.note.strip() if dati.note else None,
        "verifica_chimica": verifica,
    }
    eventi = [
        {"tipo_evento": "ESITO_REGISTRATO", "entita_tipo": "ESITO", "entita_id": esito_id, "dati": payload, "utente_id": utente_id},
    ]
    if residuo > 0:
        eventi.append({
            "tipo_evento": "MASSA_VOLUME_AGGIORNATO",
            "entita_tipo": "MASSA",
            "entita_id": massa_id,
            "dati": {"volume_litri": residuo, "esito_id": esito_id, "tipo_esito": dati.tipo},
            "utente_id": utente_id,
        })
        if massa["serbatoio_codice"]:
            eventi.append({
                "tipo_evento": "SERBATOIO_OCCUPATO",
                "entita_tipo": "SERBATOIO",
                "entita_id": massa["serbatoio_codice"],
                "dati": {"massa_id": massa_id, "volume_litri": residuo},
                "utente_id": utente_id,
            })
    else:
        eventi.append({
            "tipo_evento": "MASSA_CHIUSA",
            "entita_tipo": "MASSA",
            "entita_id": massa_id,
            "dati": {"esito_id": esito_id, "tipo_esito": dati.tipo},
            "utente_id": utente_id,
        })
        if massa["serbatoio_codice"]:
            eventi.append({
                "tipo_evento": "SERBATOIO_LIBERATO",
                "entita_tipo": "SERBATOIO",
                "entita_id": massa["serbatoio_codice"],
                "dati": {"massa_id": massa_id, "esito_id": esito_id},
                "utente_id": utente_id,
            })
    return payload, eventi


def _prepara_esito_blend(
    cur: psycopg.Cursor,
    esito_id: str,
    dati: RegistraEsitoRequest,
    utente_id: int,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    origine_ids = list(dict.fromkeys(m.strip().upper() for m in (dati.masse_origine_ids or []) if m.strip()))
    nuovo_codice = (dati.nuovo_codice_lotto or "").strip().upper()
    dest_codice = (dati.serbatoio_destinazione or "").strip().upper()

    masse_map = ricostruisci_masse(cur)
    if nuovo_codice in masse_map:
        raise HTTPException(status_code=409, detail="Nuovo codice massa gia esistente")

    analisi_map = ricostruisci_analisi(cur)
    campionamenti_map = ricostruisci_campionamenti(cur, analisi_map)
    volumi_richiesti = {
        k.strip().upper(): float(v)
        for k, v in (dati.volumi_origine or {}).items()
    }
    origini: list[tuple[dict[str, Any], float, float]] = []
    verifiche_per_massa: dict[str, Any] = {}
    violazioni: list[str] = []

    for mid in origine_ids:
        massa = masse_map.get(mid)
        if not massa:
            raise HTTPException(status_code=404, detail=f"Massa non trovata: {mid}")
        if massa["stato"] == "CHIUSA":
            raise HTTPException(status_code=409, detail=f"Massa gia chiusa: {mid}")
        vol = volumi_richiesti.get(mid, massa["volume_litri"])
        if vol <= 0 or vol > massa["volume_litri"]:
            raise HTTPException(status_code=400, detail=f"Volume non valido per {mid}")
        residuo = round(massa["volume_litri"] - vol, 4)
        esito_chimico = verifica_limiti_chimici(analisi_map, campionamenti_map, massa)
        verifiche_per_massa[mid] = esito_chimico
        if not esito_chimico["conforme"]:
            violazioni.extend(esito_chimico["violazioni"])
        origini.append((massa, vol, residuo))

    serbatoi_liberati = {
        m["serbatoio_codice"]
        for m, _, residuo in origini
        if residuo == 0 and m["serbatoio_codice"]
    }
    serbatoio_dest = ricostruisci_serbatoi(cur).get(dest_codice)
    if not serbatoio_dest or serbatoio_dest["stato"] == "RIMOSSO":
        raise HTTPException(status_code=404, detail="Serbatoio di destinazione non trovato")
    if serbatoio_dest["stato"] != "LIBERO" and dest_codice not in serbatoi_liberati:
        raise HTTPException(status_code=409, detail="Serbatoio di destinazione gia occupato")

    volume_totale = round(sum(vol for _, vol, _ in origini), 4)
    if volume_totale > serbatoio_dest["capacita_litri"]:
        raise HTTPException(status_code=400, detail="Volume totale del blend superiore alla capacita del serbatoio")

    payload: dict[str, Any] = {
        "tipo": "BLEND",
        "masse_coinvolte": origine_ids,
        "nuova_massa_id": nuovo_codice,
        "serbatoio_destinazione": dest_codice,
        "volume_totale_litri": volume_totale,
        "lotto_confezionamento": None,
        "acquirente": None,
        "motivo": None,
        "note": dati.note.strip() if dati.note else None,
        "verifica_chimica": {
            "conforme": len(violazioni) == 0,
            "violazioni": violazioni,
            "per_massa": verifiche_per_massa,
        },
    }
    eventi: list[dict[str, Any]] = [
        {"tipo_evento": "ESITO_REGISTRATO", "entita_tipo": "ESITO", "entita_id": esito_id, "dati": payload, "utente_id": utente_id},
    ]
    for m, _, residuo in origini:
        if residuo > 0:
            eventi.append({
                "tipo_evento": "MASSA_VOLUME_AGGIORNATO",
                "entita_tipo": "MASSA",
                "entita_id": m["id"],
                "dati": {"volume_litri": residuo, "esito_id": esito_id, "tipo_esito": "BLEND", "nuova_massa_id": nuovo_codice},
                "utente_id": utente_id,
            })
            if m["serbatoio_codice"]:
                eventi.append({
                    "tipo_evento": "SERBATOIO_OCCUPATO",
                    "entita_tipo": "SERBATOIO",
                    "entita_id": m["serbatoio_codice"],
                    "dati": {"massa_id": m["id"], "volume_litri": residuo},
                    "utente_id": utente_id,
                })
        else:
            eventi.append({
                "tipo_evento": "MASSA_CHIUSA",
                "entita_tipo": "MASSA",
                "entita_id": m["id"],
                "dati": {"esito_id": esito_id, "tipo_esito": "BLEND", "nuova_massa_id": nuovo_codice},
                "utente_id": utente_id,
            })
            if m["serbatoio_codice"]:
                eventi.append({
                    "tipo_evento": "SERBATOIO_LIBERATO",
                    "entita_tipo": "SERBATOIO",
                    "entita_id": m["serbatoio_codice"],
                    "dati": {"massa_id": m["id"], "esito_id": esito_id},
                    "utente_id": utente_id,
                })

    eventi.extend([
        {
            "tipo_evento": "MASSA_REGISTRATA",
            "entita_tipo": "MASSA",
            "entita_id": nuovo_codice,
            "dati": {
                "tipo": "VINO",
                "colore": dati.colore,
                "vitigno": (dati.vitigno or "").strip(),
                "annata": dati.annata,
                "volume_litri": volume_totale,
                "serbatoio_codice": dest_codice,
                "masse_origine": origine_ids,
                "esito_blend_id": esito_id,
                "note": dati.note.strip() if dati.note else None,
            },
            "utente_id": utente_id,
        },
        {
            "tipo_evento": "SERBATOIO_OCCUPATO",
            "entita_tipo": "SERBATOIO",
            "entita_id": dest_codice,
            "dati": {"massa_id": nuovo_codice, "volume_litri": volume_totale},
            "utente_id": utente_id,
        },
    ])
    return payload, eventi


@router.post("", response_model=EsitoResponse, status_code=201)
def registra_esito(
    dati: RegistraEsitoRequest,
    manager: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    esito_id = f"ESI-{uuid4().hex[:8].upper()}"
    with conn.transaction():
        with conn.cursor() as cur:
            if dati.tipo == "BLEND":
                payload, eventi = _prepara_esito_blend(cur, esito_id, dati, manager["id"])
            else:
                payload, eventi = _prepara_esito_singola_massa(cur, esito_id, dati, manager["id"])
        evento_esito = inserisci_eventi_atomici(conn, eventi)[0]

    return {
        "id": esito_id,
        "registrato_il": evento_esito["avvenuto_il"],
        "utente_id": manager["id"],
        **payload,
    }
