import { useCallback, useEffect, useState } from "react";
import { listaSerbatoi } from "../api/serbatoi.js";
import { listaSoglie } from "../api/soglie.js";
import { getStoricoTelemetria } from "../api/telemetria.js";
import GraficoTelemetria from "./GraficoTelemetria.jsx";

export default function StoricoTelemetria() {
  const [serbatoi, setSerbatoi] = useState([]);
  const [soglieMap, setSoglieMap] = useState({});
  const [serbatoio, setSerbatoio] = useState("");
  const [limite, setLimite] = useState(2500);
  const [letture, setLetture] = useState([]);
  const [caricamento, setCaricamento] = useState(false);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    Promise.all([listaSerbatoi(), listaSoglie().catch(() => [])])
      .then(([elencoSerb, elencoSoglie]) => {
        setSerbatoi(elencoSerb);
        setSoglieMap(Object.fromEntries(elencoSoglie.map((s) => [s.serbatoio_codice, s])));
        if (elencoSerb.length > 0) setSerbatoio(elencoSerb[0].codice);
      })
      .catch((err) => setErrore(err.message || "Errore nel caricamento serbatoi"));
  }, []);

  const caricaStorico = useCallback(async () => {
    if (!serbatoio) return;
    setErrore("");
    setCaricamento(true);
    try {
      setLetture(await getStoricoTelemetria(serbatoio, { limite }));
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento dello storico telemetrico");
    } finally {
      setCaricamento(false);
    }
  }, [serbatoio, limite]);

  useEffect(() => {
    caricaStorico();
  }, [caricaStorico]);

  return <section className="panel-card" />;
}


