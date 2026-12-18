import { getToken, richiestaApi } from "./auth.js";

export function listaSoglie(token = getToken()) {
  return richiestaApi("/soglie", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function dettaglioSoglie(serbatoioCodice, token = getToken()) {
  return richiestaApi(`/soglie/${encodeURIComponent(serbatoioCodice)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function configuraSoglie(serbatoioCodice, dati, token = getToken()) {
  return richiestaApi(`/soglie/${encodeURIComponent(serbatoioCodice)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}
