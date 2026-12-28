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

export default function TimelineTracciabilita({ eventi = [] }) {
  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">Cronologia completa ({eventi.length})</h2>
      </div>

      {eventi.length === 0 ? (
        <p className="muted-text">Nessun evento registrato per questo lotto.</p>
      ) : (
        <ol className="timeline-list">
          {eventi.map((ev, indice) => (
            <li key={ev.id || `${ev.tipo_evento}-${indice}`} className="timeline-item">
              <div className="timeline-head">
                <div>
                  <strong>{ETICHETTE_EVENTO[ev.tipo_evento] || ev.tipo_evento}</strong>
                  {ev.massa_id && <span className="muted-text"> - Lotto {ev.massa_id}</span>}
                </div>
                {ev.avvenuto_il && (
                  <span className="muted-text">
                    {new Date(ev.avvenuto_il).toLocaleString("it-IT")}
                  </span>
                )}
              </div>
              {ev.descrizione && <p className="timeline-detail">{ev.descrizione}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
