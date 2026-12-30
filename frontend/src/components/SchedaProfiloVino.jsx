import { useEffect, useState } from "react";
import { listaLavorazioni } from "../api/lavorazioni.js";
import NuovaLavorazioneForm from "./NuovaLavorazioneForm.jsx";

const ETICHETTE_COLORE = {
  ROSSO: "Rosso",
  BIANCO: "Bianco",
  ROSATO: "Rosato",
};

function coloreMassa(massa) {
  const c = (massa?.colore || "ROSSO").toUpperCase();
  return ETICHETTE_COLORE[c] ? c : "ROSSO";
}

export default function SchedaProfiloVino({
  massa,
  serbatoiLiberi = [],
  puoLavorare = false,
  onChiudi,
  onAggiornata,
}) {
  const [lavorazioni, setLavorazioni] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");
  const [versione, setVersione] = useState(0);

  useEffect(() => {
    if (!massa) return;
    let attivo = true;
    setCaricamento(true);
    setErrore("");
    listaLavorazioni({ massa_id: massa.id })
      .then((dati) => {
        if (attivo) setLavorazioni(dati);
      })
      .catch((err) => {
        if (attivo) setErrore(err.message || "Errore nel caricamento delle lavorazioni");
      })
      .finally(() => {
        if (attivo) setCaricamento(false);
      });
    return () => {
      attivo = false;
    };
  }, [massa?.id, versione]);

  if (!massa) return null;

  function handleLavorazioneCreata() {
    setVersione((v) => v + 1);
    onAggiornata?.();
  }

  const colore = coloreMassa(massa);

  return (
    <section className="panel-card">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            Profilo vino: {massa.codice_lotto}
          </h2>
          <span className="muted-text">
            {massa.vitigno} ({massa.annata})
          </span>
        </div>
        <div className="enologo-actions">
          <span className="wine-badge">
            <span className={`wine-dot wine-dot-${colore.toLowerCase()}`} />
            {ETICHETTE_COLORE[colore]}
          </span>
          <span className="badge badge-ok">{massa.tipo}</span>
          <span className={massa.stato === "CHIUSA" ? "badge badge-off" : "badge badge-ok"}>
            {massa.stato}
          </span>
          {onChiudi && (
            <button className="btn-secondary" type="button" onClick={onChiudi}>
              Chiudi
            </button>
          )}
        </div>
      </div>

      <div className="profile-grid">
        <div><span className="muted-text">Codice lotto</span><strong>{massa.codice_lotto}</strong></div>
        <div><span className="muted-text">Vitigno</span><strong>{massa.vitigno}</strong></div>
        <div><span className="muted-text">Annata</span><strong>{massa.annata}</strong></div>
        <div><span className="muted-text">Tipo</span><strong>{massa.tipo}</strong></div>
        <div><span className="muted-text">Colore</span><strong>{ETICHETTE_COLORE[colore]}</strong></div>
        <div><span className="muted-text">Volume</span><strong>{massa.volume_litri} L</strong></div>
        <div><span className="muted-text">Stato</span><strong>{massa.stato}</strong></div>
        <div><span className="muted-text">Serbatoio</span><strong>{massa.serbatoio_codice || "Nessuno"}</strong></div>
      </div>
      {massa.note && <p className="muted-text">Note: {massa.note}</p>}

      <h3 className="profile-section-title">Lavorazioni svolte ({lavorazioni.length})</h3>
      {errore && <p className="form-error" role="alert">{errore}</p>}
      {caricamento && <p className="muted-text">Caricamento lavorazioni...</p>}
      {!caricamento && !errore && lavorazioni.length === 0 && (
        <p className="muted-text">Nessuna lavorazione registrata per questa massa.</p>
      )}
      {lavorazioni.length > 0 && (
        <ul className="enologi-list">
          {lavorazioni.map((lav) => (
            <li key={lav.id} className="enologo-row">
              <div>
                <strong>{lav.tipo}</strong>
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
              {lav.eseguita_il && (
                <span className="muted-text">
                  {new Date(lav.eseguita_il).toLocaleString("it-IT")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {puoLavorare && massa.stato !== "CHIUSA" && (
        <div style={{ marginTop: "1rem" }}>
          <NuovaLavorazioneForm
            key={massa.id}
            masse={[massa]}
            serbatoiLiberi={serbatoiLiberi}
            massaPreselezionata={massa.id}
            onCreata={handleLavorazioneCreata}
          />
        </div>
      )}
    </section>
  );
}
