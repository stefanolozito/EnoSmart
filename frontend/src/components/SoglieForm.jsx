import { useState } from "react";
import { configuraSoglie } from "../api/soglie.js";

const STATO_INIZIALE = {
  serbatoio_codice: "",
  temp_min: "",
  temp_max: "",
  densita_min: "",
  densita_max: "",
  note: "",
};

export default function SoglieForm({ serbatoi = [], onSalvate }) {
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

    const tMin = Number(form.temp_min);
    const tMax = Number(form.temp_max);
    const dMin = Number(form.densita_min);
    const dMax = Number(form.densita_max);

    if (tMin >= tMax) return setErrore("Temperatura minima deve essere inferiore alla massima");
    if (dMin >= dMax) return setErrore("Densita minima deve essere inferiore alla massima");

    setCaricamento(true);
    try {
      const salvate = await configuraSoglie(form.serbatoio_codice, {
        temp_min: tMin,
        temp_max: tMax,
        densita_min: dMin,
        densita_max: dMax,
        note: form.note.trim() || null,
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
            <label htmlFor="soglie-serbatoio">Serbatoio</label>
            <select
              id="soglie-serbatoio"
              value={form.serbatoio_codice}
              onChange={(e) => aggiornaCampo("serbatoio_codice", e.target.value)}
              required
            >
              <option value="">Seleziona un serbatoio</option>
              {serbatoi.map((s) => (
                <option key={s.codice} value={s.codice}>
                  {s.codice} - {s.nome}
                  {s.massa_corrente_id ? ` (Massa: ${s.massa_corrente_id})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="soglie-tmin">Temperatura min (°C)</label>
              <input
                id="soglie-tmin"
                type="number"
                min={-10}
                max={60}
                step="0.1"
                value={form.temp_min}
                onChange={(e) => aggiornaCampo("temp_min", e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="soglie-tmax">Temperatura max (°C)</label>
              <input
                id="soglie-tmax"
                type="number"
                min={-10}
                max={60}
                step="0.1"
                value={form.temp_max}
                onChange={(e) => aggiornaCampo("temp_max", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="soglie-dmin">Densita min (0.90 - 1.30)</label>
              <input
                id="soglie-dmin"
                type="number"
                min={0.9}
                max={1.3}
                step="0.0001"
                value={form.densita_min}
                onChange={(e) => aggiornaCampo("densita_min", e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="soglie-dmax">Densita max (0.90 - 1.30)</label>
              <input
                id="soglie-dmax"
                type="number"
                min={0.9}
                max={1.3}
                step="0.0001"
                value={form.densita_max}
                onChange={(e) => aggiornaCampo("densita_max", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="soglie-note">Note (opzionale)</label>
            <input
              id="soglie-note"
              type="text"
              maxLength={255}
              value={form.note}
              onChange={(e) => aggiornaCampo("note", e.target.value)}
            />
          </div>

          {serbatoi.length === 0 && (
            <p className="muted-text">Nessun serbatoio attivo disponibile.</p>
          )}
          {errore && <p className="form-error" role="alert">{errore}</p>}

          <button
            className="btn-primary"
            type="submit"
            disabled={caricamento || serbatoi.length === 0}
          >
            {caricamento ? "Salvataggio in corso..." : "Salva soglie"}
          </button>
        </form>
      )}
    </section>
  );
}
