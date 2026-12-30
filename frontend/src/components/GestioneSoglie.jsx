import { useEffect, useState } from "react";
import { listaSerbatoi } from "../api/serbatoi.js";
import { listaSoglie } from "../api/soglie.js";
import SoglieForm from "./SoglieForm.jsx";

export default function GestioneSoglie({ onSoglieAggiornate } = {}) {
  const [serbatoi, setSerbatoi] = useState([]);
  const [soglie, setSoglie] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  async function caricaDati() {
    setErrore("");
    try {
      const [elencoSerbatoi, elencoSoglie] = await Promise.all([
        listaSerbatoi(),
        listaSoglie(),
      ]);
      setSerbatoi(elencoSerbatoi);
      setSoglie(elencoSoglie);
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento delle soglie");
    } finally {
      setCaricamento(false);
    }
  }

  useEffect(() => {
    caricaDati();
  }, []);

  function handleSoglieSalvate() {
    caricaDati();
    onSoglieAggiornate?.();
  }

  return (
    <div className="manager-stack">
      <SoglieForm serbatoi={serbatoi} onSalvate={handleSoglieSalvate} />

      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Soglie configurate ({soglie.length})</h2>
          <button className="btn-secondary" type="button" onClick={caricaDati}>
            Aggiorna
          </button>
        </div>

        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}
        {!caricamento && soglie.length === 0 && (
          <p className="muted-text">Nessuna soglia configurata.</p>
        )}

        {soglie.length > 0 && (
          <ul className="enologi-list">
            {soglie.map((s) => {
              const serb = serbatoi.find((item) => item.codice === s.serbatoio_codice);
              return (
                <li key={s.serbatoio_codice} className="enologo-row">
                  <div>
                    <strong>
                      {s.serbatoio_codice}
                      {serb ? ` - ${serb.nome}` : ""}
                    </strong>
                    <div className="muted-text">
                      {s.massa_corrente_id ? `Massa: ${s.massa_corrente_id}` : "Nessuna massa associata"}
                    </div>
                    {s.note && <div className="muted-text">{s.note}</div>}
                  </div>
                  <div className="enologo-actions">
                    <span className="badge badge-ok">
                      Temp: {s.temp_min} / {s.temp_max} °C
                    </span>
                    <span className="badge badge-warn">
                      Densita: {s.densita_min} / {s.densita_max}
                    </span>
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
