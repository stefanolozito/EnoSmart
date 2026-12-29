import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const MAX_PUNTI_GRAFICO = 600;

function formattaEtichetta(iso) {
  return new Date(iso).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function preparaPunti(letture) {
  const passo = Math.max(1, Math.ceil(letture.length / MAX_PUNTI_GRAFICO));
  const filtrati = letture.filter(
    (l, i) => i === 0 || i === letture.length - 1 || i % passo === 0 || l.fuori_soglia
  );
  return filtrati.map((l) => ({
    orario: formattaEtichetta(l.rilevato_il),
    temperatura: Number(l.temperatura),
    densita: Number(l.densita),
  }));
}

export default function GraficoTelemetria({ letture = [], soglie = null }) {
  const dati = useMemo(() => preparaPunti(letture), [letture]);

  if (dati.length === 0) {
    return <p className="muted-text">Nessuna lettura storica disponibile.</p>;
  }

  return <div style={{ width: "100%", height: 320 }} />;
}


