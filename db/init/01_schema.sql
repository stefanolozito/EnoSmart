CREATE TABLE IF NOT EXISTS utenti (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    cognome VARCHAR(100) NOT NULL,
    ruolo VARCHAR(20) NOT NULL CHECK (ruolo IN ('MANAGER', 'ENOLOGO')),
    attivo BOOLEAN NOT NULL DEFAULT TRUE,
    cambio_password_richiesto BOOLEAN NOT NULL DEFAULT FALSE,
    creato_il TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    disattivato_il TIMESTAMPTZ,
    anonimizzato_il TIMESTAMPTZ,
    CONSTRAINT chk_utenti_disattivazione CHECK (
        (attivo = TRUE AND disattivato_il IS NULL AND anonimizzato_il IS NULL)
        OR (attivo = FALSE)
    )
);

CREATE INDEX IF NOT EXISTS idx_utenti_ruolo_attivo
    ON utenti (ruolo, attivo);

CREATE INDEX IF NOT EXISTS idx_utenti_gdpr_scadenza
    ON utenti (disattivato_il)
    WHERE attivo = FALSE AND anonimizzato_il IS NULL AND disattivato_il IS NOT NULL;

CREATE TABLE IF NOT EXISTS eventi_cantina (
    id BIGSERIAL PRIMARY KEY,
    tipo_evento VARCHAR(80) NOT NULL,
    entita_tipo VARCHAR(40) NOT NULL,
    entita_id VARCHAR(64) NOT NULL,
    gruppo_operazione UUID,
    utente_id BIGINT REFERENCES utenti(id),
    avvenuto_il TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    dati JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_eventi_cantina_entita
    ON eventi_cantina (entita_tipo, entita_id, id);

CREATE INDEX IF NOT EXISTS idx_eventi_cantina_tipo_data
    ON eventi_cantina (tipo_evento, avvenuto_il DESC);

CREATE INDEX IF NOT EXISTS idx_eventi_cantina_gruppo
    ON eventi_cantina (gruppo_operazione)
    WHERE gruppo_operazione IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_eventi_cantina_dati_gin
    ON eventi_cantina USING GIN (dati jsonb_path_ops);

CREATE TABLE IF NOT EXISTS eventi_telemetria (
    id BIGSERIAL PRIMARY KEY,
    serbatoio_id VARCHAR(64) NOT NULL,
    massa_id VARCHAR(64),
    rilevato_il TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    temperatura NUMERIC(5, 2) NOT NULL,
    densita NUMERIC(8, 4) NOT NULL,
    fuori_soglia BOOLEAN NOT NULL DEFAULT FALSE,
    dettaglio_allarme JSONB
);

CREATE INDEX IF NOT EXISTS idx_telemetria_serbatoio_tempo
    ON eventi_telemetria (serbatoio_id, rilevato_il DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_telemetria_massa_tempo
    ON eventi_telemetria (massa_id, rilevato_il DESC, id DESC)
    WHERE massa_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_telemetria_allarmi
    ON eventi_telemetria (serbatoio_id, rilevato_il DESC)
    WHERE fuori_soglia = TRUE;

-- Garantisce l'immutabilita append-only sugli eventi anche a livello database
CREATE OR REPLACE FUNCTION impedisci_modifica_eventi()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Tabella % append-only: operazione % non consentita', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_eventi_cantina_append_only ON eventi_cantina;
CREATE TRIGGER trg_eventi_cantina_append_only
    BEFORE UPDATE OR DELETE ON eventi_cantina
    FOR EACH ROW
    EXECUTE FUNCTION impedisci_modifica_eventi();

DROP TRIGGER IF EXISTS trg_eventi_telemetria_append_only ON eventi_telemetria;
CREATE TRIGGER trg_eventi_telemetria_append_only
    BEFORE UPDATE OR DELETE ON eventi_telemetria
    FOR EACH ROW
    EXECUTE FUNCTION impedisci_modifica_eventi();
