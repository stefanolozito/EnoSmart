import { getToken, richiestaApi } from "./auth.js";

export function listaSerbatoi(includiRimossi = false, token = getToken()) {
  const query = includiRimossi ? "?includi_rimossi=true" : "";
  return richiestaApi(`/serbatoi${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function aggiungiSerbatoio(dati, token = getToken()) {
  return richiestaApi("/serbatoi", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}

export function rimuoviSerbatoio(codice, motivo = "", token = getToken()) {
  const params = motivo.trim()
    ? `?${new URLSearchParams({ motivo: motivo.trim() })}`
    : "";
  return richiestaApi(`/serbatoi/${encodeURIComponent(codice)}${params}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}


