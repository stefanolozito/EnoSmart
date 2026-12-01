import { useEffect, useState } from "react";
import { aggiornaStatoEnologo, listaEnologi } from "../api/auth.js";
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

  async function handleCambiaStato(enologo) {
    setErrore("");
    try {
      const aggiornato = await aggiornaStatoEnologo(enologo.id, !enologo.attivo);
      setEnologi((prev) =>
        prev.map((item) => (item.id === aggiornato.id ? aggiornato : item))
      );
    } catch (err) {
      setErrore(err.message || "Impossibile aggiornare lo stato");
    }
  }

  return (
    <div className="manager-stack">
      <NuovoEnologoForm onCreato={handleCreato} />

      <section className="panel-card">
        <h2 className="panel-title">Enologi registrati ({enologi.length})</h2>
        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}

        {!caricamento && enologi.length === 0 && (
          <p className="muted-text">Nessun enologo registrato.</p>
        )}

        {enologi.length > 0 && (
          <ul className="enologi-list">
            {enologi.map((e) => (
              <li key={e.id} className="enologo-row">
                <div>
                  <strong>{e.nome} {e.cognome}</strong>
                  <div className="muted-text">{e.email}</div>
                </div>
                <div className="enologo-actions">
                  <span className={e.attivo ? "badge badge-ok" : "badge badge-off"}>
                    {e.attivo ? "Attivo" : "Disattivato"}
                  </span>
                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={() => handleCambiaStato(e)}
                  >
                    {e.attivo ? "Revoca accesso" : "Riabilita"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
