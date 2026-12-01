import { useEffect, useState } from "react";
import { listaEnologi } from "../api/auth.js";
import NuovoEnologoForm from "./NuovoEnologoForm.jsx";

export default function GestioneEnologi() {
  const [enologi, setEnologi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    listaEnologi()
      .then((dati) => setEnologi(dati))
      .catch((err) => setErrore(err.message || "Errore nel caricamento degli enologi"))
      .finally(() => setCaricamento(false));
  }, []);

  function handleCreato(nuovo) {
    setEnologi((prev) => [...prev, nuovo]);
  }

  return (
    <div className="manager-stack">
      <NuovoEnologoForm onCreato={handleCreato} />

      <section className="panel-card">
        <h2 className="panel-title">Enologi registrati ({enologi.length})</h2>
        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}
      </section>
    </div>
  );
}
