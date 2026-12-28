import { useState } from "react";
import { registraEsito } from "../api/esiti.js";

const TIPI_ESITO = [
  { valore: "CONFEZIONAMENTO", label: "Confezionamento" },
  { valore: "VENDITA_SFUSO", label: "Vendita sfuso" },
  { valore: "BLEND", label: "Blend" },
  { valore: "DISTRUZIONE", label: "Distruzione" },
];

const STATO_INIZIALE = {
  tipo_esito: "CONFEZIONAMENTO",
  massa_id: "",
  massa_destinazione_id: "",
  lotto_confezionamento: "",
  acquirente: "",
  motivo: "",
  note: "",
};

export default function NuovoEsitoForm({ masse = [], onCreato }) {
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
      tipo_esito: form.tipo_esito,
      massa_id: form.massa_id,
      note: form.note.trim() || null,
    };

    if (form.tipo_esito === "BLEND") {
      payload.massa_destinazione_id = form.massa_destinazione_id;
    }
    if (form.tipo_esito === "CONFEZIONAMENTO" && form.lotto_confezionamento.trim()) {
      payload.lotto_confezionamento = form.lotto_confezionamento.trim();
    }
    if (form.tipo_esito === "VENDITA_SFUSO" && form.acquirente.trim()) {
      payload.acquirente = form.acquirente.trim();
    }
    if (form.tipo_esito === "DISTRUZIONE") {
      payload.motivo = form.motivo.trim();
    }

    setCaricamento(true);
    try {
      const nuovo = await registraEsito(payload);
      setForm(STATO_INIZIALE);
      setAperto(false);
      onCreato?.(nuovo);
    } catch (err) {
      setErrore(err.message || "Impossibile registrare l'esito");
    } finally {
      setCaricamento(false);
    }
  }

  const masseDestinazione = masse.filter((m) => m.id !== form.massa_id);

  return (
    <section className="panel-card">
      <div className="panel-header" style={aperto ? undefined : { marginBottom: 0 }}>
        <h2 className="panel-title">Registra esito finale</h2>
        <button className="btn-secondary" type="button" onClick={() => setAperto((p) => !p)}>
          {aperto ? "Chiudi" : "Apri modulo"}
        </button>
      </div>

      {aperto && (
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="esito-tipo">Tipo esito</label>
              <select
                id="esito-tipo"
                value={form.tipo_esito}
                onChange={(e) => aggiornaCampo("tipo_esito", e.target.value)}
              >
                {TIPI_ESITO.map((t) => (
                  <option key={t.valore} value={t.valore}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="esito-massa">Massa attiva</label>
              <select
                id="esito-massa"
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

          {form.tipo_esito === "BLEND" && (
            <div className="form-field">
              <label htmlFor="esito-dest">Massa di destinazione (Blend)</label>
              <select
                id="esito-dest"
                value={form.massa_destinazione_id}
                onChange={(e) => aggiornaCampo("massa_destinazione_id", e.target.value)}
                required
              >
                <option value="">Seleziona massa destinazione</option>
                {masseDestinazione.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.codice_lotto} - {m.vitigno} ({m.serbatoio_codice || "N/D"})
                  </option>
                ))}
              </select>
            </div>
          )}
        </form>
      )}
      
    </section>
  );
}


