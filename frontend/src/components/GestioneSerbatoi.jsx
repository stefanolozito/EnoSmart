import { useEffect, useState } from "react";
import { listaSerbatoi } from "../api/serbatoi.js";
import NuovoSerbatoioForm from "./NuovoSerbatoioForm.jsx";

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
      </section>
    </div>
  );
}
