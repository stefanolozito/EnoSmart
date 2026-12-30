from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import verifica_connessione
from app.routes_analisi import router as analisi_router
from app.routes_auth import router as auth_router
from app.routes_esiti import router as esiti_router
from app.routes_lavorazioni import router as lavorazioni_router
from app.routes_masse import router as masse_router
from app.routes_serbatoi import router as serbatoi_router
from app.routes_soglie import router as soglie_router
from app.routes_telemetria import router as telemetria_router
from app.routes_tracciabilita import router as tracciabilita_router

app = FastAPI(title="EnoSmart API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(serbatoi_router)
app.include_router(masse_router)
app.include_router(soglie_router)
app.include_router(telemetria_router)
app.include_router(analisi_router)
app.include_router(lavorazioni_router)
app.include_router(esiti_router)
app.include_router(tracciabilita_router)


@app.get("/health")
def health_check():
    try:
        return {"status": "ok", "database": verifica_connessione()}
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Database non raggiungibile: {exc}",
        )
        