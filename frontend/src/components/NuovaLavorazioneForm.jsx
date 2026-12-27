import { useState } from "react";
import { registraLavorazione } from "../api/lavorazioni.js";

const TIPI_LAVORAZIONE = [
  { valore: "TRAVASO", label: "Travaso" },
  { valore: "FILTRAGGIO", label: "Filtraggio" },
  { valore: "PRODOTTO_ENOLOGICO", label: "Aggiunta prodotto enologico" },
  { valore: "GENERICA", label: "Lavorazione generica" },
];

const STATO_INIZIALE = {
  tipo: "TRAVASO",
  massa_id: "",
  serbatoio_destinazione: "",
  volume_litri: "",
  prodotto_enologico: "",
  dosaggio: "",
  note: "",
};

export default function NuovaLavorazioneForm({ masse = [], serbatoiLiberi = [], onCreata }) {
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
    const payload = {
      tipo: form.tipo,
      massa_id: form.massa_id,
      note: form.note.trim() || null,
    };

    if (form.tipo === "TRAVASO") {
      payload.serbatoio_destinazione = form.serbatoio_destinazione;
      payload.volume_litri = Number(form.volume_litri);
    }
    if (form.tipo === "PRODOTTO_ENOLOGICO") {
      payload.prodotto_enologico = form.prodotto_enologico.trim();
      payload.dosaggio = form.dosaggio.trim();
    }

    setCaricamento(true);
    try {
      const nuova = await registraLavorazione(payload);
      setForm(STATO_INIZIALE);
      setAperto(false);
      onCreata?.(nuova);
    } catch (err) {
      setErrore(err.message || "Impossibile registrare la lavorazione");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="panel-card">
      <div className="panel-header" style={aperto ? undefined : { marginBottom: 0 }}>
        <h2 className="panel-title">Registra nuova lavorazione</h2>
        <button className="btn-secondary" type="button" onClick={() => setAperto((p) => !p)}>
          {aperto ? "Chiudi" : "Apri modulo"}
        </button>
      </div>

      {aperto && (
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="lav-tipo">Tipo lavorazione</label>
              <select
                id="lav-tipo"
                value={form.tipo}
                onChange={(e) => aggiornaCampo("tipo", e.target.value)}
              >
                {TIPI_LAVORAZIONE.map((t) => (
                  <option key={t.valore} value={t.valore}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="lav-massa">Massa attiva</label>
              <select
                id="lav-massa"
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
          </div>

          {form.tipo === "TRAVASO" && (
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="lav-dest">Serbatoio destinazione</label>
                <select
                  id="lav-dest"
                  value={form.serbatoio_destinazione}
                  onChange={(e) => aggiornaCampo("serbatoio_destinazione", e.target.value)}
                  required
                >
                  <option value="">Seleziona serbatoio libero</option>
                  {serbatoiLiberi.map((s) => (
                    <option key={s.codice} value={s.codice}>
                      {s.codice} - {s.nome} ({s.capacita_litri} L)
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="lav-vol">Volume travaso (litri)</label>
                <input
                  id="lav-vol"
                  type="number"
                  min={0.1}
                  step="any"
                  value={form.volume_litri}
                  onChange={(e) => aggiornaCampo("volume_litri", e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {form.tipo === "PRODOTTO_ENOLOGICO" && (
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="lav-prodotto">Prodotto enologico</label>
                <input
                  id="lav-prodotto"
                  type="text"
                  maxLength={100}
                  value={form.prodotto_enologico}
                  onChange={(e) => aggiornaCampo("prodotto_enologico", e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="lav-dosaggio">Dosaggio</label>
                <input
                  id="lav-dosaggio"
                  type="text"
                  maxLength={64}
                  placeholder="Es. 5 g/hL"
                  value={form.dosaggio}
                  onChange={(e) => aggiornaCampo("dosaggio", e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="form-field">
            <label htmlFor="lav-note">
              {form.tipo === "GENERICA" ? "Descrizione lavorazione" : "Note (opzionale)"}
            </label>
            <input
              id="lav-note"
              type="text"
              maxLength={255}
              value={form.note}
              onChange={(e) => aggiornaCampo("note", e.target.value)}
              required={form.tipo === "GENERICA"}
            />
          </div>

          {errore && <p className="form-error" role="alert">{errore}</p>}

          <button
            className="btn-primary"
            type="submit"
            disabled={
              caricamento ||
              masse.length === 0 ||
              (form.tipo === "TRAVASO" && serbatoiLiberi.length === 0)
            }
          >
            {caricamento ? "Registrazione in corso..." : "Registra lavorazione"}
          </button>
        </form>
      )}
    </section>
  );
}
