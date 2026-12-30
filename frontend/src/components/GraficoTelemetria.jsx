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

function formattaTick(ts) {
  return new Date(ts).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formattaTooltip(ts) {
  return new Date(ts).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function preparaPunti(letture) {
  const n = letture.length;
  if (n === 0) return [];
  const passo = Math.max(1, Math.ceil(n / MAX_PUNTI_GRAFICO));
  const totaleAllarmi = letture.reduce((acc, l) => acc + (l.fuori_soglia ? 1 : 0), 0);
  const passoAllarmi = Math.max(1, Math.ceil(totaleAllarmi / (MAX_PUNTI_GRAFICO / 2)));

  let allarmiVisti = 0;
  const filtrati = [];
  for (let i = 0; i < n; i += 1) {
    const l = letture[i];
    const isEstremo = i === 0 || i === n - 1;
    const isCampione = i % passo === 0;
    let isAllarme = false;
    if (l.fuori_soglia) {
      isAllarme = allarmiVisti % passoAllarmi === 0;
      allarmiVisti += 1;
    }
    if (isEstremo || isCampione || isAllarme) {
      filtrati.push({
        ts: new Date(l.rilevato_il).getTime(),
        temperatura: Number(l.temperatura),
        densita: Number(l.densita),
      });
    }
  }
  return filtrati;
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
          <XAxis
            dataKey="ts"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tickFormatter={formattaTick}
            minTickGap={45}
            tick={{ fontSize: 11 }}
          />
          <YAxis
            yAxisId="temp"
            unit=" °C"
            domain={["auto", "auto"]}
            tick={{ fontSize: 11 }}
          />
          <YAxis
            yAxisId="dens"
            orientation="right"
            width={58}
            domain={["auto", "auto"]}
            tickFormatter={(v) => Number(v).toFixed(4)}
            tick={{ fontSize: 11 }}
          />
          <Tooltip labelFormatter={formattaTooltip} />
          <Legend />
          {soglie && (
            <ReferenceLine
              yAxisId="temp"
              y={soglie.temp_min}
              stroke="#b42318"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
              label={{ value: "T min", position: "insideTopLeft", fontSize: 10, fill: "#b42318" }}
            />
          )}
          {soglie && (
            <ReferenceLine
              yAxisId="temp"
              y={soglie.temp_max}
              stroke="#b42318"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
              label={{ value: "T max", position: "insideTopLeft", fontSize: 10, fill: "#b42318" }}
            />
          )}
          {soglie && (
            <ReferenceLine
              yAxisId="dens"
              y={soglie.densita_min}
              stroke="#6b1d2a"
              strokeDasharray="3 3"
              ifOverflow="extendDomain"
              label={{ value: "D min", position: "insideBottomRight", fontSize: 10, fill: "#6b1d2a" }}
            />
          )}
          {soglie && (
            <ReferenceLine
              yAxisId="dens"
              y={soglie.densita_max}
              stroke="#6b1d2a"
              strokeDasharray="3 3"
              ifOverflow="extendDomain"
              label={{ value: "D max", position: "insideTopRight", fontSize: 10, fill: "#6b1d2a" }}
            />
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
