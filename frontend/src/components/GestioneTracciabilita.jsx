import { useEffect, useState } from "react";
import { listaMasse } from "../api/masse.js";
import { getTracciabilitaMassa } from "../api/tracciabilita.js";
import TimelineTracciabilita from "./TimelineTracciabilita.jsx";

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

      {scheda && (
        <>
          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">
                Lotto {scheda.massa?.codice_lotto || codiceSelezionato}
              </h2>
              <span className="badge badge-ok">{scheda.massa?.stato || "TRACCIATO"}</span>
            </div>

            {scheda.massa && (
              <p className="muted-text">
                {scheda.massa.tipo} - {scheda.massa.vitigno} ({scheda.massa.annata}) |{" "}
                {scheda.massa.volume_litri} L
                {scheda.massa.serbatoio_codice
                  ? ` | Serbatoio ${scheda.massa.serbatoio_codice}`
                  : ""}
              </p>
            )}

            {scheda.esito_finale && (
              <p className="muted-text">
                Esito finale: <strong>{scheda.esito_finale.tipo}</strong>
                {scheda.esito_finale.lotto_confezionamento
                  ? ` | Lotto confezionamento ${scheda.esito_finale.lotto_confezionamento}`
                  : ""}
                {scheda.esito_finale.acquirente
                  ? ` | Acquirente: ${scheda.esito_finale.acquirente}`
                  : ""}
              </p>
            )}

            {scheda.masse_origine?.length > 0 && (
              <div className="enologo-actions">
                <span className="muted-text">Masse di origine (blend):</span>
                {scheda.masse_origine.map((orig) => (
                  <button
                    key={orig}
                    type="button"
                    className="btn-secondary"
                    onClick={() => cercaTracciabilita(orig)}
                  >
                    {orig}
                  </button>
                ))}
              </div>
            )}
          </section>

          <TimelineTracciabilita eventi={scheda.timeline || []} />
        </>
      )}
    </div>
  );
}
