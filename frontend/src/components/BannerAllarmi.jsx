function formattaDettaglio(dettaglio) {
  if (!dettaglio) return "";
  if (typeof dettaglio === "string") return dettaglio;
  if (Array.isArray(dettaglio.anomalie) && dettaglio.anomalie.length > 0) {
    return dettaglio.anomalie.join(", ");
  }
  if (Array.isArray(dettaglio.violazioni) && dettaglio.violazioni.length > 0) {
    return dettaglio.violazioni.join(", ");
  }
  if (dettaglio.messaggio) return dettaglio.messaggio;
  return "";
}

// formatta orario da ISO string a hh:mm:ss
function formattaOrario(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("it-IT");
}

export default function BannerAllarmi({ allarmiAttivi = [] }) {
  // se non ci sono allarmi attivi, non mostrare nulla
  if (allarmiAttivi.length === 0) return null;

  return (
    <section className="alert-banner" role="alert">
      <strong className="alert-banner-title">
        Allarme fuori soglia ({allarmiAttivi.length}{" "}
        {allarmiAttivi.length === 1 ? "serbatoio" : "serbatoi"})
      </strong>
      <ul className="alert-banner-list">
        {allarmiAttivi.map((item) => {
          const lettura = item.ultima_lettura || item;
          const codice = item.serbatoio_codice || lettura.serbatoio_id;
          const dettaglio = formattaDettaglio(lettura.dettaglio_allarme);
          return (
            <li key={codice}>
              <strong>{codice}</strong>: {lettura.temperatura} °C | densità{" "}
              {lettura.densita}
              {dettaglio ? ` (${dettaglio})` : ""}
              {lettura.rilevato_il ? ` - ${formattaOrario(lettura.rilevato_il)}` : ""}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

