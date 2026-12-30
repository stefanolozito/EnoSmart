import { getToken, richiestaApi } from "./auth.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export function listaLottiTracciabili(token = getToken()) {
  return richiestaApi("/tracciabilita", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getTracciabilitaMassa(
  massaId,
  { includiTelemetria = true, limiteTelemetria = 2500 } = {},
  token = getToken()
) {
  const codice = encodeURIComponent(massaId.trim().toUpperCase());
  const params = new URLSearchParams({
    includi_telemetria: String(includiTelemetria),
    limite_telemetria: String(limiteTelemetria),
  });
  return richiestaApi(`/tracciabilita/${codice}?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function scaricaPdfTracciabilita(massaId, token = getToken()) {
  const codice = massaId.trim().toUpperCase();
  const res = await fetch(
    `${API_URL}/tracciabilita/${encodeURIComponent(codice)}/pdf`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Impossibile scaricare il PDF");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `tracciabilita_${codice}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

