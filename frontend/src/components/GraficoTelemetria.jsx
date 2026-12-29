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

  return (
    <div style={{ width: "100%", height: 320 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dati} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#d8d5ce" />
          <XAxis dataKey="orario" minTickGap={40} tick={{ fontSize: 11 }} />
          <YAxis
            yAxisId="temp"
            unit=" °C"
            domain={["auto", "auto"]}
            tick={{ fontSize: 11 }}
          />
          <YAxis
            yAxisId="dens"
            orientation="right"
            domain={["auto", "auto"]}
            tick={{ fontSize: 11 }}
          />
          <Tooltip />
          <Legend />
          {soglie && (
            <>
              <ReferenceLine
                yAxisId="temp"
                y={soglie.temp_min}
                stroke="#b42318"
                strokeDasharray="4 4"
              />
              <ReferenceLine
                yAxisId="temp"
                y={soglie.temp_max}
                stroke="#b42318"
                strokeDasharray="4 4"
              />
            </>
          )}
          <Line
            yAxisId="temp"
            type="monotone"
            dataKey="temperatura"
            name="Temperatura (°C)"
            stroke="#b42318"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            yAxisId="dens"
            type="monotone"
            dataKey="densita"
            name="Densità"
            stroke="#6b1d2a"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

