import { useState } from "react";
import { registraMassa } from "../api/masse.js";

const STATO_INIZIALE = {
  codice_lotto: "",
  tipo: "MOSTO",
  colore: "ROSSO",
  vitigno: "",
  annata: String(new Date().getFullYear()),
  volume_litri: "",
  serbatoio_codice: "",
  note: "",
};

export default function NuovaMassaForm({ serbatoiLiberi = [], onCreata }) {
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
    setCaricamento(true);
    try {
      const nuova = await registraMassa({
        codice_lotto: form.codice_lotto.trim(),
        tipo: form.tipo,
        colore: form.colore,
        vitigno: form.vitigno.trim(),
        annata: Number(form.annata),
        volume_litri: Number(form.volume_litri),
        serbatoio_codice: form.serbatoio_codice,
        note: form.note.trim() || null,
      });
      setForm(STATO_INIZIALE);
      setAperto(false);
      onCreata?.(nuova);
    } catch (err) {
      setErrore(err.message || "Impossibile registrare la massa");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="panel-card">
      <div className="panel-header" style={aperto ? undefined : { marginBottom: 0 }}>
        <h2 className="panel-title">Registra nuova massa</h2>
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
              <label htmlFor="massa-lotto">Codice lotto</label>
              <input
                id="massa-lotto"
                type="text"
                value={form.codice_lotto}
                onChange={(e) => aggiornaCampo("codice_lotto", e.target.value)}
                maxLength={64}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="massa-tipo">Tipo massa</label>
              <select
                id="massa-tipo"
                value={form.tipo}
                onChange={(e) => aggiornaCampo("tipo", e.target.value)}
              >
                <option value="MOSTO">Mosto da fermentare</option>
                <option value="VINO">Vino da stoccare</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="massa-colore">Colore vino</label>
              <select
                id="massa-colore"
                value={form.colore}
                onChange={(e) => aggiornaCampo("colore", e.target.value)}
              >
                <option value="ROSSO">Rosso</option>
                <option value="BIANCO">Bianco</option>
                <option value="ROSATO">Rosato</option>
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="massa-vitigno">Vitigno</label>
              <input
                id="massa-vitigno"
                type="text"
                value={form.vitigno}
                onChange={(e) => aggiornaCampo("vitigno", e.target.value)}
                maxLength={100}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="massa-annata">Annata</label>
              <input
                id="massa-annata"
                type="number"
                min={1900}
                max={2100}
                value={form.annata}
                onChange={(e) => aggiornaCampo("annata", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="massa-serbatoio">Serbatoio libero</label>
              <select
                id="massa-serbatoio"
                value={form.serbatoio_codice}
                onChange={(e) => aggiornaCampo("serbatoio_codice", e.target.value)}
                required
              >
                <option value="">Seleziona un serbatoio</option>
                {serbatoiLiberi.map((s) => (
                  <option key={s.codice} value={s.codice}>
                    {s.codice} - {s.nome} ({s.capacita_litri} L)
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="massa-volume">Volume (litri)</label>
              <input
                id="massa-volume"
                type="number"
                min={0.1}
                step="any"
                value={form.volume_litri}
                onChange={(e) => aggiornaCampo("volume_litri", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="massa-note">Note (opzionale)</label>
            <input
              id="massa-note"
              type="text"
              value={form.note}
              onChange={(e) => aggiornaCampo("note", e.target.value)}
              maxLength={255}
            />
          </div>

          {serbatoiLiberi.length === 0 && (
            <p className="muted-text">Nessun serbatoio libero disponibile.</p>
          )}
          {errore && (
            <p className="form-error" role="alert">
              {errore}
            </p>
          )}

          <button
            className="btn-primary"
            type="submit"
            disabled={caricamento || serbatoiLiberi.length === 0}
          >
            {caricamento ? "Registrazione in corso..." : "Registra massa"}
          </button>
        </form>
      )}
    </section>
  );
}
