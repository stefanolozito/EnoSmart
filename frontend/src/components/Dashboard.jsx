import { useEffect, useState } from "react";
import { listaAnalisi, listaCampionamenti } from "../api/analisi.js";
import { listaLavorazioni } from "../api/lavorazioni.js";
import { listaMasse } from "../api/masse.js";
import { listaSerbatoi } from "../api/serbatoi.js";
import { getAllarmiTelemetria, getTelemetriaRealtime } from "../api/telemetria.js";

const ETICHETTE_COLORE = {
  ROSSO: "Rosso",
  BIANCO: "Bianco",
  ROSATO: "Rosato",
};

function coloreMassa(massa) {
  const c = (massa?.colore || "ROSSO").toUpperCase();
  return ETICHETTE_COLORE[c] ? c : "ROSSO";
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

function formattaDataOra(data) {
  const giorno = data.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const ora = data.toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${giorno} - ${ora}`;
}

function raggruppaVini(masse) {
  const gruppi = {};
  for (const m of masse) {
    const colore = coloreMassa(m);
    const chiave = `${m.tipo}-${colore}-${m.vitigno}-${m.annata}`;
    if (!gruppi[chiave]) {
      gruppi[chiave] = {
        chiave,
        tipo: m.tipo,
        colore,
        vitigno: m.vitigno,
        annata: m.annata,
        lotti: 0,
        litri: 0,
      };
    }
    gruppi[chiave].lotti += 1;
    gruppi[chiave].litri = Math.round((gruppi[chiave].litri + Number(m.volume_litri || 0)) * 100) / 100;
  }
  return Object.values(gruppi).sort((a, b) => b.annata - a.annata);
}

export default function Dashboard({ onNaviga }) {
  const [adesso, setAdesso] = useState(() => new Date());
  const [serbatoi, setSerbatoi] = useState([]);
  const [masse, setMasse] = useState([]);
  const [telemetria, setTelemetria] = useState([]);
  const [allarmi, setAllarmi] = useState([]);
  const [lavorazioni, setLavorazioni] = useState([]);
  const [campionamenti, setCampionamenti] = useState([]);
  const [analisi, setAnalisi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);

  useEffect(() => {
    const timerOra = setInterval(() => setAdesso(new Date()), 10000);
    return () => clearInterval(timerOra);
  }, []);

  useEffect(() => {
    async function caricaDashboard() {
      const [resSerb, resMasse, resTel, resAllarmi, resLav, resCamp, resAnl] =
        await Promise.allSettled([
          listaSerbatoi(),
          listaMasse(),
          getTelemetriaRealtime(),
          getAllarmiTelemetria(10),
          listaLavorazioni(),
          listaCampionamenti(),
          listaAnalisi(),
        ]);
      if (resSerb.status === "fulfilled") setSerbatoi(resSerb.value);
      if (resMasse.status === "fulfilled") setMasse(resMasse.value);
      if (resTel.status === "fulfilled") setTelemetria(resTel.value);
      if (resAllarmi.status === "fulfilled") setAllarmi(resAllarmi.value);
      if (resLav.status === "fulfilled") setLavorazioni(resLav.value);
      if (resCamp.status === "fulfilled") setCampionamenti(resCamp.value);
      if (resAnl.status === "fulfilled") setAnalisi(resAnl.value);
      setCaricamento(false);
    }

    caricaDashboard();
    const timerDati = setInterval(caricaDashboard, 10000);
    return () => clearInterval(timerDati);
  }, []);

  const riepilogoVini = raggruppaVini(masse);
  const campionamentiInAttesa = campionamenti.filter((c) => c.stato === "RICHIESTO");

  function gestisciTastiera(event, sezione) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onNaviga?.(sezione);
    }
  }

  return (
    <div className="dashboard-wrap">
      <section className="panel-card dashboard-clock">
        <h2 className="panel-title">Panoramica cantina</h2>
        <p className="muted-text">{formattaDataOra(adesso)}</p>
      </section>

      {caricamento && <p className="muted-text">Caricamento dashboard...</p>}
      <div className="dashboard-grid">
        <section
          className="panel-card dash-card dash-card-clickable"
          role="button"
          tabIndex={0}
          onClick={() => onNaviga?.("serbatoi")}
          onKeyDown={(e) => gestisciTastiera(e, "serbatoi")}
        >
          <div className="panel-header">
            <h3 className="panel-title">Serbatoi ({serbatoi.length})</h3>
            <span className="muted-text">Apri sezione</span>
          </div>
          {serbatoi.length === 0 ? (
            <p className="muted-text">Nessun serbatoio attivo.</p>
          ) : (
            <div className="dash-tanks-mini">
              {serbatoi.slice(0, 8).map((s) => {
                const perc = s.capacita_litri
                  ? Math.min(100, Math.round((s.volume_corrente_litri / s.capacita_litri) * 100))
                  : 0;
                const massa = trovaMassaSerbatoio(s, masse);
                const classeColore = coloreMassa(massa).toLowerCase();
                return (
                  <div key={s.codice} className="dash-tank-pill">
                    <div className="dash-tank-pill-head">
                      <strong>N° {s.codice}</strong>
                      <span className={s.stato === "OCCUPATO" ? "badge badge-warn" : "badge badge-ok"}>
                        {perc}%
                      </span>
                    </div>
                    <div className="dash-bar">
                      <div
                        className={`dash-bar-fill dash-bar-fill-${classeColore}`}
                        style={{ width: `${perc}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          className="panel-card dash-card dash-card-clickable"
          role="button"
          tabIndex={0}
          onClick={() => onNaviga?.("fermentazione")}
          onKeyDown={(e) => gestisciTastiera(e, "fermentazione")}
        >
          <div className="panel-header">
            <h3 className="panel-title">Telemetria Real-Time</h3>
            <span className="muted-text">Apri sezione</span>
          </div>
          {telemetria.length === 0 ? (
            <p className="muted-text">Nessuna lettura disponibile.</p>
          ) : (
            <ul className="dash-list">
              {telemetria.slice(0, 4).map((t) => (
                <li key={t.serbatoio_codice} className="dash-list-row">
                  <strong>{t.serbatoio_codice}</strong>
                  <span className="muted-text">
                    {t.ultima_lettura
                      ? `${t.ultima_lettura.temperatura} °C | ${t.ultima_lettura.densita}`
                      : "In attesa"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="dash-subbox">
            <strong>Log superamenti ({allarmi.length})</strong>
            {allarmi.length === 0 ? (
              <p className="muted-text">Tutti i parametri nella norma.</p>
            ) : (
              <ul className="dash-alarm-log">
                {allarmi.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <strong>{a.serbatoio_id}</strong>:{" "}
                    {a.dettaglio_allarme?.anomalie?.join(", ") || "Fuori soglia"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section
          className="panel-card dash-card dash-card-clickable"
          role="button"
          tabIndex={0}
          onClick={() => onNaviga?.("masse")}
          onKeyDown={(e) => gestisciTastiera(e, "masse")}
        >
          <div className="panel-header">
            <h3 className="panel-title">Riepilogo Vini ({masse.length})</h3>
            <span className="muted-text">Apri sezione</span>
          </div>
          {riepilogoVini.length === 0 ? (
            <p className="muted-text">Nessuna massa o vino registrato.</p>
          ) : (
            <ul className="dash-list">
              {riepilogoVini.slice(0, 6).map((v) => (
                <li key={v.chiave} className="dash-list-row">
                  <div>
                    <strong>{v.vitigno}</strong> ({v.annata})
                    <span className="muted-text"> - {v.lotti} lotti</span>
                  </div>
                  <div className="enologo-actions">
                    <span className="wine-badge">
                      <span className={`wine-dot wine-dot-${v.colore.toLowerCase()}`} />
                      {ETICHETTE_COLORE[v.colore]}
                    </span>
                    <span className="badge badge-ok">{v.tipo}</span>
                    <span className="muted-text">{v.litri} L</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className="panel-card dash-card dash-card-clickable"
          role="button"
          tabIndex={0}
          onClick={() => onNaviga?.("lavorazioni")}
          onKeyDown={(e) => gestisciTastiera(e, "lavorazioni")}
        >
          <div className="panel-header">
            <h3 className="panel-title">Ultime Lavorazioni ({lavorazioni.length})</h3>
            <span className="muted-text">Apri sezione</span>
          </div>
          {lavorazioni.length === 0 ? (
            <p className="muted-text">Nessuna lavorazione registrata.</p>
          ) : (
            <ul className="dash-list">
              {lavorazioni.slice(0, 5).map((lav) => (
                <li key={lav.id} className="dash-list-row">
                  <div>
                    <strong>{lav.massa_id}</strong>
                    {lav.tipo === "TRAVASO" && lav.serbatoio_destinazione && (
                      <span className="muted-text">
                        {" "}({lav.serbatoio_origine || "N/D"} {"->"} {lav.serbatoio_destinazione})
                      </span>
                    )}
                    {lav.tipo === "AGGIUNTA_PRODOTTO" && lav.prodotto && (
                      <span className="muted-text"> - {lav.prodotto}</span>
                    )}
                    {lav.tipo === "GENERICA" && lav.descrizione && (
                      <span className="muted-text"> - {lav.descrizione}</span>
                    )}
                  </div>
                  <span className="badge badge-ok">{lav.tipo}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className="panel-card dash-card dash-card-clickable"
          role="button"
          tabIndex={0}
          onClick={() => onNaviga?.("analisi")}
          onKeyDown={(e) => gestisciTastiera(e, "analisi")}
        >
          <div className="panel-header">
            <h3 className="panel-title">Analisi ({analisi.length})</h3>
            <span className="muted-text">Apri sezione</span>
          </div>
          <div className="dash-subbox">
            <div className="panel-header" style={{ marginBottom: 0 }}>
              <strong>Campionamenti in attesa</strong>
              <span
                className={
                  campionamentiInAttesa.length > 0 ? "badge badge-warn" : "badge badge-ok"
                }
              >
                {campionamentiInAttesa.length}
              </span>
            </div>
          </div>
          {analisi.length === 0 ? (
            <p className="muted-text">Nessuna analisi registrata.</p>
          ) : (
            <ul className="dash-list">
              {analisi.slice(0, 5).map((a) => (
                <li key={a.id} className="dash-list-row">
                  <div>
                    <strong>{a.massa_id}</strong>
                    <span className="muted-text">
                      {" "} - Alcol {a.grado_alcolico}% | pH {a.ph}
                    </span>
                  </div>
                  <span className="badge badge-ok">v{a.versione}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

