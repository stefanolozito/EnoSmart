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
  return <div className="serbatoi-grid" />;
}
