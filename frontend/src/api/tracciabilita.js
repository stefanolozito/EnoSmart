import { getToken, richiestaApi } from "./auth.js";

export function getTracciabilitaMassa(codiceLotto, token = getToken()) {
  const codice = encodeURIComponent(codiceLotto.trim().toUpperCase());
  return richiestaApi(`/tracciabilita/${codice}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
