import { useEffect, useState } from "react";
import { listaMasse } from "../api/masse.js";
import { listaSerbatoi } from "../api/serbatoi.js";
import { getAllarmiAttivi, getTelemetriaRealtime } from "../api/telemetria.js";

function formattaDataOra(data) {
  return data.toLocaleString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function raggruppaVini(masse) {
  const gruppi = {};
  for (const m of masse) {
    const chiave = `${m.tipo}-${m.vitigno}-${m.annata}`;
    if (!gruppi[chiave]) {
      gruppi[chiave] = {
        chiave,
        tipo: m.tipo,
        vitigno: m.vitigno,
        annata: m.annata,
        lotti: 0,
        litri: 0,
      };
    }
    gruppi[chiave].lotti += 1;
    gruppi[chiave].litri += Number(m.volume_litri || 0);
  }
  return Object.values(gruppi).sort((a, b) => b.annata - a.annata);
}

export default function Dashboard({ onNaviga }) {
  const [adesso, setAdesso] = useState(() => new Date());
  const [serbatoi, setSerbatoi] = useState([]);
  const [masse, setMasse] = useState([]);
  const [telemetria, setTelemetria] = useState([]);
  const [allarmi, setAllarmi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);

  useEffect(() => {
    const timerOra = setInterval(() => setAdesso(new Date()), 10000);
    return () => clearInterval(timerOra);
  }, []);

  useEffect(() => {
    async function caricaDashboard() {
      const [resSerb, resMasse, resTel, resAllarmi] = await Promise.allSettled([
        listaSerbatoi(),
        listaMasse(),
        getTelemetriaRealtime(),
        getAllarmiAttivi(),
      ]);
      if (resSerb.status === "fulfilled") setSerbatoi(resSerb.value);
      if (resMasse.status === "fulfilled") setMasse(resMasse.value);
      if (resTel.status === "fulfilled") setTelemetria(resTel.value);
      if (resAllarmi.status === "fulfilled") setAllarmi(resAllarmi.value);
      setCaricamento(false);
    }

    caricaDashboard();
    const timerDati = setInterval(caricaDashboard, 10000);
    return () => clearInterval(timerDati);
  }, []);

  const riepilogoVini = raggruppaVini(masse);

  return (
    <div className="dashboard-wrap">
      <section className="panel-card dashboard-clock">
        <h2 className="panel-title">Panoramica cantina</h2>
        <p className="muted-text">{formattaDataOra(adesso)}</p>
      </section>

      {caricamento && <p className="muted-text">Caricamento dashboard...</p>}
      <div className="dashboard-grid" />
    </div>
  );
}
