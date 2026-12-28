import { useEffect, useState } from "react";
import { listaMasse } from "../api/masse.js";
import { getTracciabilitaMassa } from "../api/tracciabilita.js";

export default function GestioneTracciabilita() {
  const [lotti, setLotti] = useState([]);
  const [codiceSelezionato, setCodiceSelezionato] = useState("");
  const [scheda, setScheda] = useState(null);
  const [caricamento, setCaricamento] = useState(false);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    listaMasse(true)
      .then((dati) => setLotti(dati))
      .catch(() => setErrore("Impossibile caricare l'elenco dei lotti"));
  }, []);

  async function cercaTracciabilita(codice) {
    if (!codice) return;
    setCodiceSelezionato(codice);
    setErrore("");
    setCaricamento(true);
    try {
      const dati = await getTracciabilitaMassa(codice);
      setScheda(dati);
    } catch (err) {
      setScheda(null);
      setErrore(err.message || "Impossibile recuperare la tracciabilita del lotto");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <div className="manager-stack">
      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Tracciabilita del vino</h2>
        </div>

        <div className="form-field">
          <label htmlFor="tracc-lotto">Seleziona lotto (attivo o chiuso)</label>
          <select
            id="tracc-lotto"
            value={codiceSelezionato}
            onChange={(e) => cercaTracciabilita(e.target.value)}
          >
            <option value="">Seleziona una massa o prodotto finito</option>
            {lotti.map((m) => (
              <option key={m.id} value={m.id}>
                {m.codice_lotto} - {m.vitigno} ({m.annata}) [{m.stato}]
              </option>
            ))}
          </select>
        </div>

        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento storia del lotto...</p>}
      </section>
    </div>
  );
}
