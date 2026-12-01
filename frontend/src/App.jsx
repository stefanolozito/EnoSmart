import { useEffect, useState } from "react";
import { getProfilo, getToken, logout } from "./api/auth.js";
import LoginForm from "./components/LoginForm.jsx";

export default function App() {
  const [utente, setUtente] = useState(null);
  const [verificaSessione, setVerificaSessione] = useState(Boolean(getToken()));

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    getProfilo(token)
      .then((profilo) => setUtente(profilo))
      .catch(() => logout())
      .finally(() => setVerificaSessione(false));
  }, []);

  async function handleLoginSuccess(data) {
    if (data.utente) {
      setUtente(data.utente);
      return;
    }
    const profilo = await getProfilo();
    setUtente(profilo);
  }

  function handleLogout() {
    logout();
    setUtente(null);
  }

  if (verificaSessione) {
    return (
      <main className="auth-page">
        <p>Verifica sessione in corso...</p>
      </main>
    );
  }

  if (!utente) {
    return (
      <main className="auth-page">
        <LoginForm onLoginSuccess={handleLoginSuccess} />
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1 className="auth-title">
          {utente.ruolo === "MANAGER" ? "Area Manager" : "Area Enologo"}
        </h1>
        <p className="auth-subtitle">
          {utente.nome} {utente.cognome} ({utente.email})
        </p>
        <button className="btn-primary" type="button" onClick={handleLogout}>
          Esci
        </button>
      </section>
    </main>
  );
}
