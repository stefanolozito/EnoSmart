import { getToken, richiestaApi } from "./auth.js";

export function listaSoglie(token = getToken()) {
  return richiestaApi("/soglie", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function configuraSoglie(dati, token = getToken()) {
  return richiestaApi("/soglie", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}

