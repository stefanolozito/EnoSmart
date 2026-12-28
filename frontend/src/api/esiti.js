import { getToken, richiestaApi } from "./auth.js";

export function listaEsiti(filtri = {}, token = getToken()) {
  const params = new URLSearchParams();
  if (filtri.massa_id) params.set("massa_id", filtri.massa_id);
  if (filtri.tipo_esito) params.set("tipo_esito", filtri.tipo_esito);
  const query = params.toString() ? `?${params}` : "";
  return richiestaApi(`/esiti${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function registraEsito(dati, token = getToken()) {
  return richiestaApi("/esiti", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}