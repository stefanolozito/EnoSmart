import { getToken, richiestaApi } from "./auth.js";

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
