import { useCallback, useEffect, useState } from "react";
import { getAllarmiTelemetria, getTelemetriaRealtime } from "../api/telemetria.js";
import BannerAllarmi from "./BannerAllarmi.jsx";

const INTERVALLO_MS = 5000;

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

  return <div className="manager-stack" />;
}
