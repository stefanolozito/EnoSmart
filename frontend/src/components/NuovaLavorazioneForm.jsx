import { useState } from "react";
import { registraLavorazione } from "../api/lavorazioni.js";

const TIPI_LAVORAZIONE = [
  { valore: "TRAVASO", label: "Travaso" },
  { valore: "FILTRAGGIO", label: "Filtraggio" },
  { valore: "AGGIUNTA_PRODOTTO", label: "Aggiunta prodotto enologico" },
  { valore: "GENERICA", label: "Lavorazione generica" },
];

const UNITA_MISURA_STANDARD = "g/hL";

const STATO_INIZIALE = {
  tipo: "TRAVASO",
  massa_id: "",
  serbatoio_destinazione: "",
  volume_litri: "",
  nuovo_stato_massa: "",
  prodotto: "",
  quantita: "",
  unita_misura: UNITA_MISURA_STANDARD,
  descrizione: "",
  note: "",
};

export default function NuovaLavorazioneForm({
  masse = [],
  serbatoiLiberi = [],
  massaPreselezionata = "",
  onCreata,
}) {
  const [aperto, setAperto] = useState(false);
  const [form, setForm] = useState(() => ({
    ...STATO_INIZIALE,
    massa_id: massaPreselezionata,
  }));
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  const massaSelezionata = masse.find((m) => m.id === form.massa_id) || null;
  const puoCambiareStato =
    form.tipo === "TRAVASO" && massaSelezionata?.stato !== "IN_STOCCAGGIO";

  function aggiornaCampo(campo, valore) {
    setForm((prev) => {
      const next = { ...prev, [campo]: valore };
      if (campo === "massa_id" || campo === "tipo") {
        next.nuovo_stato_massa = "";
      }
      if (campo === "tipo" && valore !== "TRAVASO" && valore !== "FILTRAGGIO") {
        next.serbatoio_destinazione = "";
        next.volume_litri = "";
      }
      return next;
    });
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
      if (form.volume_litri !== "") {
        payload.volume_litri = Number(form.volume_litri);
      }
      if (puoCambiareStato && form.nuovo_stato_massa) {
        payload.nuovo_stato_massa = form.nuovo_stato_massa;
      }
    }
    if (form.tipo === "FILTRAGGIO" && form.serbatoio_destinazione) {
      payload.serbatoio_destinazione = form.serbatoio_destinazione;
      if (form.volume_litri !== "") {
        payload.volume_litri = Number(form.volume_litri);
      }
    }
    if (form.tipo === "AGGIUNTA_PRODOTTO") {
      payload.prodotto = form.prodotto.trim();
      payload.quantita = Number(form.quantita);
      payload.unita_misura = form.unita_misura.trim() || UNITA_MISURA_STANDARD;
    }
    if (form.tipo === "GENERICA") {
      payload.descrizione = form.descrizione.trim();
    }

    setCaricamento(true);
    try {
      const nuova = await registraLavorazione(payload);
      setForm({ ...STATO_INIZIALE, massa_id: massaPreselezionata });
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
                    {m.codice_lotto} - {m.vitigno} ({m.serbatoio_codice || "N/D"} - {m.volume_litri} L)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(form.tipo === "TRAVASO" || form.tipo === "FILTRAGGIO") && (
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="lav-dest">
                  {form.tipo === "TRAVASO"
                    ? "Serbatoio destinazione"
                    : "Serbatoio destinazione (opzionale)"}
                </label>
                <select
                  id="lav-dest"
                  value={form.serbatoio_destinazione}
                  onChange={(e) => aggiornaCampo("serbatoio_destinazione", e.target.value)}
                  required={form.tipo === "TRAVASO"}
                >
                  <option value="">
                    {form.tipo === "TRAVASO"
                      ? "Seleziona serbatoio libero"
                      : "Stesso serbatoio (nessuno spostamento)"}
                  </option>
                  {serbatoiLiberi.map((s) => (
                    <option key={s.codice} value={s.codice}>
                      {s.codice} - {s.nome} ({s.capacita_litri} L)
                    </option>
                  ))}
                </select>
              </div>
              {(form.tipo === "TRAVASO" || form.serbatoio_destinazione) && (
                <div className="form-field">
                  <label htmlFor="lav-vol">Volume da trasferire (litri, opzionale)</label>
                  <input
                    id="lav-vol"
                    type="number"
                    min={0.1}
                    max={massaSelezionata?.volume_litri || undefined}
                    step="any"
                    placeholder={
                      massaSelezionata
                        ? `Vuoto = tutto (${massaSelezionata.volume_litri} L)`
                        : "Vuoto = intero volume massa"
                    }
                    value={form.volume_litri}
                    onChange={(e) => aggiornaCampo("volume_litri", e.target.value)}
                  />
                </div>
              )}
              {puoCambiareStato && (
                <div className="form-field">
                  <label htmlFor="lav-stato">Nuovo stato massa (opzionale)</label>
                  <select
                    id="lav-stato"
                    value={form.nuovo_stato_massa}
                    onChange={(e) => aggiornaCampo("nuovo_stato_massa", e.target.value)}
                  >
                    <option value="">Mantieni stato attuale</option>
                    <option value="IN_STOCCAGGIO">In stoccaggio</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {form.tipo === "AGGIUNTA_PRODOTTO" && (
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="lav-prodotto">Prodotto enologico</label>
                <input
                  id="lav-prodotto"
                  type="text"
                  maxLength={100}
                  value={form.prodotto}
                  onChange={(e) => aggiornaCampo("prodotto", e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="lav-quantita">
                  Quantità ({form.unita_misura.trim() || UNITA_MISURA_STANDARD})
                </label>
                <input
                  id="lav-quantita"
                  type="number"
                  min={0.01}
                  step="any"
                  value={form.quantita}
                  onChange={(e) => aggiornaCampo("quantita", e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="lav-unita">Unità di misura (standard: g/hL)</label>
                <input
                  id="lav-unita"
                  type="text"
                  maxLength={20}
                  placeholder="g/hL"
                  value={form.unita_misura}
                  onChange={(e) => aggiornaCampo("unita_misura", e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {form.tipo === "GENERICA" && (
            <div className="form-field">
              <label htmlFor="lav-desc">Descrizione lavorazione</label>
              <input
                id="lav-desc"
                type="text"
                maxLength={255}
                value={form.descrizione}
                onChange={(e) => aggiornaCampo("descrizione", e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="lav-note">Note (opzionale)</label>
            <input
              id="lav-note"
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