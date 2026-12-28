import { useState } from "react";

const ETICHETTE_EVENTO = {
  MASSA_REGISTRATA: "Registrazione massa",
  MASSA_TRASFERITA: "Trasferimento massa",
  MASSA_CHIUSA: "Chiusura massa",
  LAVORAZIONE_REGISTRATA: "Lavorazione",
  CAMPIONAMENTO_RICHIESTO: "Campionamento richiesto",
  ANALISI_INSERITA: "Analisi di laboratorio",
  ANALISI_AGGIORNATA: "Aggiornamento analisi",
  ESITO_REGISTRATO: "Esito finale",
};

function categoriaEvento(ev) {
  if (ev.categoria) return ev.categoria;
  const tipo = ev.tipo_evento || "";
  if (tipo.startsWith("LAVORAZIONE") || tipo === "MASSA_TRASFERITA") return "LAVORAZIONE";
  if (tipo.startsWith("ANALISI") || tipo.startsWith("CAMPIONAMENTO")) return "ANALISI";
  if (tipo.startsWith("ESITO") || tipo === "MASSA_CHIUSA") return "ESITO";
  return "MASSA";
}

function riassumiDettagli(ev) {
  if (ev.descrizione) return ev.descrizione;
  const d = ev.dati || {};
  const parti = [];
  if (d.tipo) parti.push(d.tipo);
  if (d.vitigno) parti.push(`${d.vitigno}${d.annata ? ` (${d.annata})` : ""}`);
  if (d.serbatoio_codice) parti.push(`Serbatoio ${d.serbatoio_codice}`);
  if (d.serbatoio_origine || d.serbatoio_destinazione) {
    parti.push(`${d.serbatoio_origine || "N/D"} -> ${d.serbatoio_destinazione || "N/D"}`);
  }
  if (d.volume_litri) parti.push(`${d.volume_litri} L`);
  if (d.prodotto) parti.push(`${d.prodotto} (${d.quantita || ""} ${d.unita_misura || ""})`.trim());
  if (d.grado_alcolico !== undefined) parti.push(`Alcol ${d.grado_alcolico}%, pH ${d.ph}`);
  if (d.lotto_confezionamento) parti.push(`Lotto ${d.lotto_confezionamento}`);
  if (d.acquirente) parti.push(`Acquirente: ${d.acquirente}`);
  if (d.motivo) parti.push(d.motivo);
  if (d.descrizione) parti.push(d.descrizione);
  if (d.note) parti.push(d.note);
  return parti.join(" | ");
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
          <option value="MASSA">Origine e masse</option>
          <option value="LAVORAZIONE">Lavorazioni e travasi</option>
          <option value="ANALISI">Campionamenti e analisi</option>
          <option value="ESITO">Esiti e chiusura</option>
        </select>
      </div>

      {filtrati.length === 0 ? (
        <p className="muted-text">Nessun evento disponibile per questo filtro.</p>
      ) : (
        <ol className="timeline-list">
          {filtrati.map((ev, indice) => {
            const dettagli = riassumiDettagli(ev);
            return (
              <li key={ev.id || `${ev.tipo_evento}-${indice}`} className="timeline-item">
                <div className="timeline-head">
                  <div>
                    <strong>{ETICHETTE_EVENTO[ev.tipo_evento] || ev.tipo_evento}</strong>
                    {ev.massa_id && <span className="muted-text"> - Lotto {ev.massa_id}</span>}
                  </div>
                  <div className="enologo-actions">
                    <span className="badge badge-ok">{categoriaEvento(ev)}</span>
                    {ev.avvenuto_il && (
                      <span className="muted-text">
                        {new Date(ev.avvenuto_il).toLocaleString("it-IT")}
                      </span>
                    )}
                  </div>
                </div>
                {dettagli && <p className="timeline-detail">{dettagli}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
