import { useState } from "react";
import { registraEsito } from "../api/esiti.js";

const TIPI_ESITO = [
  { valore: "CONFEZIONAMENTO", label: "Confezionamento" },
  { valore: "VENDITA_SFUSO", label: "Vendita sfuso" },
  { valore: "BLEND", label: "Blend" },
  { valore: "DISTRUZIONE", label: "Distruzione" },
];

const STATO_INIZIALE = {
  tipo: "CONFEZIONAMENTO",
  massa_id: "",
  masse_origine_ids: [],
  nuovo_codice_lotto: "",
  serbatoio_destinazione: "",
  vitigno: "",
  annata: String(new Date().getFullYear()),
  lotto_confezionamento: "",
  acquirente: "",
  motivo: "",
  note: "",
};

export default function NuovoEsitoForm({ masse = [], serbatoi = [], onCreato }) {
  const [aperto, setAperto] = useState(false);
  const [form, setForm] = useState(STATO_INIZIALE);
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  function aggiornaCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
  }

  function toggleMassaBlend(id) {
    setForm((prev) => {
      const esiste = prev.masse_origine_ids.includes(id);
      const lista = esiste
        ? prev.masse_origine_ids.filter((m) => m !== id)
        : [...prev.masse_origine_ids, id];
      return { ...prev, masse_origine_ids: lista };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    const payload = { tipo: form.tipo, note: form.note.trim() || null };

    if (form.tipo === "BLEND") {
      payload.masse_origine_ids = form.masse_origine_ids;
      payload.nuovo_codice_lotto = form.nuovo_codice_lotto.trim();
      payload.serbatoio_destinazione = form.serbatoio_destinazione;
      payload.vitigno = form.vitigno.trim();
      payload.annata = Number(form.annata);
    } else {
      payload.massa_id = form.massa_id;
      if (form.tipo === "CONFEZIONAMENTO" && form.lotto_confezionamento.trim()) {
        payload.lotto_confezionamento = form.lotto_confezionamento.trim();
      }
      if (form.tipo === "VENDITA_SFUSO" && form.acquirente.trim()) {
        payload.acquirente = form.acquirente.trim();
      }
      if (form.tipo === "DISTRUZIONE") {
        payload.motivo = form.motivo.trim();
      }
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

  const serbatoiOrigineBlend = new Set(
    masse
      .filter((m) => form.masse_origine_ids.includes(m.id))
      .map((m) => m.serbatoio_codice)
  );
  const serbatoiBlend = serbatoi.filter(
    (s) => s.stato === "LIBERO" || serbatoiOrigineBlend.has(s.codice)
  );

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

          {form.tipo_esito === "CONFEZIONAMENTO" && (
            <div className="form-field">
              <label htmlFor="esito-lotto">Lotto confezionamento (opzionale)</label>
              <input
                id="esito-lotto"
                type="text"
                maxLength={64}
                placeholder="Es. CONF-2026-01"
                value={form.lotto_confezionamento}
                onChange={(e) => aggiornaCampo("lotto_confezionamento", e.target.value)}
              />
            </div>
          )}

          {form.tipo_esito === "VENDITA_SFUSO" && (
            <div className="form-field">
              <label htmlFor="esito-acquirente">Acquirente (opzionale)</label>
              <input
                id="esito-acquirente"
                type="text"
                maxLength={120}
                value={form.acquirente}
                onChange={(e) => aggiornaCampo("acquirente", e.target.value)}
              />
            </div>
          )}

          {form.tipo_esito === "DISTRUZIONE" && (
            <div className="form-field">
              <label htmlFor="esito-motivo">Motivo distruzione</label>
              <input
                id="esito-motivo"
                type="text"
                maxLength={255}
                value={form.motivo}
                onChange={(e) => aggiornaCampo("motivo", e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="esito-note">Note (opzionale)</label>
            <input
              id="esito-note"
              type="text"
              maxLength={255}
              value={form.note}
              onChange={(e) => aggiornaCampo("note", e.target.value)}
            />
          </div>

          {errore && <p className="form-error" role="alert">{errore}</p>}

          <button
            className="btn-primary"
            type="submit"
            disabled={
              caricamento ||
              masse.length === 0 ||
              (form.tipo_esito === "BLEND" && masseDestinazione.length === 0)
            }
          >
            {caricamento ? "Registrazione in corso..." : "Registra esito"}
          </button>
        </form>
      )}
    </section>
  );
}
