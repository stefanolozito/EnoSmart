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

  const isAllarmeAttivo = (v) =>
    v.stato === "OCCUPATO" &&
    Boolean(v.ultima_lettura?.fuori_soglia) &&
    v.ultima_lettura?.massa_id === v.massa_corrente_id;

  const allarmiAttivi = voci.filter(isAllarmeAttivo);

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

        {!caricamento && voci.length === 0 && (
          <p className="muted-text">Nessun serbatoio attivo da monitorare.</p>
        )}

        {voci.length > 0 && (
          <div className="telemetry-grid">
            {voci.map((v) => {
              const lettura = v.ultima_lettura;
              const inAllarme = isAllarmeAttivo(v);
              return (
                <article
                  key={v.serbatoio_codice}
                  className={
                    inAllarme ? "telemetry-card telemetry-card-alarm" : "telemetry-card"
                  }
                >
                  <div className="tank-card-head">
                    <strong>{v.serbatoio_codice} - {v.nome}</strong>
                    <span
                      className={
                        !lettura
                          ? "badge badge-warn"
                          : inAllarme
                            ? "badge badge-off"
                            : "badge badge-ok"
                      }
                    >
                      {!lettura
                        ? "In attesa"
                        : inAllarme
                          ? "Fuori soglia"
                          : "Nella norma"}
                    </span>
                  </div>

                  {lettura ? (
                    <div className="telemetry-metrics">
                      <div>
                        <span className="muted-text">Temperatura</span>
                        <strong>{lettura.temperatura} °C</strong>
                        {v.soglie && (
                          <span className="muted-text">
                            Soglia: {v.soglie.temp_min} - {v.soglie.temp_max} °C
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="muted-text">Densità</span>
                        <strong>{lettura.densita}</strong>
                        {v.soglie && (
                          <span className="muted-text">
                            Soglia: {v.soglie.densita_min} - {v.soglie.densita_max}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="muted-text">Nessuna lettura ricevuta dai sensori.</p>
                  )}

                  <div className="muted-text">
                    {v.massa_corrente_id ? `Lotto: ${v.massa_corrente_id}` : "Serbatoio libero"}
                    {lettura?.rilevato_il
                      ? ` | ${new Date(lettura.rilevato_il).toLocaleTimeString("it-IT")}`
                      : ""}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel-card">
        <h2 className="panel-title">Allarmi recenti ({allarmiRecenti.length})</h2>
        {allarmiRecenti.length === 0 ? (
          <p className="muted-text">Nessun allarme fuori soglia registrato.</p>
        ) : (
          <ul className="enologi-list">
            {allarmiRecenti.map((a) => {
              const d = a.dettaglio_allarme;
              const tempFuori =
                d != null && (a.temperatura < d.temp_min || a.temperatura > d.temp_max);
              const densFuori =
                d != null && (a.densita < d.densita_min || a.densita > d.densita_max);
              const stileAllarme = { color: "var(--danger)", fontWeight: 600 };

              return (
                <li key={a.id} className="enologo-row">
                  <div>
                    <strong>{a.serbatoio_id}</strong>
                    <div className="muted-text">
                      <span style={tempFuori ? stileAllarme : undefined}>
                        {a.temperatura} °C
                      </span>{" "}
                      | densità{" "}
                      <span style={densFuori ? stileAllarme : undefined}>
                        {a.densita}
                      </span>
                      {a.massa_id ? ` | Lotto: ${a.massa_id}` : ""}
                    </div>
                  </div>
                  <span className="muted-text">
                    {new Date(a.rilevato_il).toLocaleString("it-IT")}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}



