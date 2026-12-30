import { useState } from "react";
import { richiediCampionamento } from "../api/analisi.js";

const ETICHETTE_COLORE = {
  ROSSO: "Rosso",
  BIANCO: "Bianco",
  ROSATO: "Rosato",
};

function coloreMassa(massa) {
  const c = (massa?.colore || "ROSSO").toUpperCase();
  return ETICHETTE_COLORE[c] ? c : "ROSSO";
}

export default function RichiestaCampionamentoForm({ masseAttive = [], onCreato }) {
  const [aperto, setAperto] = useState(false);
  const [selezionate, setSelezionate] = useState([]);
  const [note, setNote] = useState("");
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  const tutteSelezionate =
    masseAttive.length > 0 && selezionate.length === masseAttive.length;

  function toggleMassa(codice) {
    setSelezionate((prev) =>
      prev.includes(codice) ? prev.filter((id) => id !== codice) : [...prev, codice]
    );
  }

  function toggleTutte() {
    setSelezionate(tutteSelezionate ? [] : masseAttive.map((m) => m.codice_lotto));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (selezionate.length === 0) {
      setErrore("Seleziona almeno una massa.");
      return;
    }
    setErrore("");
    setCaricamento(true);
    try {
      const notaPulita = note.trim() || null;
      const risultati = await Promise.allSettled(
        selezionate.map((massa_id) =>
          richiediCampionamento({ massa_id, note: notaPulita })
        )
      );
      const fallite = [];
      risultati.forEach((res, idx) => {
        if (res.status === "rejected") {
          fallite.push({
            id: selezionate[idx],
            motivo: res.reason?.message || "Errore",
          });
        }
      });

      if (fallite.length < selezionate.length) {
        onCreato?.();
      }
      if (fallite.length === 0) {
        setSelezionate([]);
        setNote("");
        setAperto(false);
      } else {
        setSelezionate(fallite.map((f) => f.id));
        setErrore(
          `Richieste non riuscite: ${fallite.map((f) => `${f.id} (${f.motivo})`).join(", ")}`
        );
      }
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="panel-card">
      <div
        className="panel-header"
        style={aperto ? undefined : { marginBottom: 0 }}
      >
        <h2 className="panel-title">Richiedi campionamento</h2>
        <button
          className="btn-secondary"
          type="button"
          aria-expanded={aperto}
          onClick={() => setAperto((prev) => !prev)}
        >
          {aperto ? "Chiudi" : "Apri modulo"}
        </button>
      </div>

      {aperto && (
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <div className="panel-header" style={{ marginBottom: "0.35rem" }}>
              <label>Masse attive ({selezionate.length} selezionate)</label>
              {masseAttive.length > 1 && (
                <button className="btn-secondary" type="button" onClick={toggleTutte}>
                  {tutteSelezionate ? "Deseleziona tutte" : "Seleziona tutte"}
                </button>
              )}
            </div>
            {masseAttive.length === 0 ? (
              <p className="muted-text">Nessuna massa attiva disponibile.</p>
            ) : (
              <div className="checkbox-list">
                {masseAttive.map((m) => {
                  const colore = coloreMassa(m);
                  const checked = selezionate.includes(m.codice_lotto);
                  return (
                    <label key={m.codice_lotto} className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMassa(m.codice_lotto)}
                      />
                      <strong>{m.codice_lotto}</strong>
                      <span>
                        {m.vitigno} ({m.annata})
                      </span>
                      <span className="wine-badge">
                        <span className={`wine-dot wine-dot-${colore.toLowerCase()}`} />
                        {ETICHETTE_COLORE[colore]}
                      </span>
                      <span className="muted-text">
                        Serbatoio: {m.serbatoio_codice || "N/D"}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="camp-note">Note (opzionale)</label>
            <input
              id="camp-note"
              type="text"
              maxLength={255}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Es. Controllo fine fermentazione"
            />
          </div>

          {errore && (
            <p className="form-error" role="alert">
              {errore}
            </p>
          )}

          <button
            className="btn-primary"
            type="submit"
            disabled={caricamento || selezionate.length === 0}
          >
            {caricamento
              ? "Invio in corso..."
              : selezionate.length > 1
                ? `Richiedi ${selezionate.length} campionamenti`
                : "Richiedi campionamento"}
          </button>
        </form>
      )}
    </section>
  );
}


