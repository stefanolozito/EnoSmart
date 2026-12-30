import { useState } from "react";
import { aggiungiSerbatoio } from "../api/serbatoi.js";

const MATERIALI_SERBATOIO = [
  "Acciaio Inox",
  "Plastica",
  "Legno",
  "Cemento",
  "Vetroresina",
  "Terracotta",
];

const STATO_INIZIALE = {
  codice: "",
  nome: "",
  capacita_litri: "",
  materiale: MATERIALI_SERBATOIO[0],
  note: "",
};

export default function NuovoSerbatoioForm({ onCreato }) {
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
      const nuovo = await aggiungiSerbatoio({
        codice: form.codice.trim(),
        nome: form.nome.trim(),
        capacita_litri: Number(form.capacita_litri),
        materiale: form.materiale.trim(),
        note: form.note.trim() || null,
      });
      setForm(STATO_INIZIALE);
      setAperto(false);
      onCreato?.(nuovo);
    } catch (err) {
      setErrore(err.message || "Impossibile aggiungere il serbatoio");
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
        <h2 className="panel-title">Aggiungi nuovo serbatoio</h2>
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
              <label htmlFor="serbatoio-codice">Codice</label>
              <input
                id="serbatoio-codice"
                type="text"
                placeholder="Es. S01"
                value={form.codice}
                onChange={(e) => aggiornaCampo("codice", e.target.value)}
                maxLength={64}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="serbatoio-nome">Nome</label>
              <input
                id="serbatoio-nome"
                type="text"
                placeholder="Es. Fermentatore Nord"
                value={form.nome}
                onChange={(e) => aggiornaCampo("nome", e.target.value)}
                maxLength={100}
                required
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="serbatoio-capacita">Capacità (litri)</label>
              <input
                id="serbatoio-capacita"
                type="number"
                min="0.1"
                step="any"
                placeholder="Es. 5000"
                value={form.capacita_litri}
                onChange={(e) => aggiornaCampo("capacita_litri", e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="serbatoio-materiale">Materiale</label>
              <select
                id="serbatoio-materiale"
                value={form.materiale}
                onChange={(e) => aggiornaCampo("materiale", e.target.value)}
                required
              >
                {MATERIALI_SERBATOIO.map((mat) => (
                  <option key={mat} value={mat}>
                    {mat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="serbatoio-note">Note (opzionale)</label>
            <input
              id="serbatoio-note"
              type="text"
              placeholder="Es. Controllo temperatura automatico"
              value={form.note}
              onChange={(e) => aggiornaCampo("note", e.target.value)}
              maxLength={255}
            />
          </div>

          {errore && (
            <p className="form-error" role="alert">
              {errore}
            </p>
          )}

          <button className="btn-primary" type="submit" disabled={caricamento}>
            {caricamento ? "Salvataggio in corso..." : "Aggiungi serbatoio"}
          </button>
        </form>

      )}
    </section>
  );
}