import { useEffect, useState } from "react";
import { listaMasse } from "../api/masse.js";
import { listaSerbatoi } from "../api/serbatoi.js";
import NuovaMassaForm from "./NuovaMassaForm.jsx";
import SchedaProfiloVino from "./SchedaProfiloVino.jsx";

const ETICHETTE_COLORE = {
  ROSSO: "Rosso",
  BIANCO: "Bianco",
  ROSATO: "Rosato",
};

const FILTRI_INIZIALI = { ricerca: "", colore: "", tipo: "", annata: "", stato: "" };

function coloreMassa(massa) {
  const c = (massa?.colore || "ROSSO").toUpperCase();
  return ETICHETTE_COLORE[c] ? c : "ROSSO";
}

export default function GestioneMasse({ puoCreare = false }) {
  const [masse, setMasse] = useState([]);
  const [serbatoiLiberi, setSerbatoiLiberi] = useState([]);
  const [filtri, setFiltri] = useState(FILTRI_INIZIALI);
  const [massaSelezionataId, setMassaSelezionataId] = useState(null);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  async function caricaDati() {
    setErrore("");
    try {
      if (puoCreare) {
        const [elencoMasse, elencoSerbatoi] = await Promise.all([
          listaMasse(true),
          listaSerbatoi(),
        ]);
        setMasse(elencoMasse);
        setSerbatoiLiberi(elencoSerbatoi.filter((s) => s.stato === "LIBERO"));
      } else {
        setMasse(await listaMasse(true));
      }
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento delle masse");
    } finally {
      setCaricamento(false);
    }
  }

  useEffect(() => {
    caricaDati();
  }, [puoCreare]);

  function handleCreata() {
    caricaDati();
  }

  function aggiornaFiltro(campo, valore) {
    setFiltri((prev) => ({ ...prev, [campo]: valore }));
  }

  const annate = Array.from(new Set(masse.map((m) => m.annata))).sort((a, b) => b - a);
  const stati = Array.from(new Set(masse.map((m) => m.stato).filter(Boolean))).sort();
  const testo = filtri.ricerca.trim().toLowerCase();
  const haFiltri = Object.values(filtri).some(Boolean);
  const masseFiltrate = masse.filter((m) => {
    if (testo && !`${m.codice_lotto} ${m.vitigno}`.toLowerCase().includes(testo)) return false;
    if (filtri.colore && coloreMassa(m) !== filtri.colore) return false;
    if (filtri.tipo && m.tipo !== filtri.tipo) return false;
    if (filtri.annata && String(m.annata) !== filtri.annata) return false;
    if (filtri.stato && m.stato !== filtri.stato) return false;
    return true;
  });

  const massaSelezionata =
    masse.find((m) => (m.id || m.codice_lotto) === massaSelezionataId) || null;

  return (
    <div className="manager-stack">
      {puoCreare && (
        <NuovaMassaForm serbatoiLiberi={serbatoiLiberi} onCreata={handleCreata} />
      )}
      {massaSelezionata && (
        <SchedaProfiloVino
          massa={massaSelezionata}
          serbatoiLiberi={serbatoiLiberi}
          puoLavorare={puoCreare}
          onChiudi={() => setMassaSelezionataId(null)}
          onAggiornata={caricaDati}
        />
      )}

      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">
            Masse registrate ({masseFiltrate.length}{haFiltri ? ` / ${masse.length}` : ""})
          </h2>
          <button className="btn-secondary" type="button" onClick={caricaDati}>
            Aggiorna
          </button>
        </div>

        <div className="filter-bar">
          <input
            type="search"
            aria-label="Cerca lotto o vitigno"
            placeholder="Cerca lotto o vitigno..."
            value={filtri.ricerca}
            onChange={(e) => aggiornaFiltro("ricerca", e.target.value)}
          />
          <select aria-label="Filtra per colore" value={filtri.colore} onChange={(e) => aggiornaFiltro("colore", e.target.value)}>
            <option value="">Tutti i colori</option>
            <option value="ROSSO">Rosso</option>
            <option value="BIANCO">Bianco</option>
            <option value="ROSATO">Rosato</option>
          </select>
          <select aria-label="Filtra per tipo" value={filtri.tipo} onChange={(e) => aggiornaFiltro("tipo", e.target.value)}>
            <option value="">Tutti i tipi</option>
            <option value="MOSTO">Mosto</option>
            <option value="VINO">Vino</option>
          </select>
          <select aria-label="Filtra per annata" value={filtri.annata} onChange={(e) => aggiornaFiltro("annata", e.target.value)}>
            <option value="">Tutte le annate</option>
            {annate.map((a) => <option key={a} value={String(a)}>{a}</option>)}
          </select>
          <select aria-label="Filtra per stato" value={filtri.stato} onChange={(e) => aggiornaFiltro("stato", e.target.value)}>
            <option value="">Tutti gli stati</option>
            {stati.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {haFiltri && (
            <button className="btn-secondary" type="button" onClick={() => setFiltri(FILTRI_INIZIALI)}>
              Azzera
            </button>
          )}
        </div>

        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}
        {!caricamento && masse.length === 0 && (
          <p className="muted-text">Nessuna massa registrata.</p>
        )}
        {!caricamento && masse.length > 0 && masseFiltrate.length === 0 && (
          <p className="muted-text">Nessuna massa corrisponde ai filtri selezionati.</p>
        )}

        {masseFiltrate.length > 0 && (
          <ul className="enologi-list">
            {masseFiltrate.map((m) => {
              const colore = coloreMassa(m);
              const chiave = m.id || m.codice_lotto;
              return (
                <li
                  key={chiave}
                  className="enologo-row row-clickable"
                  role="button"
                  tabIndex={0}
                  title="Apri scheda profilo vino"
                  onClick={() => setMassaSelezionataId(chiave)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setMassaSelezionataId(chiave);
                    }
                  }}
                >
                  <div>
                    <strong>{m.codice_lotto}</strong> - {m.vitigno} ({m.annata})
                    <div className="muted-text">
                      Serbatoio: {m.serbatoio_codice || "N/D"} | Volume: {m.volume_litri} L
                    </div>
                  </div>
                  <div className="enologo-actions">
                    <span className="wine-badge">
                      <span className={`wine-dot wine-dot-${colore.toLowerCase()}`} />
                      {ETICHETTE_COLORE[colore]}
                    </span>
                    <span className="badge badge-ok">{m.tipo}</span>
                    {m.stato && (
                      <span className={m.stato === "CHIUSA" ? "badge badge-off" : "badge badge-ok"}>
                        {m.stato}
                      </span>
                    )}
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
