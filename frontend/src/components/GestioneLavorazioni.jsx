import { useEffect, useState } from "react";
import { listaLavorazioni } from "../api/lavorazioni.js";
import { listaMasse } from "../api/masse.js";
import { listaSerbatoi } from "../api/serbatoi.js";
import NuovaLavorazioneForm from "./NuovaLavorazioneForm.jsx";

export default function GestioneLavorazioni({ solaLettura = false }) {
  const [lavorazioni, setLavorazioni] = useState([]);
  const [masse, setMasse] = useState([]);
  const [serbatoiLiberi, setSerbatoiLiberi] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState("");
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  async function caricaDati() {
    setErrore("");
    const richieste = [listaLavorazioni(filtroTipo ? { tipo: filtroTipo } : {})];
    if (!solaLettura) {
      richieste.push(listaMasse(), listaSerbatoi());
    }

    const [resLav, resMasse, resSerb] = await Promise.allSettled(richieste);
    if (resLav.status === "fulfilled") {
      setLavorazioni(resLav.value);
    } else {
      setErrore(resLav.reason?.message || "Errore nel caricamento delle lavorazioni");
    }
    if (resMasse?.status === "fulfilled") setMasse(resMasse.value);
    if (resSerb?.status === "fulfilled") {
      setSerbatoiLiberi(resSerb.value.filter((s) => s.stato === "LIBERO"));
    }
    setCaricamento(false);
  }

  useEffect(() => {
    caricaDati();
  }, [filtroTipo, solaLettura]);

  return (
    <div className="manager-stack">
      {!solaLettura && (
        <NuovaLavorazioneForm
          masse={masse}
          serbatoiLiberi={serbatoiLiberi}
          onCreata={caricaDati}
        />
      )}

      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Storico lavorazioni ({lavorazioni.length})</h2>
          <div className="enologo-actions">
            <select
              aria-label="Filtra per tipo lavorazione"
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
            >
              <option value="">Tutti i tipi</option>
              <option value="TRAVASO">Travaso</option>
              <option value="FILTRAGGIO">Filtraggio</option>
              <option value="AGGIUNTA_PRODOTTO">Aggiunta prodotto</option>
              <option value="GENERICA">Generica</option>
            </select>
            <button className="btn-secondary" type="button" onClick={caricaDati}>
              Aggiorna
            </button>
          </div>
        </div>

        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}
        {!caricamento && lavorazioni.length === 0 && (
          <p className="muted-text">Nessuna lavorazione registrata.</p>
        )}

        {lavorazioni.length > 0 && (
          <ul className="enologi-list">
            {lavorazioni.map((lav) => (
              <li key={lav.id} className="enologo-row">
                <div>
                  <strong>{lav.massa_id}</strong>
                  {(lav.tipo === "TRAVASO" || lav.serbatoio_destinazione) && (
                    <div className="muted-text">
                      {lav.serbatoio_origine || "N/D"} {"->"} {lav.serbatoio_destinazione || "N/D"}
                      {lav.volume_litri ? ` | ${lav.volume_litri} L` : ""}
                      {lav.nuova_massa_id ? ` | Nuovo lotto: ${lav.nuova_massa_id}` : ""}
                    </div>
                  )}
                  {lav.tipo === "AGGIUNTA_PRODOTTO" && (
                    <div className="muted-text">
                      {lav.prodotto} ({lav.quantita} {lav.unita_misura})
                    </div>
                  )}
                  {lav.descrizione && <div className="muted-text">{lav.descrizione}</div>}
                  {lav.note && <div className="muted-text">{lav.note}</div>}
                </div>
                <div className="enologo-actions">
                  <span className="badge badge-ok">{lav.tipo}</span>
                  {lav.eseguita_il && (
                    <span className="muted-text">
                      {new Date(lav.eseguita_il).toLocaleString("it-IT")}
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
