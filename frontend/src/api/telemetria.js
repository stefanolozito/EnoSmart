import { getToken, richiestaApi } from "./auth.js";

export function getTelemetriaRealtime(token = getToken()) {
  return richiestaApi("/telemetria/realtime", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ultime 20 letture
export function getAllarmiTelemetria(limite = 20, token = getToken()) {
  const params = new URLSearchParams({ limite: String(limite) });
  return richiestaApi(`/telemetria/allarmi?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getStoricoTelemetria(serbatoioCodice, opzioni = {}, token = getToken()) {
  const params = new URLSearchParams();
  
  // filtri opzionali per ricerca avanzata
  if (opzioni.da) params.set("da", opzioni.da);
  if (opzioni.a) params.set("a", opzioni.a);
  if (opzioni.massa_id) params.set("massa_id", opzioni.massa_id);
  if (opzioni.limite) params.set("limite", String(opzioni.limite));

  const query = params.toString() ? `?${params}` : "";
  return richiestaApi(`/telemetria/${encodeURIComponent(serbatoioCodice)}/storico${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}




