import { useState } from "react";

const ETICHETTE_EVENTO = {
  MASSA_REGISTRATA: "Registrazione massa",
  MASSA_TRASFERITA: "Trasferimento massa",
  MASSA_VOLUME_AGGIORNATO: "Aggiornamento volume massa",
  MASSA_CHIUSA: "Chiusura massa",
  LAVORAZIONE_REGISTRATA: "Lavorazione",
  CAMPIONAMENTO_RICHIESTO: "Campionamento richiesto",
  ANALISI_INSERITA: "Analisi di laboratorio",
  ANALISI_AGGIORNATA: "Aggiornamento analisi",
  ESITO_REGISTRATO: "Esito finale",
  SOGLIE_CONFIGURATE: "Soglie configurate",
  ALLARME_TELEMETRIA: "Allarme telemetria",
};

function categoriaEvento(ev) {
  if (ev.categoria) return ev.categoria;
  const tipo = ev.tipo_evento || "";
  if (tipo.startsWith("LAVORAZIONE") || tipo === "MASSA_TRASFERITA") return "LAVORAZIONE";
  if (tipo.startsWith("ANALISI") || tipo.startsWith("CAMPIONAMENTO")) return "ANALISI";
  if (tipo.startsWith("ESITO") || tipo === "MASSA_CHIUSA") return "ESITO";
  if (tipo.startsWith("SOGLIE")) return "SOGLIE";
  return "MASSA";
}

function riassumiDettagli(ev) {
  if (typeof ev.dettagli === "string") return ev.dettagli;
  if (ev.descrizione) return ev.descrizione;
  const d = (ev.dettagli && typeof ev.dettagli === "object" ? ev.dettagli : ev.dati) || {};
  const parti = [];
  if (d.tipo) parti.push(d.tipo);
  if (d.colore) parti.push(d.colore);
  if (d.vitigno) parti.push(`${d.vitigno}${d.annata ? ` (${d.annata})` : ""}`);
  if (d.serbatoio_codice) parti.push(`Serbatoio ${d.serbatoio_codice}`);
  if (d.serbatoio_origine && d.serbatoio_destinazione) {
    parti.push(`${d.serbatoio_origine} -> ${d.serbatoio_destinazione}`);
  } else if (d.serbatoio_destinazione) {
    parti.push(`Destinazione ${d.serbatoio_destinazione}`);
  }
  if (d.volume_totale_litri !== undefined && d.volume_totale_litri !== null) {
    parti.push(`${d.volume_totale_litri} L`);
  } else if (d.volume_litri !== undefined && d.volume_litri !== null) {
    parti.push(`${d.volume_litri} L`);
  }
  if (d.nuova_massa_id) parti.push(`Nuovo lotto ${d.nuova_massa_id}`);
  if (d.prodotto) parti.push(`${d.prodotto} (${d.quantita || ""} ${d.unita_misura || ""})`.trim());
  if (d.grado_alcolico !== undefined) {
    parti.push(
      `Alcol ${d.grado_alcolico}% | pH ${d.ph} | Ac. tot. ${d.acidita_totale} g/L | ` +
        `Ac. vol. ${d.acidita_volatile} g/L | SO2 tot/lib ${d.so2_totale}/${d.so2_libera} mg/L | ` +
        `Zuccheri ${d.zuccheri_residui} g/L`
    );
  }
  if (Array.isArray(d.anomalie)) {
    if (d.temperatura !== undefined) parti.push(`${d.temperatura} °C`);
    if (d.densita !== undefined) parti.push(`Densita ${d.densita}`);
    parti.push(d.anomalie.join(", "));
  } else if (d.temp_min !== undefined || d.densita_min !== undefined) {
    parti.push(`Temp ${d.temp_min}-${d.temp_max} °C | Densita ${d.densita_min}-${d.densita_max}`);
  }
  if (d.lotto_confezionamento) parti.push(`Lotto ${d.lotto_confezionamento}`);
  if (d.acquirente) parti.push(`Acquirente: ${d.acquirente}`);
  if (d.motivo) parti.push(d.motivo);
  if (d.descrizione) parti.push(d.descrizione);
  if (d.note) parti.push(d.note);
  if (parti.length > 0) return parti.join(" | ");
  return Object.entries(d)
    .filter(([, val]) => val !== null && val !== undefined && val !== "")
    .map(([chiave, val]) => `${chiave}: ${typeof val === "object" ? JSON.stringify(val) : val}`)
    .join(" | ");
}

export default function TimelineTracciabilita({ eventi = [] }) {
  const [filtro, setFiltro] = useState("TUTTI");
  const filtrati =
    filtro === "TUTTI" ? eventi : eventi.filter((ev) => categoriaEvento(ev) === filtro);

  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">Cronologia completa ({filtrati.length})</h2>
        <select
          aria-label="Filtra eventi per categoria"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
        >
          <option value="TUTTI">Tutte le fasi</option>
          <option value="MASSA">Massa</option>
          <option value="CAMPIONAMENTO">Campionamento</option>
          <option value="ANALISI">Analisi</option>
          <option value="LAVORAZIONE">Lavorazione</option>
          <option value="ESITO">Esito</option>
          <option value="SOGLIE">Soglie</option>
          <option value="ALLARME">Allarme</option>
        </select>
      </div>

      {filtrati.length === 0 ? (
        <p className="muted-text">Nessun evento disponibile per questo filtro.</p>
      ) : (
        <ol className="timeline-list">
          {filtrati.map((ev, indice) => {
            const dettagli = riassumiDettagli(ev);
            const categoria = categoriaEvento(ev);
            return (
              <li
                key={ev.evento_id || ev.id || `${ev.tipo_evento}-${indice}`}
                className="timeline-item"
              >
                <div className="timeline-head">
                  <div>
                    <strong>{ev.titolo || ETICHETTE_EVENTO[ev.tipo_evento] || ev.tipo_evento}</strong>
                    {ev.entita_id && !String(ev.titolo || "").includes(ev.entita_id) && (
                      <span className="muted-text"> - {ev.entita_id}</span>
                    )}
                  </div>
                  <div className="enologo-actions">
                    <span className={categoria === "ALLARME" ? "badge badge-off" : "badge badge-ok"}>
                      {categoria}
                    </span>
                    {ev.avvenuto_il && (
                      <span className="muted-text">
                        {new Date(ev.avvenuto_il).toLocaleString("it-IT")}
                      </span>
                    )}
                  </div>
                </div>
                {dettagli && <p className="timeline-detail">{dettagli}</p>}
                {ev.operatore && <p className="timeline-detail">Operatore: {ev.operatore}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
