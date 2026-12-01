import { useEffect, useState } from "react";
import { getProfilo, getToken, logout } from "./api/auth.js";
import GestioneEnologi from "./components/GestioneEnologi.jsx";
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
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1 className="auth-title">
            {utente.ruolo === "MANAGER" ? "Area Manager" : "Area Enologo"}
          </h1>
          <p className="muted-text">
            {utente.nome} {utente.cognome} ({utente.email})
          </p>
        </div>
        <button className="btn-secondary" type="button" onClick={handleLogout}>
          Esci
        </button>
      </header>
      <main>
        {utente.ruolo === "MANAGER" ? (
          <GestioneEnologi />
        ) : (
          <section className="panel-card">
            <h2 className="panel-title">Pannello Enologo</h2>
            <p className="muted-text">
              Accesso attivo. Le funzioni di monitoraggio fermentazione, analisi e
              lavorazioni saranno disponibili nei prossimi moduli.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}