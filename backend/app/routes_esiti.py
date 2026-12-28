from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, model_validator

router = APIRouter(prefix="/esiti", tags=["esiti"])

TIPI_EVENTO_ESITO = ("ESITO_REGISTRATO",)
TipoEsito = Literal["BLEND", "CONFEZIONAMENTO", "VENDITA_SFUSO", "DISTRUZIONE"]

LIMITI_CHIMICI_QUALITA: dict[str, dict[str, float]] = {
    "grado_alcolico": {"min": 8.5, "max": 16.0},
    "acidita_totale": {"min": 3.5, "max": 15.0},
    "acidita_volatile": {"max": 1.2},
    "ph": {"min": 2.8, "max": 4.0},
    "so2_totale": {"max": 200.0},
    "so2_libera": {"max": 60.0},
}


class RegistraEsitoRequest(BaseModel):
    tipo: TipoEsito
    massa_id: str | None = Field(default=None, max_length=64)
    masse_origine_ids: list[str] | None = None
    nuovo_codice_lotto: str | None = Field(default=None, max_length=64)
    serbatoio_destinazione: str | None = Field(default=None, max_length=64)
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
