import psycopg
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field

from app.auth import hash_password
from app.db import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class CreaUtenteRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    nome: str = Field(min_length=1, max_length=100)
    cognome: str = Field(min_length=1, max_length=100)


class UtenteResponse(BaseModel):
    id: int
    email: str
    nome: str
    cognome: str
    ruolo: str
    attivo: bool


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
                    RETURNING id, email, nome, cognome, ruolo, attivo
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
