from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt
import psycopg
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings
from app.db import get_db

bearer_scheme = HTTPBearer()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verifica_password(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def crea_access_token(utente_id: int, ruolo: str) -> str:
    adesso = datetime.now(timezone.utc)
    payload = {
        "sub": str(utente_id),
        "ruolo": ruolo,
        "iat": adesso,
        "exp": adesso + timedelta(minutes=settings.jwt_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decodifica_access_token(token: str) -> dict[str, Any]:
    try:
        return jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token scaduto",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token non valido",
        )


def get_utente_autenticato(
    credenziali: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    conn: psycopg.Connection = Depends(get_db),
) -> dict[str, Any]:
    payload = decodifica_access_token(credenziali.credentials)
    try:
        utente_id = int(payload["sub"])
    except (KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token non valido",
        )

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, email, nome, cognome, ruolo, attivo, cambio_password_richiesto
            FROM utenti
            WHERE id = %s
            """,
            (utente_id,),
        )
        utente = cur.fetchone()

    if not utente or not utente["attivo"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utente non trovato o disattivato",
        )

    return utente


def get_utente_corrente(
    utente: dict[str, Any] = Depends(get_utente_autenticato),
) -> dict[str, Any]:
    if utente.get("cambio_password_richiesto"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cambio password obbligatorio prima di accedere al sistema",
        )
    return utente


def richiedi_ruolo(*ruoli_ammessi: str):
    def _verifica(
        utente: dict[str, Any] = Depends(get_utente_corrente),
    ) -> dict[str, Any]:
        if utente["ruolo"] not in ruoli_ammessi:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Permessi insufficienti per questa operazione",
            )
        return utente

    return _verifica
