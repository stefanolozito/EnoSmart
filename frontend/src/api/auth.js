const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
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

export async function richiestaApi(path, opzioni = {}) {
  const res = await fetch(`${API_URL}${path}`, opzioni);
  const data = await res.json().catch(() => ({})); // converte la risposta in json
  if (!res.ok) {
    throw new Error(data.detail || "Errore nella richiesta al server");
  }
  return data;
}