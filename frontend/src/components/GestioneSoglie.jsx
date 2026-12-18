import { useEffect, useState } from "react";
import { listaMasse } from "../api/masse.js";
import { listaSoglie } from "../api/soglie.js";
import SoglieForm from "./SoglieForm.jsx";

export default function GestioneSoglie() {
  const [masse, setMasse] = useState([]);
  const [soglie, setSoglie] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  async function caricaDati() {
    setErrore("");
    try {
      const [resMasse, resSoglie] = await Promise.allSettled([
        listaMasse(),
        listaSoglie(),
      ]);

      if (resMasse.status === "fulfilled") {
        setMasse(resMasse.value);
      }
      if (resSoglie.status === "fulfilled") {
        setSoglie(resSoglie.value);
      } else {
        setErrore(
          resSoglie.reason?.message || "Errore nel caricamento delle soglie"
        );
      }
    } finally {
      setCaricamento(false);
    }
  }

  useEffect(() => {
    caricaDati();
  }, []);

  return (
    <div className="manager-stack">
      <SoglieForm masse={masse} onSalvate={caricaDati} />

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
              const massa = masse.find((m) => m.id === s.massa_id);
              return (
                <li key={s.massa_id} className="enologo-row">
                  <div>
                    <strong>{massa ? `${massa.codice_lotto} - ${massa.vitigno}` : s.massa_id}</strong>
                    <div className="muted-text">
                      Serbatoio: {s.serbatoio_codice || massa?.serbatoio_codice || "N/D"}
                    </div>
                  </div>
                  <div className="enologo-actions">
                    <span className="badge badge-ok">
                      Temp: {s.temperatura_min} / {s.temperatura_max} °C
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
