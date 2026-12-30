import { useCallback, useEffect, useRef, useState } from "react";
import { listaSerbatoi } from "../api/serbatoi.js";
import { listaSoglie } from "../api/soglie.js";
import { getStoricoTelemetria } from "../api/telemetria.js";
import GraficoTelemetria from "./GraficoTelemetria.jsx";

export default function StoricoTelemetria({ versioneSoglie = 0 }) {
  const [serbatoi, setSerbatoi] = useState([]);
  const [soglieMap, setSoglieMap] = useState({});
  const [serbatoio, setSerbatoio] = useState("");
  const [limite, setLimite] = useState(2500);
  const [letture, setLetture] = useState([]);
  const [caricamento, setCaricamento] = useState(false);
  const [errore, setErrore] = useState("");
  const richiestaIdRef = useRef(0);

  const caricaSoglie = useCallback(() => {
    return listaSoglie()
      .then((elenco) => {
        setSoglieMap(Object.fromEntries(elenco.map((s) => [s.serbatoio_codice, s])));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    listaSerbatoi()
      .then((elencoSerb) => {
        setSerbatoi(elencoSerb);
        if (elencoSerb.length > 0) setSerbatoio(elencoSerb[0].codice);
      })
      .catch((err) => setErrore(err.message || "Errore nel caricamento serbatoi"));
  }, []);

  useEffect(() => {
    caricaSoglie();
  }, [caricaSoglie, versioneSoglie]);

  const caricaStorico = useCallback(async () => {
    if (!serbatoio) return;
    const reqId = richiestaIdRef.current + 1;
    richiestaIdRef.current = reqId;
    setErrore("");
    setCaricamento(true);
    try {
      const [dati] = await Promise.all([
        getStoricoTelemetria(serbatoio, { limite }),
        caricaSoglie(),
      ]);
      if (richiestaIdRef.current === reqId) setLetture(dati);
    } catch (err) {
      if (richiestaIdRef.current === reqId) {
        setLetture([]);
        setErrore(err.message || "Errore nel caricamento dello storico telemetrico");
      }
    } finally {
      if (richiestaIdRef.current === reqId) setCaricamento(false);
    }
  }, [serbatoio, limite, caricaSoglie]);

  useEffect(() => {
    caricaStorico();
  }, [caricaStorico]);

  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">
          Storico telemetrico ({letture.length} letture)
        </h2>
        <div className="enologo-actions">
          <select
            aria-label="Seleziona serbatoio storico"
            value={serbatoio}
            onChange={(e) => setSerbatoio(e.target.value)}
          >
            {serbatoi.length === 0 && <option value="">Nessun serbatoio</option>}
            {serbatoi.map((s) => (
              <option key={s.codice} value={s.codice}>
                {s.codice} - {s.nome}
              </option>
            ))}
          </select>
          <select
            aria-label="Numero massimo letture"
            value={limite}
            onChange={(e) => setLimite(Number(e.target.value))}
          >
            <option value={500}>Ultime 500</option>
            <option value={2500}>Ultime 2.500</option>
            <option value={5000}>Ultime 5.000</option>
          </select>
          <button className="btn-secondary" type="button" onClick={caricaStorico}>
            Aggiorna
          </button>
        </div>
      </div>

      {errore && <p className="form-error" role="alert">{errore}</p>}
      {caricamento ? (
        <p className="muted-text">Caricamento grafico in corso...</p>
      ) : (
        <GraficoTelemetria
          letture={letture}
          soglie={soglieMap[serbatoio] || null}
        />
      )}
    </section>
  );
}
