import { useEffect, useState } from "react";
import { listaMasse } from "../api/masse.js";
import { listaSerbatoi } from "../api/serbatoi.js";
import NuovaMassaForm from "./NuovaMassaForm.jsx";

const ETICHETTE_COLORE = {
  ROSSO: "Rosso",
  BIANCO: "Bianco",
  ROSATO: "Rosato",
};

function coloreMassa(massa) {
  const c = (massa?.colore || "ROSSO").toUpperCase();
  return ETICHETTE_COLORE[c] ? c : "ROSSO";
}

export default function GestioneMasse({ puoCreare = false }) {
  const [masse, setMasse] = useState([]);
  const [serbatoiLiberi, setSerbatoiLiberi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  async function caricaDati() {
    setErrore("");
    try {
      if (puoCreare) {
        const [elencoMasse, elencoSerbatoi] = await Promise.all([
          listaMasse(),
          listaSerbatoi(),
        ]);
        setMasse(elencoMasse);
        setSerbatoiLiberi(elencoSerbatoi.filter((s) => s.stato === "LIBERO"));
      } else {
        setMasse(await listaMasse());
      }
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento delle masse");
    } finally {
      setCaricamento(false);
    }
  }

  useEffect(() => {
    caricaDati();
  }, [puoCreare]);

  function handleCreata() {
    caricaDati();
  }

  return (
    <div className="manager-stack">
      {puoCreare && (
        <NuovaMassaForm serbatoiLiberi={serbatoiLiberi} onCreata={handleCreata} />
      )}

      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Masse registrate ({masse.length})</h2>
          <button className="btn-secondary" type="button" onClick={caricaDati}>
            Aggiorna
          </button>
        </div>

        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}
        {!caricamento && masse.length === 0 && (
          <p className="muted-text">Nessuna massa registrata.</p>
        )}

        {masse.length > 0 && (
          <ul className="enologi-list">
            {masse.map((m) => {
              const colore = coloreMassa(m);
              return (
                <li key={m.id || m.codice_lotto} className="enologo-row">
                  <div>
                    <strong>{m.codice_lotto}</strong> - {m.vitigno} ({m.annata})
                    <div className="muted-text">
                      Serbatoio: {m.serbatoio_codice || "N/D"} | Volume: {m.volume_litri} L
                    </div>
                  </div>
                  <div className="enologo-actions">
                    <span className="wine-badge">
                      <span className={`wine-dot wine-dot-${colore.toLowerCase()}`} />
                      {ETICHETTE_COLORE[colore]}
                    </span>
                    <span className="badge badge-ok">{m.tipo}</span>
                    {m.stato && (
                      <span className={m.stato === "CHIUSA" ? "badge badge-off" : "badge badge-ok"}>
                        {m.stato}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
