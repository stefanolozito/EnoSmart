import { getToken, richiestaApi } from "./auth.js";

export function listaSerbatoi(token = getToken()) {
  return richiestaApi("/serbatoi", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function listaMasse(includiChiuse = false, token = getToken()) {
  const query = includiChiuse ? "?includi_chiuse=true" : "";
  return richiestaApi(`/masse${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function registraMassa(dati, token = getToken()) {
  return richiestaApi("/masse", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dati),
  });
}
