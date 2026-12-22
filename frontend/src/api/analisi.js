import { getToken, richiestaApi } from "./auth.js";

export function listaCampionamenti(filtri = {}, token = getToken()) {
  const params = new URLSearchParams();
  // filtri opzionali
  if (filtri.massa_id) params.set("massa_id", filtri.massa_id);
  if (filtri.stato) params.set("stato", filtri.stato);
  const query = params.toString() ? `?${params}` : "";
  return richiestaApi(`/analisi/campionamenti${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function richiediCampionamento(dati, token = getToken()) {
  return richiestaApi("/analisi/campionamenti", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}

export function listaAnalisi(filtri = {}, token = getToken()) {
  const params = new URLSearchParams();
  // filtri opzionali
  if (filtri.massa_id) params.set("massa_id", filtri.massa_id);
  if (filtri.includi_superate) params.set("includi_superate", "true");
  const query = params.toString() ? `?${params}` : "";
  return richiestaApi(`/analisi${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function inserisciAnalisi(dati, token = getToken()) {
  return richiestaApi("/analisi", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}

export function aggiornaAnalisi(analisiId, dati, token = getToken()) {
  return richiestaApi(`/analisi/${encodeURIComponent(analisiId)}/aggiorna`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}

export function storicoAnalisi(analisiId, token = getToken()) {
  return richiestaApi(`/analisi/${encodeURIComponent(analisiId)}/storico`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}




