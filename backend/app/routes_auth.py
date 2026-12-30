import psycopg
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field, field_validator

from app.auth import (
    crea_access_token,
    get_utente_autenticato,
    hash_password,
    richiedi_ruolo,
    verifica_password,
)
from app.db import anonimizza_utenti_scaduti, get_db

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class CreaUtenteRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    nome: str = Field(min_length=1, max_length=100)
    cognome: str = Field(min_length=1, max_length=100)

    @field_validator("password", "nome", "cognome")
    @classmethod
    def non_solo_spazi(cls, valore: str) -> str:
        if not valore.strip():
            raise ValueError("Il campo non puo essere vuoto")
        return valore


class UtenteResponse(BaseModel):
    id: int
    email: str
    nome: str
    cognome: str
    ruolo: str
    attivo: bool
    cambio_password_richiesto: bool = False


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    utente: UtenteResponse


@router.post(
    "/setup-manager",
    response_model=UtenteResponse,
    status_code=status.HTTP_201_CREATED,
)
def setup_manager(
    dati: CreaUtenteRequest,
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM utenti WHERE ruolo = 'MANAGER' LIMIT 1")
            if cur.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Manager iniziale gia registrato",
                )

            try:
                cur.execute(
                    """
                    INSERT INTO utenti (email, password_hash, nome, cognome, ruolo)
                    VALUES (%s, %s, %s, %s, 'MANAGER')
                    RETURNING id, email, nome, cognome, ruolo, attivo, cambio_password_richiesto
                    """,
                    (
                        dati.email.lower(),
                        hash_password(dati.password),
                        dati.nome.strip(),
                        dati.cognome.strip(),
                    ),
                )
            except psycopg.errors.UniqueViolation:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Email gia registrata",
                )

            return cur.fetchone()


@router.post("/login", response_model=TokenResponse)
def login(dati: LoginRequest, conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, email, password_hash, nome, cognome, ruolo, attivo, cambio_password_richiesto "
            "FROM utenti WHERE email = %s",
            (dati.email.lower(),),
        )
        utente = cur.fetchone()

    if not utente or not verifica_password(dati.password, utente["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenziali non valide")
    if not utente["attivo"]:
        raise HTTPException(status_code=403, detail="Account disattivato")

    token = crea_access_token(utente["id"], utente["ruolo"])
    return {"access_token": token, "utente": utente}


@router.get("/me", response_model=UtenteResponse)
def profilo_corrente(utente: dict = Depends(get_utente_autenticato)):
    return utente


@router.post("/enologi", response_model=UtenteResponse, status_code=201)
def crea_enologo(
    dati: CreaUtenteRequest,
    _: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.transaction():
        with conn.cursor() as cur:
            try:
                cur.execute(
                    "INSERT INTO utenti (email, password_hash, nome, cognome, ruolo, cambio_password_richiesto) "
                    "VALUES (%s, %s, %s, %s, 'ENOLOGO', TRUE) "
                    "RETURNING id, email, nome, cognome, ruolo, attivo, cambio_password_richiesto",
                    (
                        dati.email.lower(),
                        hash_password(dati.password),
                        dati.nome.strip(),
                        dati.cognome.strip(),
                    ),
                )
            except psycopg.errors.UniqueViolation:
                raise HTTPException(status_code=409, detail="Email gia registrata")
            return cur.fetchone()


@router.get("/enologi", response_model=list[UtenteResponse])
def lista_enologi(
    _: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    anonimizza_utenti_scaduti(conn, giorni=30)
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, email, nome, cognome, ruolo, attivo, cambio_password_richiesto "
            "FROM utenti WHERE ruolo = 'ENOLOGO' AND anonimizzato_il IS NULL "
            "ORDER BY id ASC"
        )
        return cur.fetchall()


class StatoUtenteRequest(BaseModel):
    attivo: bool


@router.patch("/enologi/{utente_id}/stato", response_model=UtenteResponse)
def aggiorna_stato_enologo(
    utente_id: int,
    dati: StatoUtenteRequest,
    _: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    anonimizza_utenti_scaduti(conn, giorni=30)
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE utenti "
                "SET attivo = %s, "
                "    disattivato_il = CASE WHEN %s THEN NULL ELSE COALESCE(disattivato_il, NOW()) END "
                "WHERE id = %s AND ruolo = 'ENOLOGO' AND anonimizzato_il IS NULL "
                "RETURNING id, email, nome, cognome, ruolo, attivo, cambio_password_richiesto",
                (dati.attivo, dati.attivo, utente_id),
            )
            utente = cur.fetchone()

    if not utente:
        raise HTTPException(status_code=404, detail="Enologo non trovato o gia anonimizzato")
    return utente


@router.post("/gdpr/anonimizza")
def esegui_anonimizzazione_gdpr(
    _: dict = Depends(richiedi_ruolo("MANAGER")),
    conn: psycopg.Connection = Depends(get_db),
):
    anonimizzati = anonimizza_utenti_scaduti(conn, giorni=30)
    return {"utenti_anonimizzati": anonimizzati}


class CambiaPasswordRequest(BaseModel):
    password_attuale: str = Field(min_length=1)
    nuova_password: str = Field(min_length=8)

    @field_validator("nuova_password")
    @classmethod
    def password_non_vuota(cls, valore: str) -> str:
        if not valore.strip():
            raise ValueError("La nuova password non puo essere vuota")
        return valore


@router.post("/cambia-password")
def cambia_password(
    dati: CambiaPasswordRequest,
    utente: dict = Depends(get_utente_autenticato),
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute("SELECT password_hash FROM utenti WHERE id = %s", (utente["id"],))
            riga = cur.fetchone()
            if not riga or not verifica_password(dati.password_attuale, riga["password_hash"]):
                raise HTTPException(status_code=400, detail="Password attuale non corretta")
            if dati.nuova_password == dati.password_attuale:
                raise HTTPException(status_code=400, detail="La nuova password deve essere diversa da quella attuale")
            cur.execute(
                "UPDATE utenti SET password_hash = %s, cambio_password_richiesto = FALSE WHERE id = %s",
                (hash_password(dati.nuova_password), utente["id"]),
            )
    return {"detail": "Password aggiornata con successo"}
