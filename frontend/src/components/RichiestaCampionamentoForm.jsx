import { useState } from "react";
import { richiediCampionamento } from "../api/analisi.js";

export default function RichiestaCampionamentoForm({ masseAttive = [], onCreato }) {
  const [aperto, setAperto] = useState(false);
  const [massaId, setMassaId] = useState("");
  const [note, setNote] = useState("");
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    setCaricamento(true);
    try {
      const nuovo = await richiediCampionamento({
        massa_id: massaId,
        note: note.trim() || null,
      });
      setMassaId("");
      setNote("");
      setAperto(false);
      onCreato?.(nuovo);
    } catch (err) {
      setErrore(err.message || "Impossibile richiedere il campionamento");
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
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="camp-massa">Massa attiva</label>
              <select
                id="camp-massa"
                value={massaId}
                onChange={(e) => setMassaId(e.target.value)}
                required
              >
                <option value="">Seleziona una massa</option>
                {masseAttive.map((m) => (
                  <option key={m.codice_lotto} value={m.codice_lotto}>
                    {m.codice_lotto} - {m.vitigno} ({m.serbatoio_codice || "N/D"})
                  </option>
                ))}
              </select>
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
          </div>

          {masseAttive.length === 0 && (
            <p className="muted-text">Nessuna massa attiva disponibile.</p>
          )}
          {errore && (
            <p className="form-error" role="alert">
              {errore}
            </p>
          )}

          <button
            className="btn-primary"
            type="submit"
            disabled={caricamento || masseAttive.length === 0}
          >
            {caricamento ? "Invio in corso..." : "Richiedi campionamento"}
          </button>
        </form>
      )}
    </section>
  );
}


