import { useEffect, useState } from "react";
import { listaMasse } from "../api/masse.js";
import { listaSerbatoi, rimuoviSerbatoio } from "../api/serbatoi.js";
import GrigliaSerbatoi from "./GrigliaSerbatoi.jsx";
import NuovoSerbatoioForm from "./NuovoSerbatoioForm.jsx";
import SchedaProfiloVino from "./SchedaProfiloVino.jsx";

const FILTRI_INIZIALI = { ricerca: "", colore: "", tipo: "", annata: "", stato: "" };

function classeBadgeStato(stato) {
  if (stato === "LIBERO") return "badge badge-ok";
  if (stato === "OCCUPATO") return "badge badge-warn";
  return "badge badge-off";
}

function trovaMassaSerbatoio(serbatoio, masse) {
  return masse.find(
    (m) =>
      m.stato !== "CHIUSA" &&
      ((serbatoio.massa_corrente_id &&
        (m.id === serbatoio.massa_corrente_id ||
          m.codice_lotto === serbatoio.massa_corrente_id)) ||
        m.serbatoio_codice === serbatoio.codice)
  );
}

export default function GestioneSerbatoi({ solaLettura = false }) {
  const [serbatoi, setSerbatoi] = useState([]);
  const [masse, setMasse] = useState([]);
  const [vista, setVista] = useState("griglia");
  const [includiRimossi, setIncludiRimossi] = useState(false);
  const [filtri, setFiltri] = useState(FILTRI_INIZIALI);
  const [massaSelezionataId, setMassaSelezionataId] = useState(null);
  const [versione, setVersione] = useState(0);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    setCaricamento(true);
    setErrore("");
    Promise.all([listaSerbatoi(includiRimossi), listaMasse().catch(() => [])])
      .then(([datiSerbatoi, datiMasse]) => {
        setSerbatoi(datiSerbatoi);
        setMasse(datiMasse);
      })
      .catch((err) => setErrore(err.message || "Errore nel caricamento dei serbatoi"))
      .finally(() => setCaricamento(false));
  }, [includiRimossi, versione]);

  function handleCreato(nuovo) {
    setSerbatoi((prev) => {
      const filtrati = prev.filter((s) => s.codice !== nuovo.codice);
      return [...filtrati, nuovo].sort((a, b) => a.codice.localeCompare(b.codice));
    });
  }

  async function handleRimuovi(serbatoio) {
    const motivo = window.prompt(
      `Motivo rimozione per ${serbatoio.codice} (lascia vuoto se non richiesto):`,
      ""
    );
    if (motivo === null) return;

    setErrore("");
    try {
      const aggiornato = await rimuoviSerbatoio(serbatoio.codice, motivo);
      setSerbatoi((prev) =>
        includiRimossi
          ? prev.map((s) => (s.codice === aggiornato.codice ? aggiornato : s))
          : prev.filter((s) => s.codice !== aggiornato.codice)
      );
    } catch (err) {
      setErrore(err.message || "Impossibile rimuovere il serbatoio");
    }
  }

  function aggiornaFiltro(campo, valore) {
    setFiltri((prev) => ({ ...prev, [campo]: valore }));
  }

  const annate = Array.from(new Set(masse.map((m) => m.annata))).sort((a, b) => b - a);
  const stati = Array.from(new Set(serbatoi.map((s) => s.stato))).sort();
  const testo = filtri.ricerca.trim().toLowerCase();
  const haFiltri = Object.values(filtri).some(Boolean);
  const serbatoiFiltrati = serbatoi.filter((s) => {
    const m = trovaMassaSerbatoio(s, masse);
    if (testo) {
      const campi = `${s.codice} ${s.nome} ${m?.codice_lotto || ""} ${m?.vitigno || ""}`.toLowerCase();
      if (!campi.includes(testo)) return false;
    }
    if (filtri.colore && (!m || (m.colore || "ROSSO").toUpperCase() !== filtri.colore)) return false;
    if (filtri.tipo && (!m || m.tipo !== filtri.tipo)) return false;
    if (filtri.annata && (!m || String(m.annata) !== filtri.annata)) return false;
    if (filtri.stato && s.stato !== filtri.stato) return false;
    return true;
  });

  const massaSelezionata = masse.find((m) => m.id === massaSelezionataId) || null;
  const serbatoiLiberi = serbatoi.filter((s) => s.stato === "LIBERO");

  return (
    <div className="manager-stack">
      {!solaLettura && <NuovoSerbatoioForm onCreato={handleCreato} />}
      {massaSelezionata && (
        <SchedaProfiloVino
          massa={massaSelezionata}
          serbatoiLiberi={serbatoiLiberi}
          puoLavorare={!solaLettura}
          onChiudi={() => setMassaSelezionataId(null)}
          onAggiornata={() => setVersione((v) => v + 1)}
        />
      )}
      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">
            Parco serbatoi ({serbatoiFiltrati.length}{haFiltri ? ` / ${serbatoi.length}` : ""})
          </h2>
          <div className="enologo-actions">
            <button
              className="btn-secondary"
              type="button"
              onClick={() => setVista((v) => (v === "griglia" ? "elenco" : "griglia"))}
            >
              {vista === "griglia" ? "Vista elenco" : "Vista griglia"}
            </button>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={includiRimossi}
                onChange={(e) => setIncludiRimossi(e.target.checked)}
              />
              Mostra rimossi
            </label>
          </div>
        </div>

        <div className="filter-bar">
          <input
            type="search"
            aria-label="Cerca serbatoio, lotto o vitigno"
            placeholder="Cerca serbatoio, lotto o vitigno..."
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
            {stati.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
          {haFiltri && (
            <button className="btn-secondary" type="button" onClick={() => setFiltri(FILTRI_INIZIALI)}>
              Azzera
            </button>
          )}
        </div>

        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}

        {!caricamento && serbatoi.length === 0 && (
          <p className="muted-text">Nessun serbatoio presente.</p>
        )}
        {!caricamento && serbatoi.length > 0 && serbatoiFiltrati.length === 0 && (
          <p className="muted-text">Nessun serbatoio corrisponde ai filtri selezionati.</p>
        )}

        {serbatoiFiltrati.length > 0 && vista === "griglia" && (
          <GrigliaSerbatoi
            serbatoi={serbatoiFiltrati}
            masse={masse}
            solaLettura={solaLettura}
            onRimuovi={handleRimuovi}
            onSelezionaMassa={(m) => setMassaSelezionataId(m.id)}
          />
        )}

        {serbatoiFiltrati.length > 0 && vista === "elenco" && (
          <ul className="enologi-list">
            {serbatoiFiltrati.map((s) => {
              const massa = trovaMassaSerbatoio(s, masse);
              return (
                <li
                  key={s.codice}
                  className={massa ? "enologo-row row-clickable" : "enologo-row"}
                  onClick={massa ? () => setMassaSelezionataId(massa.id) : undefined}
                >
                  <div>
                    <strong>{s.codice} - {s.nome}</strong>
                    <div className="muted-text">
                      {s.materiale} | {s.volume_corrente_litri} / {s.capacita_litri} L
                      {s.massa_corrente_id ? ` | Massa: ${s.massa_corrente_id}` : ""}
                    </div>
                    {s.note && <div className="muted-text">{s.note}</div>}
                  </div>

                  <div className="enologo-actions">
                    <span className={classeBadgeStato(s.stato)}>{s.stato}</span>
                    {!solaLettura && s.stato !== "RIMOSSO" && (
                      <button
                        className="btn-secondary"
                        type="button"
                        disabled={s.stato === "OCCUPATO"}
                        title={
                          s.stato === "OCCUPATO"
                            ? "Impossibile rimuovere un serbatoio occupato"
                            : undefined
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRimuovi(s);
                        }}
                      >
                        Rimuovi
                      </button>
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
