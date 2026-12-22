import { getToken, richiestaApi } from "./auth.js";

export async function getTelemetriaRealtime(token = getToken()) {
  const headers = { Authorization: `Bearer ${token}` };
  const [serbatoi, soglie, letture] = await Promise.all([
    richiestaApi("/serbatoi", { headers }),
    richiestaApi("/soglie", { headers }).catch(() => []),
    richiestaApi("/telemetria/realtime", { headers }),
  ]);

  const mappaSoglie = Object.fromEntries(
    soglie.map((s) => [s.serbatoio_codice, s])
  );
  const mappaLetture = Object.fromEntries(
    letture.map((l) => [l.serbatoio_id, l])
  );

  return serbatoi.map((s) => ({
    serbatoio_codice: s.codice,
    nome: s.nome,
    stato: s.stato,
    massa_corrente_id: s.massa_corrente_id,
    soglie: mappaSoglie[s.codice] || null,
    ultima_lettura: mappaLetture[s.codice] || null,
  }));
}

export function getAllarmiAttivi(token = getToken()) {
  return richiestaApi("/telemetria/realtime?solo_allarmi=true", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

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




