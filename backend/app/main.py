import os
import psycopg
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://enosmart:enosmart_dev@db:5432/enosmart",
)

app = FastAPI(title="EnoSmart API", version="0.1.0")

# middleware per consentire richieste dal frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# apre una connessione con il database e verifica che sia raggiungibile
@app.get("/health")
def health_check():
    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 AS ok")
                row = cur.fetchone()
        return {"status": "ok", "database": bool(row and row["ok"] == 1)}
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Database non raggiungibile: {exc}",
        )

