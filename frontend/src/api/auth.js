function risolviApiUrl() {
  const configurato = (import.meta.env.VITE_API_URL || "").trim();
  const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const porta = import.meta.env.VITE_BACKEND_PORT || "8000";
  if (configurato) {
    const isLocale = host === "localhost" || host === "127.0.0.1";
    if (!isLocale && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(configurato)) {
      return configurato.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)/i, `$1${host}`);
    }
    return configurato;
  }
  const protocollo = typeof window !== "undefined" ? window.location.protocol : "http:";
  return `${protocollo}//${host}:${porta}`;
}

export const API_URL = risolviApiUrl();
const TOKEN_KEY = "enosmart_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function salvaToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function rimuoviToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function estraiMessaggioErrore(data) {
  if (typeof data.detail === "string") {
    return data.detail;
  }
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail[0]?.msg || "Dati inseriti non validi";
  }
  return "Errore nella richiesta al server";
}

export async function richiestaApi(path, opzioni = {}) {
  const res = await fetch(`${API_URL}${path}`, opzioni);
  const data = await res.json().catch(() => ({})); // converte la risposta in json
  if (res.status === 401 && path !== "/auth/login") {
    rimuoviToken();
    window.dispatchEvent(new Event("enosmart:sessione-scaduta"));
  }
  if (!res.ok) {
    throw new Error(estraiMessaggioErrore(data));
  }
  return data;
}

export async function login(email, password) {
  const data = await richiestaApi("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (data.access_token) {
    salvaToken(data.access_token);
  }
  return data;
}

export function getProfilo(token = getToken()) {
  return richiestaApi("/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function cambiaPassword(passwordAttuale, nuovaPassword, token = getToken()) {
  return richiestaApi("/auth/cambia-password", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      password_attuale: passwordAttuale,
      nuova_password: nuovaPassword,
    }),
  });
}

export function logout() {
  rimuoviToken();
}

export function listaEnologi(token = getToken()) {
  return richiestaApi("/auth/enologi", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function creaEnologo({ email, password, nome, cognome }, token = getToken()) {
  return richiestaApi("/auth/enologi", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ email, password, nome, cognome }),
  });
}

export function aggiornaStatoEnologo(utenteId, attivo, token = getToken()) {
  return richiestaApi(`/auth/enologi/${utenteId}/stato`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ attivo }),
  });
}

export function anonimizzaUtentiGdpr(token = getToken()) {
  return richiestaApi("/auth/gdpr/anonimizza", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}