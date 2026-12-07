import { useEffect, useState } from "react";
import { listaSerbatoi, rimuoviSerbatoio } from "../api/serbatoi.js";
import NuovoSerbatoioForm from "./NuovoSerbatoioForm.jsx";

function classeBadgeStato(stato) {
  if (stato === "LIBERO") return "badge badge-ok";
  if (stato === "OCCUPATO") return "badge badge-warn";
  return "badge badge-off";
}

export default function GestioneSerbatoi({ solaLettura = false }) {
  const [serbatoi, setSerbatoi] = useState([]);
  const [includiRimossi, setIncludiRimossi] = useState(false);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    setCaricamento(true);
    setErrore("");
    listaSerbatoi(includiRimossi)
      .then((dati) => setSerbatoi(dati))
      .catch((err) => setErrore(err.message || "Errore nel caricamento dei serbatoi"))
      .finally(() => setCaricamento(false));
  }, [includiRimossi]);

  function handleCreato(nuovo) {
    setSerbatoi((prev) => {
      const filtrati = prev.filter((s) => s.codice !== nuovo.codice);
      return [...filtrati, nuovo].sort((a, b) => a.codice.localeCompare(b.codice));
    });
  }

  async function handleRimuovi(serbatoio) {
    const motivo = window.prompt(
      `Motivo rimozione per ${serbatoio.codice} (lascia vuoto se non richiesto):`,
      ""
    );
    if (motivo === null) return;

    setErrore("");
    try {
      const aggiornato = await rimuoviSerbatoio(serbatoio.codice, motivo);
      setSerbatoi((prev) =>
        includiRimossi
          ? prev.map((s) => (s.codice === aggiornato.codice ? aggiornato : s))
          : prev.filter((s) => s.codice !== aggiornato.codice)
      );
    } catch (err) {
      setErrore(err.message || "Impossibile rimuovere il serbatoio");
    }
  }

  return (
    <div className="manager-stack">
      {!solaLettura && <NuovoSerbatoioForm onCreato={handleCreato} />}
      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Parco serbatoi ({serbatoi.length})</h2>
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={includiRimossi}
              onChange={(e) => setIncludiRimossi(e.target.checked)}
            />
            Mostra rimossi
          </label>
        </div>
        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}

        {!caricamento && serbatoi.length === 0 && (
          <p className="muted-text">Nessun serbatoio presente.</p>
        )}

        {serbatoi.length > 0 && (
          <ul className="enologi-list">
            {serbatoi.map((s) => (
              <li key={s.codice} className="enologo-row">
                <div>
                  <strong>{s.codice} - {s.nome}</strong>
                  <div className="muted-text">
                    {s.materiale} | {s.volume_corrente_litri} / {s.capacita_litri} L
                    {s.massa_corrente_id ? ` | Massa: ${s.massa_corrente_id}` : ""}
                  </div>
                  {s.note && <div className="muted-text">{s.note}</div>}
                </div>

                <div className="enologo-actions">
                  <span className={classeBadgeStato(s.stato)}>{s.stato}</span>
                  {!solaLettura && s.stato !== "RIMOSSO" && (
                    <button
                      className="btn-secondary"
                      type="button"
                      disabled={s.stato === "OCCUPATO"}
                      title={
                        s.stato === "OCCUPATO"
                          ? "Impossibile rimuovere un serbatoio occupato"
                          : undefined
                      }
                      onClick={() => handleRimuovi(s)}
                    >
                      Rimuovi
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}