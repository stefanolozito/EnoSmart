function calcolaPercentuale(volume, capacita) {
  if (!capacita || capacita <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((volume / capacita) * 100)));
}

function classeStato(stato) {
  if (stato === "LIBERO") return "badge badge-ok";
  if (stato === "OCCUPATO") return "badge badge-warn";
  return "badge badge-off";
}

function trovaMassa(serbatoio, masse) {
  return masse.find(
    (m) =>
      (serbatoio.massa_corrente_id && m.id === serbatoio.massa_corrente_id) ||
      m.serbatoio_codice === serbatoio.codice
  );
}

export default function GrigliaSerbatoi({
  serbatoi = [],
  masse = [],
  solaLettura = false,
  onRimuovi,
}) {
  return (
    <div className="serbatoi-grid">
      {serbatoi.map((s) => {
        const percentuale = calcolaPercentuale(
          s.volume_corrente_litri,
          s.capacita_litri
        );
        const massa = trovaMassa(s, masse);

        return (
          <article
            key={s.codice}
            className={`tank-card tank-card-${s.stato.toLowerCase()}`}
          >
            <div className="tank-card-head">
              <strong>N° {s.codice}</strong>
              <span className={classeStato(s.stato)}>{s.stato}</span>
            </div>

            <div className="tank-visual" aria-label={`Riempimento ${percentuale}%`}>
              <div className="tank-cap" />
              <div className="tank-body">
                <div className="tank-fill" style={{ height: `${percentuale}%` }} />
                <span className="tank-percent">{percentuale}%</span>
              </div>
            </div>

            <div className="tank-info">
              <div className="tank-name">{s.nome}</div>
              {massa ? (
                <div className="tank-wine">
                  <strong>{massa.vitigno}</strong> ({massa.annata})
                </div>
              ) : (
                <div className="muted-text">
                  {s.massa_corrente_id ? `Lotto: ${s.massa_corrente_id}` : "Nessun vino"}
                </div>
              )}
              <div className="muted-text">
                {s.volume_corrente_litri} / {s.capacita_litri} L
              </div>
              <div className="muted-text">{s.materiale}</div>
            </div>

            {!solaLettura && s.stato !== "RIMOSSO" && onRimuovi && (
              <button
                className="btn-secondary"
                type="button"
                disabled={s.stato === "OCCUPATO"}
                onClick={() => onRimuovi(s)}
              >
                Rimuovi
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
