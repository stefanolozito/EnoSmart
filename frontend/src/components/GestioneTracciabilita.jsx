import { useEffect, useRef, useState } from "react";
import { listaSoglie } from "../api/soglie.js";
import {
  getTracciabilitaMassa,
  listaLottiTracciabili,
  scaricaPdfTracciabilita,
} from "../api/tracciabilita.js";
import GraficoTelemetria from "./GraficoTelemetria.jsx";
import TimelineTracciabilita from "./TimelineTracciabilita.jsx";

export default function GestioneTracciabilita() {
  const [lotti, setLotti] = useState([]);
  const [soglieMap, setSoglieMap] = useState({});
  const [codiceSelezionato, setCodiceSelezionato] = useState("");
  const [scheda, setScheda] = useState(null);
  const [caricamento, setCaricamento] = useState(false);
  const [downloadPdf, setDownloadPdf] = useState(false);
  const [errore, setErrore] = useState("");
  const richiestaIdRef = useRef(0);

  useEffect(() => {
    Promise.all([listaLottiTracciabili(), listaSoglie().catch(() => [])])
      .then(([dati, elencoSoglie]) => {
        setLotti(dati);
        setSoglieMap(Object.fromEntries(elencoSoglie.map((s) => [s.serbatoio_codice, s])));
      })
      .catch(() => setErrore("Impossibile caricare l'elenco dei lotti"));
  }, []);

  async function cercaTracciabilita(codice) {
    const reqId = richiestaIdRef.current + 1;
    richiestaIdRef.current = reqId;
    setCodiceSelezionato(codice);
    setErrore("");
    if (!codice) {
      setScheda(null);
      setCaricamento(false);
      return;
    }
    setCaricamento(true);
    try {
      const dati = await getTracciabilitaMassa(codice);
      if (richiestaIdRef.current === reqId) setScheda(dati);
    } catch (err) {
      if (richiestaIdRef.current === reqId) {
        setScheda(null);
        setErrore(err.message || "Impossibile recuperare la tracciabilita del lotto");
      }
    } finally {
      if (richiestaIdRef.current === reqId) setCaricamento(false);
    }
  }

  async function handleScaricaPdf() {
    const codice = scheda?.massa?.codice_lotto || codiceSelezionato;
    if (!codice) return;
    setErrore("");
    setDownloadPdf(true);
    try {
      await scaricaPdfTracciabilita(codice);
    } catch (err) {
      setErrore(err.message || "Impossibile scaricare il PDF");
    } finally {
      setDownloadPdf(false);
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
              <div className="enologo-actions">
                <span className="badge badge-ok">{scheda.massa?.stato || "TRACCIATO"}</span>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={downloadPdf}
                  onClick={handleScaricaPdf}
                >
                  {downloadPdf ? "Generazione PDF..." : "Scarica PDF"}
                </button>
              </div>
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

            <p className="muted-text">
              Campionamenti: {scheda.campionamenti?.length || 0} | Analisi:{" "}
              {scheda.analisi?.length || 0} | Lavorazioni: {scheda.lavorazioni?.length || 0} |
              Esiti: {scheda.esiti?.length || 0}
            </p>

            {scheda.esiti?.length > 0 && (
              <p className="muted-text">
                Esiti registrati:{" "}
                {scheda.esiti
                  .map((e) =>
                    [e.tipo, e.nuova_massa_id, e.lotto_confezionamento, e.acquirente, e.motivo]
                      .filter(Boolean)
                      .join(" - ")
                  )
                  .join(" ; ")}
              </p>
            )}

            {scheda.masse_origine?.length > 0 && (
              <div className="enologo-actions">
                <span className="muted-text">Masse di origine (blend):</span>
                {scheda.masse_origine.map((orig) => {
                  const codice = typeof orig === "string" ? orig : orig.codice_lotto || orig.id;
                  return (
                    <button
                      key={codice}
                      type="button"
                      className="btn-secondary"
                      onClick={() => cercaTracciabilita(codice)}
                    >
                      {codice}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {scheda.riepilogo_telemetria && (
            <section className="panel-card">
              <div className="panel-header">
                <h2 className="panel-title">Riepilogo telemetria</h2>
                <span
                  className={
                    scheda.riepilogo_telemetria.allarmi_fuori_soglia > 0
                      ? "badge badge-off"
                      : "badge badge-ok"
                  }
                >
                  Allarmi: {scheda.riepilogo_telemetria.allarmi_fuori_soglia || 0}
                </span>
              </div>
              <p className="muted-text">
                Letture: {scheda.riepilogo_telemetria.totale_letture || 0} | Temperatura:{" "}
                {scheda.riepilogo_telemetria.temp_min ?? "N/D"} /{" "}
                {scheda.riepilogo_telemetria.temp_max ?? "N/D"} °C (media{" "}
                {scheda.riepilogo_telemetria.temp_media ?? "N/D"} °C) | Densita:{" "}
                {scheda.riepilogo_telemetria.densita_min ?? "N/D"} /{" "}
                {scheda.riepilogo_telemetria.densita_max ?? "N/D"}
              </p>
              {scheda.telemetria?.length > 0 && (
                <GraficoTelemetria
                  letture={scheda.telemetria}
                  soglie={
                    soglieMap[scheda.massa?.serbatoio_codice] ||
                    soglieMap[scheda.telemetria[scheda.telemetria.length - 1]?.serbatoio_id] ||
                    null
                  }
                />
              )}
            </section>
          )}

          {scheda.analisi?.length > 0 && (
            <section className="panel-card">
              <h2 className="panel-title">Analisi di laboratorio ({scheda.analisi.length})</h2>
              <ul className="enologi-list">
                {scheda.analisi.map((a) => (
                  <li key={a.id} className="enologo-row">
                    <div>
                      <strong>{a.id}</strong> (v{a.versione})
                      <div className="muted-text">
                        Alcol: {a.grado_alcolico}% | pH: {a.ph} | Acidita tot.:{" "}
                        {a.acidita_totale} g/L | Vol.: {a.acidita_volatile} g/L
                      </div>
                      <div className="muted-text">
                        SO2 tot.: {a.so2_totale} mg/L | SO2 lib.: {a.so2_libera} mg/L |
                        Zuccheri: {a.zuccheri_residui} g/L
                      </div>
                      {a.note && <div className="muted-text">{a.note}</div>}
                    </div>
                    <div className="enologo-actions">
                      {a.superata && <span className="badge badge-warn">Superata</span>}
                      {a.rilevata_il && (
                        <span className="muted-text">
                          {new Date(a.rilevata_il).toLocaleString("it-IT")}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <TimelineTracciabilita
            key={scheda.massa?.id || codiceSelezionato}
            eventi={scheda.timeline || []}
          />
        </>
      )}
    </div>
  );
}

