from fastapi import APIRouter
from pydantic import BaseModel, EmailStr, Field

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
