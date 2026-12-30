import { useCallback, useEffect, useState } from "react";
import { listaAnalisi, listaCampionamenti, storicoAnalisi } from "../api/analisi.js";
import { listaMasse } from "../api/masse.js";
import AnalisiForm from "./AnalisiForm.jsx";
import RichiestaCampionamentoForm from "./RichiestaCampionamentoForm.jsx";

const ETICHETTE_COLORE = {
  ROSSO: "Rosso",
  BIANCO: "Bianco",
  ROSATO: "Rosato",
};

function coloreMassa(massa) {
  const c = (massa?.colore || "ROSSO").toUpperCase();
  return ETICHETTE_COLORE[c] ? c : "ROSSO";
}

export default function GestioneAnalisi({ solaLettura = false }) {
  const [campionamenti, setCampionamenti] = useState([]);
  const [analisi, setAnalisi] = useState([]);
  const [masse, setMasse] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");
  const [campionamentoAttivo, setCampionamentoAttivo] = useState(null);
  const [analisiDaAggiornare, setAnalisiDaAggiornare] = useState(null);
  const [storicoId, setStoricoId] = useState(null);
  const [storicoVersioni, setStoricoVersioni] = useState([]);

  const caricaDati = useCallback(async () => {
    setErrore("");
    try {
      const [camp, anl, elencoMasse] = await Promise.all([
        listaCampionamenti(),
        listaAnalisi(),
        listaMasse(true).catch(() => []),
      ]);
      setCampionamenti(camp);
      setAnalisi(anl);
      setMasse(elencoMasse);
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento delle analisi");
    } finally {
      setCaricamento(false);
    }
  }, []);

  useEffect(() => {
    caricaDati();
  }, [caricaDati]);

  function handleAnalisiSalvata() {
    setCampionamentoAttivo(null);
    setAnalisiDaAggiornare(null);
    setStoricoId(null);
    caricaDati();
  }

  async function handleToggleStorico(analisiId) {
    if (storicoId === analisiId) {
      setStoricoId(null);
      setStoricoVersioni([]);
      return;
    }
    setErrore("");
    try {
      setStoricoVersioni(await storicoAnalisi(analisiId));
      setStoricoId(analisiId);
    } catch (err) {
      setErrore(err.message || "Impossibile caricare lo storico");
    }
  }

  const masseAttive = masse.filter((m) => m.stato !== "CHIUSA");
  const mappaMasse = new Map();
  masse.forEach((m) => {
    if (m.id) mappaMasse.set(m.id, m);
    if (m.codice_lotto) mappaMasse.set(m.codice_lotto, m);
  });

  function renderInfoVino(massaId) {
    const m = mappaMasse.get(massaId);
    if (!m) return null;
    const colore = coloreMassa(m);
    return (
      <>
        {" - "}
        {m.vitigno} ({m.annata}){" "}
        <span className="wine-badge">
          <span className={`wine-dot wine-dot-${colore.toLowerCase()}`} />
          {ETICHETTE_COLORE[colore]}
        </span>
      </>
    );
  }

  return (
    <div className="manager-stack">
      {!solaLettura && (
        <RichiestaCampionamentoForm
          masseAttive={masseAttive}
          onCreato={caricaDati}
        />
      )}
      {!solaLettura && (campionamentoAttivo || analisiDaAggiornare) && (
        <AnalisiForm
          key={analisiDaAggiornare?.id || campionamentoAttivo?.id}
          campionamento={campionamentoAttivo}
          analisiDaAggiornare={analisiDaAggiornare}
          onSalvata={handleAnalisiSalvata}
          onAnnulla={() => {
            setCampionamentoAttivo(null);
            setAnalisiDaAggiornare(null);
          }}
        />
      )}
      {errore && <p className="form-error" role="alert">{errore}</p>}
      {caricamento && <p className="muted-text">Caricamento in corso...</p>}

      <section className="panel-card">
        <h2 className="panel-title">Campionamenti ({campionamenti.length})</h2>
        {!caricamento && campionamenti.length === 0 ? (
          <p className="muted-text">Nessun campionamento richiesto.</p>
        ) : (
          <ul className="enologi-list">
            {campionamenti.map((c) => (
              <li key={c.id} className="enologo-row">
                <div>
                  <strong>{c.id}</strong> - Lotto {c.massa_id}
                  {renderInfoVino(c.massa_id)}
                  <div className="muted-text">
                    Serbatoio: {c.serbatoio_codice || "N/D"} |{" "}
                    {new Date(c.richiesto_il).toLocaleString("it-IT")}
                  </div>
                  {c.note && <div className="muted-text">{c.note}</div>}
                </div>
                <div className="enologo-actions">
                  <span className={c.stato === "ANALIZZATO" ? "badge badge-ok" : "badge badge-warn"}>
                    {c.stato}
                  </span>
                  {!solaLettura && c.stato === "RICHIESTO" && (
                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={() => {
                        setAnalisiDaAggiornare(null);
                        setCampionamentoAttivo(c);
                      }}
                    >
                      Inserisci analisi
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel-card">
        <h2 className="panel-title">Analisi di laboratorio ({analisi.length})</h2>
        {!caricamento && analisi.length === 0 ? (
          <p className="muted-text">Nessuna analisi registrata.</p>
        ) : (
          <ul className="enologi-list">
            {analisi.map((a) => (
              <li key={a.id} className="enologo-row">
                <div>
                  <strong>{a.id}</strong> - Lotto {a.massa_id} (v{a.versione})
                  {renderInfoVino(a.massa_id)}
                  <div className="muted-text">
                    Alcol: {a.grado_alcolico}% | pH: {a.ph} | Acidità tot.:{" "}
                    {a.acidita_totale} g/L | Vol.: {a.acidita_volatile} g/L
                  </div>
                  <div className="muted-text">
                    SO2 tot.: {a.so2_totale} mg/L | SO2 lib.: {a.so2_libera} mg/L |
                    Zuccheri: {a.zuccheri_residui} g/L
                    {a.rilevata_il
                      ? ` | ${new Date(a.rilevata_il).toLocaleString("it-IT")}`
                      : ""}
                  </div>
                  {a.note && <div className="muted-text">{a.note}</div>}
                </div>
                <div className="enologo-actions">
                  <span className="badge badge-ok">v{a.versione}</span>
                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={() => handleToggleStorico(a.id)}
                  >
                    {storicoId === a.id ? "Chiudi storico" : "Storico"}
                  </button>
                  {!solaLettura && !a.superata && (
                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={() => {
                        setCampionamentoAttivo(null);
                        setAnalisiDaAggiornare(a);
                      }}
                    >
                      Aggiorna
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {storicoId && storicoVersioni.length > 0 && (
          <div style={{ marginTop: "1rem" }}>
            <h3 className="panel-title">Storico versioni ({storicoId})</h3>
            <ul className="enologi-list">
              {storicoVersioni.map((v) => (
                <li key={v.id} className="enologo-row">
                  <div>
                    <strong>v{v.versione}</strong> ({v.id})
                    <div className="muted-text">
                      Alcol: {v.grado_alcolico}% | pH: {v.ph} | Acidità tot.:{" "}
                      {v.acidita_totale} g/L | Vol.: {v.acidita_volatile} g/L
                    </div>
                    <div className="muted-text">
                      SO2 tot.: {v.so2_totale} mg/L | SO2 lib.: {v.so2_libera} mg/L |
                      Zuccheri: {v.zuccheri_residui} g/L
                    </div>
                    {v.note && <div className="muted-text">{v.note}</div>}
                  </div>
                  <span className="muted-text">
                    {new Date(v.rilevata_il).toLocaleString("it-IT")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
