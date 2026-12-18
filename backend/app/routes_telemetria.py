from datetime import datetime
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/telemetria", tags=["telemetria"])


class LetturaTelemetriaRequest(BaseModel):
    temperatura: float = Field(ge=-50.0, le=100.0)
    densita: float = Field(ge=0.8000, le=1.5000)
    rilevato_il: datetime | None = None


class TelemetriaResponse(BaseModel):
    id: int
    serbatoio_id: str
    massa_id: str | None = None
    rilevato_il: datetime
    temperatura: float
    densita: float
    fuori_soglia: bool
    dettaglio_allarme: dict[str, Any] | None = None


def valuta_fuori_soglia(
    temperatura: float,
    densita: float,
    soglia: dict[str, Any] | None,
) -> tuple[bool, dict[str, Any] | None]:
    if not soglia:
        return False, None

    anomalie: list[str] = []
    if temperatura < soglia["temp_min"]:
        anomalie.append(f"Temperatura sotto soglia minima ({soglia['temp_min']} C)")
    elif temperatura > soglia["temp_max"]:
        anomalie.append(f"Temperatura sopra soglia massima ({soglia['temp_max']} C)")

    if densita < soglia["densita_min"]:
        anomalie.append(f"Densita sotto soglia minima ({soglia['densita_min']})")
    elif densita > soglia["densita_max"]:
        anomalie.append(f"Densita sopra soglia massima ({soglia['densita_max']})")

    if not anomalie:
        return False, None

    return True, {
        "anomalie": anomalie,
        "temp_min": soglia["temp_min"],
        "temp_max": soglia["temp_max"],
        "densita_min": soglia["densita_min"],
        "densita_max": soglia["densita_max"],
    }
