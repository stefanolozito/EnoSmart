import { useState } from "react";
import { configuraSoglie } from "../api/soglie.js";

const STATO_INIZIALE = {
  massa_id: "",
  temperatura_min: "",
  temperatura_max: "",
  densita_min: "",
  densita_max: "",
};

export default function SoglieForm({ masse = [], onSalvate }) {
  const [aperto, setAperto] = useState(false);
  const [form, setForm] = useState(STATO_INIZIALE);
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  function aggiornaCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    const tMin = Number(form.temperatura_min);
    const tMax = Number(form.temperatura_max);
    const dMin = Number(form.densita_min);
    const dMax = Number(form.densita_max);
    if (tMin >= tMax) return setErrore("Temperatura minima deve essere inferiore alla massima");
    if (dMin >= dMax) return setErrore("Densita minima deve essere inferiore alla massima");

    setCaricamento(true);
    try {
      const salvate = await configuraSoglie({
        massa_id: form.massa_id,
        temperatura_min: tMin,
        temperatura_max: tMax,
        densita_min: dMin,
        densita_max: dMax,
      });
      setForm(STATO_INIZIALE);
      setAperto(false);
      onSalvate?.(salvate);
    } catch (err) {
      setErrore(err.message || "Impossibile salvare le soglie");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="panel-card">
      <div className="panel-header" style={aperto ? undefined : { marginBottom: 0 }}>
        <h2 className="panel-title">Configura soglie di fermentazione</h2>
        <button className="btn-secondary" type="button" onClick={() => setAperto((p) => !p)}>
          {aperto ? "Chiudi" : "Apri modulo"}
        </button>
      </div>
      {aperto && (
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="soglie-massa">Massa / Serbatoio</label>
            <select
              id="soglie-massa"
              value={form.massa_id}
              onChange={(e) => aggiornaCampo("massa_id", e.target.value)}
              required
            >
              <option value="">Seleziona una massa</option>
              {masse.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.codice_lotto} - {m.vitigno} ({m.serbatoio_codice || "N/D"})
                </option>
              ))}
            </select>
          </div>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="soglie-tmin">Temperatura min (°C)</label>
              <input id="soglie-tmin" type="number" step="0.1" value={form.temperatura_min} onChange={(e) => aggiornaCampo("temperatura_min", e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="soglie-tmax">Temperatura max (°C)</label>
              <input id="soglie-tmax" type="number" step="0.1" value={form.temperatura_max} onChange={(e) => aggiornaCampo("temperatura_max", e.target.value)} required />
            </div>
          </div>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="soglie-dmin">Densita min (g/cm3)</label>
              <input id="soglie-dmin" type="number" step="0.001" value={form.densita_min} onChange={(e) => aggiornaCampo("densita_min", e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="soglie-dmax">Densita max (g/cm3)</label>
              <input id="soglie-dmax" type="number" step="0.001" value={form.densita_max} onChange={(e) => aggiornaCampo("densita_max", e.target.value)} required />
            </div>
          </div>
          {masse.length === 0 && (
            <p className="muted-text">Nessuna massa attiva disponibile.</p>
          )}
          {errore && <p className="form-error" role="alert">{errore}</p>}
          <button
            className="btn-primary"
            type="submit"
            disabled={caricamento || masse.length === 0}
          >
            {caricamento ? "Salvataggio in corso..." : "Salva soglie"}
          </button>
        </form>
      )}
    </section>
  );
}
