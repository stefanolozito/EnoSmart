# EnoSmart

Piattaforma gestionale per cantine vitivinicole e monitoraggio della fermentazione IoT, basata su architettura containerizzata e database ad eventi append-only.

## Stack e servizi

| Servizio | Tecnologia | Porta predefinita |
|---|---|---|
| `db` | PostgreSQL 16 (event store append-only + `utenti`) | `5432` |
| `backend` | FastAPI + `psycopg` (JWT, bcrypt, export PDF) | `8000` |
| `frontend` | React 18 + Vite + Recharts | `5173` |

## Prerequisiti

- **Docker** e **Docker Compose** (Docker Desktop su Windows/macOS oppure Docker Engine + plugin `docker compose` su server Linux).
- **Git** per scaricare il repository.

## Avvio rapido su PC o server locale

### 1. Clonazione e configurazione ambiente

```bash
git clone <url-del-repository>
cd EnoSmart
```

Crea il file `.env` copiando il modello di esempio:

- **Linux / macOS**:
  ```bash
  cp .env.example .env
  ```
- **Windows (PowerShell)**:
  ```powershell
  Copy-Item .env.example .env
  ```

Apri `.env` e imposta almeno una chiave segreta casuale per `JWT_SECRET` (e, su un server locale condiviso, una password sicura per `POSTGRES_PASSWORD` allineata a `DATABASE_URL`). Lascia `VITE_API_URL=` vuoto per consentire il rilevamento automatico dell'host sia in locale sia da altri dispositivi in LAN.

### 2. Avvio dei container

```bash
docker compose up -d --build
```

Al primo avvio PostgreSQL inizializza automaticamente lo schema definito in `db/init/01_schema.sql`.

Servizi disponibili:
- Applicazione web: `http://localhost:5173`
- Documentazione API (Swagger): `http://localhost:8000/docs`
- Verifica stato backend e database: `http://localhost:8000/health`

### 3. Creazione dell'account Manager iniziale

Al primo avvio il database non contiene utenti. Crea l'account `MANAGER` una sola volta tramite `POST /auth/setup-manager` da Swagger (`http://localhost:8000/docs`) oppure da terminale:

```bash
curl -X POST http://localhost:8000/auth/setup-manager \
  -H "Content-Type: application/json" \
  -d '{
    "email": "manager@cantina.it",
    "password": "PasswordSicura123",
    "nome": "Mario",
    "cognome": "Rossi"
  }'
```

Dopo l'accesso dall'interfaccia web (`http://localhost:5173`), il Manager può creare e gestire gli account `ENOLOGO` dal menu **Area personale -> Gestione Enologi**.

## Accesso da rete locale (server LAN, smartphone, tablet)

Per accedere da altri dispositivi collegati alla stessa rete del PC o server:

1. Assicurati che in `.env` la variabile `VITE_API_URL` sia vuota (il frontend risolve automaticamente l'indirizzo IP del server e il backend accetta via CORS gli indirizzi delle reti private).
2. Individua l'indirizzo IPv4 locale della macchina host (`ipconfig` su Windows, `hostname -I` su Linux).
3. Apri dal browser del dispositivo client:
   ```text
   http://<IP-DEL-SERVER>:5173
   ```
4. Verifica che il firewall dell'host consenta il traffico TCP in ingresso sulle porte `5173` (frontend) e `8000` (backend) nella rete privata.

## Simulatore telemetria IoT (opzionale)

Dopo aver creato almeno un serbatoio (es. `S01`), una massa al suo interno e le relative soglie, puoi popolare i grafici cinetici o testare il monitoraggio live:

- **Generazione storico (2.400 letture)**:
  ```bash
  docker compose exec backend python -m app.simula_telemetria S01
  ```
- **Invio in tempo reale (1 lettura al secondo per 60s)**:
  ```bash
  docker compose exec backend python -m app.simula_telemetria S01 --live
  ```

## Gestione e comandi utili

- Visualizzare lo stato dei servizi: `docker compose ps`
- Consultare i log in tempo reale: `docker compose logs -f`
- Fermare i container mantenendo i dati: `docker compose down`
- Fermare i container e **azzerare completamente il database**: `docker compose down -v`
