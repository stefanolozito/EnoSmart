import { useState } from "react";
import { aggiornaAnalisi, inserisciAnalisi } from "../api/analisi.js";

const CAMPI_PARAMETRI = [
  { key: "grado_alcolico", label: "Grado alcolico (% vol)", min: 0, max: 25, step: "any" },
  { key: "acidita_totale", label: "Acidità totale (g/L)", min: 0, max: 30, step: "any" },
  { key: "acidita_volatile", label: "Acidità volatile (g/L)", min: 0, max: 5, step: "any" },
  { key: "ph", label: "pH", min: 2, max: 5, step: "any" },
  { key: "so2_totale", label: "SO2 totale (mg/L)", min: 0, max: 500, step: "any" },
  { key: "so2_libera", label: "SO2 libera (mg/L)", min: 0, max: 200, step: "any" },
  { key: "zuccheri_residui", label: "Zuccheri residui (g/L)", min: 0, max: 400, step: "any" },
];

function creaStatoIniziale(analisi) {
  const stato = { note: analisi?.note || "" };
  for (const campo of CAMPI_PARAMETRI) {
    stato[campo.key] = analisi ? String(analisi[campo.key]) : "";
  }
  return stato;
}

export default function AnalisiForm({
  campionamento = null,
  analisiDaAggiornare = null,
  onSalvata,
  onAnnulla,
}) {
  const [form, setForm] = useState(() => creaStatoIniziale(analisiDaAggiornare));
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  const isAggiornamento = Boolean(analisiDaAggiornare);

  function aggiornaCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    setCaricamento(true);
    const parametri = { note: form.note.trim() || null };
    for (const campo of CAMPI_PARAMETRI) {
      parametri[campo.key] = Number(form[campo.key]);
    }
    if (parametri.so2_libera > parametri.so2_totale) {
      setErrore("La SO2 libera non puo superare la SO2 totale");
      setCaricamento(false);
      return;
    }
    try {
      const salvata = isAggiornamento
        ? await aggiornaAnalisi(analisiDaAggiornare.id, parametri)
        : await inserisciAnalisi({ campionamento_id: campionamento.id, ...parametri });
      onSalvata?.(salvata);
    } catch (err) {
      setErrore(err.message || "Impossibile salvare l'analisi");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">
          {isAggiornamento
            ? `Aggiorna analisi ${analisiDaAggiornare.id} (v${analisiDaAggiornare.versione + 1})`
            : `Inserisci analisi per ${campionamento?.id} (${campionamento?.massa_id})`}
        </h2>
        <button className="btn-secondary" type="button" onClick={onAnnulla}>
          Annulla
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          {CAMPI_PARAMETRI.map((campo) => (
            <div key={campo.key} className="form-field">
              <label htmlFor={`anl-${campo.key}`}>{campo.label}</label>
              <input
                id={`anl-${campo.key}`}
                type="number"
                min={campo.min}
                max={campo.max}
                step={campo.step}
                value={form[campo.key]}
                onChange={(e) => aggiornaCampo(campo.key, e.target.value)}
                required
              />
            </div>
          ))}
        </div>

        <div className="form-field">
          <label htmlFor="anl-note">Note (opzionale)</label>
          <input
            id="anl-note"
            type="text"
            maxLength={255}
            value={form.note}
            onChange={(e) => aggiornaCampo("note", e.target.value)}
          />
        </div>

        {errore && (
          <p className="form-error" role="alert">
            {errore}
          </p>
        )}

        <button className="btn-primary" type="submit" disabled={caricamento}>
          {caricamento
            ? "Salvataggio in corso..."
            : isAggiornamento
              ? "Salva nuova versione"
              : "Salva analisi"}
        </button>
      </form>
    </section>
  );
}

