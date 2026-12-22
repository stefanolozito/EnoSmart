import { useEffect, useState } from "react";
import { getProfilo, getToken, logout } from "./api/auth.js";
import { getAllarmiAttivi } from "./api/telemetria.js";
import BannerAllarmi from "./components/BannerAllarmi.jsx";
import CambiaPasswordForm from "./components/CambiaPasswordForm.jsx";
import Dashboard from "./components/Dashboard.jsx";
import GestioneEnologi from "./components/GestioneEnologi.jsx";
import GestioneMasse from "./components/GestioneMasse.jsx";
import GestioneSerbatoi from "./components/GestioneSerbatoi.jsx";
import GestioneSoglie from "./components/GestioneSoglie.jsx";
import LoginForm from "./components/LoginForm.jsx";
import MenuNavigazione from "./components/MenuNavigazione.jsx";
import MonitoraggioRealtime from "./components/MonitoraggioRealtime.jsx";

export default function App() {
  const [utente, setUtente] = useState(null);
  const [verificaSessione, setVerificaSessione] = useState(Boolean(getToken()));
  const [mostraCambioPassword, setMostraCambioPassword] = useState(false);
  const [sezione, setSezione] = useState("dashboard");
  const [allarmiGlobali, setAllarmiGlobali] = useState([]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    getProfilo(token)
      .then((profilo) => setUtente(profilo))
      .catch(() => logout())
      .finally(() => setVerificaSessione(false));
  }, []);

  useEffect(() => {
    if (!utente || utente.cambio_password_richiesto) {
      setAllarmiGlobali([]);
      return undefined;
    }

    const caricaAllarmi = () => {
      getAllarmiAttivi()
        .then((dati) => setAllarmiGlobali(dati))
        .catch(() => {});
    };

    caricaAllarmi();
    const timer = setInterval(caricaAllarmi, 5000);
    return () => clearInterval(timer);
  }, [utente]);

  
  async function handleLoginSuccess(data) {
    setSezione("dashboard");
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
    setMostraCambioPassword(false);
    setSezione("dashboard");
  }

  function handlePasswordAggiornata() {
    setUtente((prev) =>
      prev ? { ...prev, cambio_password_richiesto: false } : prev
    );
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
        <div className="topbar-actions">
          {!utente.cambio_password_richiesto && (
            <button
              className="btn-secondary"
              type="button"
              onClick={() => setMostraCambioPassword((prev) => !prev)}
            >
              {mostraCambioPassword ? "Chiudi cambio password" : "Cambia password"}
            </button>
          )}
          <button className="btn-secondary" type="button" onClick={handleLogout}>
            Esci
          </button>
        </div>
      </header>
      <main className="manager-stack">
        {utente.cambio_password_richiesto ? (
          <CambiaPasswordForm
            obbligatorio
            onCompletato={handlePasswordAggiornata}
          />
        ) : (
          <>
            {mostraCambioPassword && (
              <CambiaPasswordForm onCompletato={handlePasswordAggiornata} />
            )}
            {sezione !== "monitoraggio" && (
              <BannerAllarmi allarmiAttivi={allarmiGlobali} />
            )}
            <MenuNavigazione
              ruolo={utente.ruolo}
              sezioneAttiva={sezione}
              onSeleziona={setSezione}
            />
            {sezione === "dashboard" && <Dashboard onNaviga={setSezione} />}
            {sezione === "serbatoi" && (
              <GestioneSerbatoi solaLettura={utente.ruolo !== "MANAGER"} />
            )}
            {sezione === "masse" && (
              <GestioneMasse puoCreare={utente.ruolo === "MANAGER"} />
            )}
            {sezione === "soglie" && <GestioneSoglie />}
            {sezione === "monitoraggio" && <MonitoraggioRealtime />}
            {sezione === "enologi" && utente.ruolo === "MANAGER" && (
              <GestioneEnologi />
            )}
          </>
        )}
      </main>
    </div>
  );
}