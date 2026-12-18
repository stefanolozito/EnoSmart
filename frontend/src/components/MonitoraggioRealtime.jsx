import { useCallback, useEffect, useState } from "react";
import { getAllarmiTelemetria, getTelemetriaRealtime } from "../api/telemetria.js";
import BannerAllarmi from "./BannerAllarmi.jsx";

// intervallo polling sensori (in millisecondi)
const INTERVALLO_MS = 3000;

export default function MonitoraggioRealtime() {
  const [voci, setVoci] = useState([]);
  const [allarmiRecenti, setAllarmiRecenti] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");
  const [liveAttivo, setLiveAttivo] = useState(true);
  const [ultimoAggiornamento, setUltimoAggiornamento] = useState(null);

  const caricaTelemetria = useCallback(async () => {
    setErrore("");
    try {
      const [realtime, allarmi] = await Promise.all([
        getTelemetriaRealtime(),
        getAllarmiTelemetria(10).catch(() => []),
      ]);
      setVoci(realtime);
      setAllarmiRecenti(allarmi);
      setUltimoAggiornamento(new Date());
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento della telemetria");
    } finally {
      setCaricamento(false);
    }
  }, []);

  useEffect(() => {
    caricaTelemetria();
    if (!liveAttivo) return undefined;
    const timer = setInterval(caricaTelemetria, INTERVALLO_MS);
    return () => clearInterval(timer);
  }, [caricaTelemetria, liveAttivo]);

  const allarmiAttivi = voci.filter((v) => v.ultima_lettura?.fuori_soglia);

  return (
    <div className="manager-stack">
      <BannerAllarmi allarmiAttivi={allarmiAttivi} />

      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Monitoraggio fermentazione live</h2>
            {ultimoAggiornamento && (
              <p className="muted-text" style={{ margin: "0.2rem 0 0" }}>
                Ultimo aggiornamento: {ultimoAggiornamento.toLocaleTimeString("it-IT")}
              </p>
            )}
          </div>
          <div className="enologo-actions">
            <button
              className="btn-secondary"
              type="button"
              onClick={() => setLiveAttivo((prev) => !prev)}
            >
              {liveAttivo ? "Pausa live" : "Riprendi live"}
            </button>
            <button className="btn-secondary" type="button" onClick={caricaTelemetria}>
              Aggiorna
            </button>
          </div>
        </div>
        {errore && <p className="form-error" role="alert">{errore}</p>}
        {caricamento && <p className="muted-text">Caricamento in corso...</p>}
      </section>
    </div>
  );
}
