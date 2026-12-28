import { useCallback, useEffect, useState } from "react";
import { listaEsiti } from "../api/esiti.js";
import { listaMasse } from "../api/masse.js";
import NuovoEsitoForm from "./NuovoEsitoForm.jsx";

export default function GestioneEsiti({ solaLettura = false }) {
  const [esiti, setEsiti] = useState([]);
  const [masse, setMasse] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState("");
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  const caricaDati = useCallback(async () => {
    setErrore("");
    const richieste = [listaEsiti(filtroTipo ? { tipo_esito: filtroTipo } : {})];
    if (!solaLettura) richieste.push(listaMasse());

    const [resEsiti, resMasse] = await Promise.allSettled(richieste);
    if (resEsiti.status === "fulfilled") {
      setEsiti(resEsiti.value);
    } else {
      setErrore(resEsiti.reason?.message || "Errore nel caricamento degli esiti");
    }
    if (resMasse?.status === "fulfilled") setMasse(resMasse.value);
    setCaricamento(false);
  }, [filtroTipo, solaLettura]);

  useEffect(() => {
    caricaDati();
  }, [caricaDati]);

  return (
    <div className="manager-stack">
      {!solaLettura && <NuovoEsitoForm masse={masse} onCreato={caricaDati} />}

      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Storico esiti ({esiti.length})</h2>
          <div className="enologo-actions">
            <select
              aria-label="Filtra per tipo esito"
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
            >
              <option value="">Tutti i tipi</option>
              <option value="CONFEZIONAMENTO">Confezionamento</option>
              <option value="VENDITA_SFUSO">Vendita sfuso</option>
              <option value="BLEND">Blend</option>
              <option value="DISTRUZIONE">Distruzione</option>
            </select>
            <button className="btn-secondary" type="button" onClick={caricaDati}>
              Aggiorna
            </button>
          </div>
        </div>

        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}
        {!caricamento && esiti.length === 0 && (
          <p className="muted-text">Nessun esito registrato.</p>
        )}

        {esiti.length > 0 && (
          <ul className="enologi-list">
            {esiti.map((e) => (
              <li key={e.id} className="enologo-row">
                <div>
                  <strong>{e.massa_id}</strong>
                  <div className="muted-text">
                    {e.serbatoio_origine ? `Serbatoio: ${e.serbatoio_origine}` : ""}
                    {e.volume_litri ? ` | ${e.volume_litri} L` : ""}
                    {e.lotto_confezionamento ? ` | Lotto conf.: ${e.lotto_confezionamento}` : ""}
                    {e.acquirente ? ` | Acquirente: ${e.acquirente}` : ""}
                    {e.massa_destinazione_id ? ` | Destinazione: ${e.massa_destinazione_id}` : ""}
                  </div>
                  {e.motivo && <div className="muted-text">Motivo: {e.motivo}</div>}
                  {e.analisi_verificata_id && (
                    <div className="muted-text">Analisi verificata: {e.analisi_verificata_id}</div>
                  )}
                  {e.note && <div className="muted-text">{e.note}</div>}
                </div>
                <div className="enologo-actions">
                  <span className={e.tipo_esito === "DISTRUZIONE" ? "badge badge-off" : "badge badge-ok"}>
                    {e.tipo_esito}
                  </span>
                  {e.registrato_il && (
                    <span className="muted-text">
                      {new Date(e.registrato_il).toLocaleString("it-IT")}
                    </span>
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

