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
  volume_litri: "",
  masse_origine_ids: [],
  volumi_origine: {},
  nuovo_codice_lotto: "",
  serbatoio_destinazione: "",
  colore: "ROSSO",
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

  const massaSelezionata = masse.find((m) => m.id === form.massa_id) || null;

  function calcolaSerbatoiBlend(ids, volumi) {
    const liberati = new Set(
      masse
        .filter((m) => {
          if (!ids.includes(m.id)) return false;
          const v = volumi[m.id];
          return v === undefined || v === "" || Number(v) >= m.volume_litri;
        })
        .map((m) => m.serbatoio_codice)
    );
    return serbatoi.filter((s) => s.stato === "LIBERO" || liberati.has(s.codice));
  }

  function aggiornaCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
  }

  function toggleMassaBlend(id) {
    setForm((prev) => {
      const esiste = prev.masse_origine_ids.includes(id);
      const lista = esiste
        ? prev.masse_origine_ids.filter((m) => m !== id)
        : [...prev.masse_origine_ids, id];
      const volumi = { ...prev.volumi_origine };
      if (esiste) delete volumi[id];
      const validi = calcolaSerbatoiBlend(lista, volumi);
      const destValido = validi.some((s) => s.codice === prev.serbatoio_destinazione);
      return {
        ...prev,
        masse_origine_ids: lista,
        volumi_origine: volumi,
        serbatoio_destinazione: destValido ? prev.serbatoio_destinazione : "",
      };
    });
  }

  function aggiornaVolumeBlend(id, valore) {
    setForm((prev) => {
      const volumi = { ...prev.volumi_origine, [id]: valore };
      const validi = calcolaSerbatoiBlend(prev.masse_origine_ids, volumi);
      const destValido = validi.some((s) => s.codice === prev.serbatoio_destinazione);
      return {
        ...prev,
        volumi_origine: volumi,
        serbatoio_destinazione: destValido ? prev.serbatoio_destinazione : "",
      };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    const payload = { tipo: form.tipo, note: form.note.trim() || null };

    if (form.tipo === "BLEND") {
      payload.masse_origine_ids = form.masse_origine_ids;
      const volumiPayload = {};
      for (const id of form.masse_origine_ids) {
        if (form.volumi_origine[id] !== undefined && form.volumi_origine[id] !== "") {
          volumiPayload[id] = Number(form.volumi_origine[id]);
        }
      }
      if (Object.keys(volumiPayload).length > 0) {
        payload.volumi_origine = volumiPayload;
      }
      payload.nuovo_codice_lotto = form.nuovo_codice_lotto.trim();
      payload.serbatoio_destinazione = form.serbatoio_destinazione;
      payload.colore = form.colore;
      payload.vitigno = form.vitigno.trim();
      payload.annata = Number(form.annata);
    } else {
      payload.massa_id = form.massa_id;
      if (form.volume_litri !== "") {
        payload.volume_litri = Number(form.volume_litri);
      }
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

  const serbatoiBlend = calcolaSerbatoiBlend(form.masse_origine_ids, form.volumi_origine);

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
                value={form.tipo}
                onChange={(e) => aggiornaCampo("tipo", e.target.value)}
              >
                {TIPI_ESITO.map((t) => (
                  <option key={t.valore} value={t.valore}>{t.label}</option>
                ))}
              </select>
            </div>
            {form.tipo !== "BLEND" && (
              <>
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
                        {m.codice_lotto} - {m.vitigno} ({m.serbatoio_codice || "N/D"} - {m.volume_litri} L)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="esito-vol">Volume da destinare (litri, opzionale)</label>
                  <input
                    id="esito-vol"
                    type="number"
                    min={0.1}
                    max={massaSelezionata?.volume_litri || undefined}
                    step="any"
                    placeholder={
                      massaSelezionata
                        ? `Vuoto = tutto (${massaSelezionata.volume_litri} L)`
                        : "Vuoto = intera massa"
                    }
                    value={form.volume_litri}
                    onChange={(e) => aggiornaCampo("volume_litri", e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          {form.tipo === "BLEND" && (
            <>
              <div className="form-field">
                <label>Masse di origine (seleziona almeno 2, volume opzionale per prelievo parziale)</label>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  {masse.map((m) => {
                    const scelta = form.masse_origine_ids.includes(m.id);
                    return (
                      <div key={m.id} className="enologo-actions" style={{ flexWrap: "wrap" }}>
                        <label className="checkbox-inline">
                          <input
                            type="checkbox"
                            checked={scelta}
                            onChange={() => toggleMassaBlend(m.id)}
                          />
                          {m.codice_lotto} - {m.vitigno} ({m.volume_litri} L)
                        </label>
                        {scelta && (
                          <input
                            type="number"
                            min={0.1}
                            max={m.volume_litri}
                            step="any"
                            style={{ width: "160px" }}
                            placeholder={`Tutto (${m.volume_litri} L)`}
                            value={form.volumi_origine[m.id] ?? ""}
                            onChange={(e) => aggiornaVolumeBlend(m.id, e.target.value)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="esito-nuovo-lotto">Nuovo codice lotto</label>
                  <input
                    id="esito-nuovo-lotto"
                    type="text"
                    maxLength={64}
                    value={form.nuovo_codice_lotto}
                    onChange={(e) => aggiornaCampo("nuovo_codice_lotto", e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="esito-dest-serb">Serbatoio destinazione</label>
                  <select
                    id="esito-dest-serb"
                    value={form.serbatoio_destinazione}
                    onChange={(e) => aggiornaCampo("serbatoio_destinazione", e.target.value)}
                    required
                  >
                    <option value="">Seleziona serbatoio</option>
                    {serbatoiBlend.map((s) => (
                      <option key={s.codice} value={s.codice}>
                        {s.codice} - {s.nome} ({s.capacita_litri} L)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="esito-colore">Colore blend</label>
                  <select
                    id="esito-colore"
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
                  <label htmlFor="esito-vitigno">Vitigno blend</label>
                  <input
                    id="esito-vitigno"
                    type="text"
                    maxLength={100}
                    value={form.vitigno}
                    onChange={(e) => aggiornaCampo("vitigno", e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="esito-annata">Annata</label>
                  <input
                    id="esito-annata"
                    type="number"
                    min={1900}
                    max={2100}
                    value={form.annata}
                    onChange={(e) => aggiornaCampo("annata", e.target.value)}
                    required
                  />
                </div>
              </div>
            </>
          )}

          {form.tipo === "CONFEZIONAMENTO" && (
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

          {form.tipo === "VENDITA_SFUSO" && (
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

          {form.tipo === "DISTRUZIONE" && (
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
              (form.tipo === "BLEND" ? form.masse_origine_ids.length < 2 : masse.length === 0)
            }
          >
            {caricamento ? "Registrazione in corso..." : "Registra esito"}
          </button>
        </form>
      )}
    </section>
  );
}
