import { getToken, richiestaApi } from "./auth.js";

export function listaLavorazioni(filtri = {}, token = getToken()) {
  const params = new URLSearchParams();
  if (filtri.massa_id) params.set("massa_id", filtri.massa_id);
  if (filtri.tipo) params.set("tipo", filtri.tipo);
  const query = params.toString() ? `?${params}` : "";
  return richiestaApi(`/lavorazioni${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function registraLavorazione(dati, token = getToken()) {
  return richiestaApi("/lavorazioni", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}
