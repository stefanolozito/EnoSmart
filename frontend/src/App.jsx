import { useEffect, useState } from "react";
import { getProfilo, getToken, logout } from "./api/auth.js";
import { getAllarmiAttivi } from "./api/telemetria.js";
import BannerAllarmi from "./components/BannerAllarmi.jsx";
import CambiaPasswordForm from "./components/CambiaPasswordForm.jsx";
import Dashboard from "./components/Dashboard.jsx";
import GestioneAnalisi from "./components/GestioneAnalisi.jsx";
import GestioneEnologi from "./components/GestioneEnologi.jsx";
import GestioneEsiti from "./components/GestioneEsiti.jsx";
import GestioneLavorazioni from "./components/GestioneLavorazioni.jsx";
import GestioneMasse from "./components/GestioneMasse.jsx";
import GestioneSerbatoi from "./components/GestioneSerbatoi.jsx";
import GestioneSoglie from "./components/GestioneSoglie.jsx";
import GestioneTracciabilita from "./components/GestioneTracciabilita.jsx";
import LoginForm from "./components/LoginForm.jsx";
import MenuAreaPersonale from "./components/MenuAreaPersonale.jsx";
import MenuNavigazione from "./components/MenuNavigazione.jsx";
import MonitoraggioRealtime from "./components/MonitoraggioRealtime.jsx";
import StoricoTelemetria from "./components/StoricoTelemetria.jsx";

export default function App() {
  const [utente, setUtente] = useState(null);
  const [verificaSessione, setVerificaSessione] = useState(Boolean(getToken()));
  const [mostraCambioPassword, setMostraCambioPassword] = useState(false);
  const [sezione, setSezione] = useState("dashboard");
  const [allarmiGlobali, setAllarmiGlobali] = useState([]);
  const [versioneSoglie, setVersioneSoglie] = useState(0);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    getProfilo(token)
      .then((profilo) => setUtente(profilo))
      .catch(() => logout())
      .finally(() => setVerificaSessione(false));
  }, []);

  useEffect(() => {
    function onSessioneScaduta() {
      setUtente(null);
      setMostraCambioPassword(false);
      setAllarmiGlobali([]);
      setSezione("dashboard");
    }
    window.addEventListener("enosmart:sessione-scaduta", onSessioneScaduta);
    return () => window.removeEventListener("enosmart:sessione-scaduta", onSessioneScaduta);
  }, []);

  useEffect(() => {
    document.body.classList.remove("tema-manager", "tema-enologo");
    if (utente?.ruolo === "MANAGER") document.body.classList.add("tema-manager");
    if (utente?.ruolo === "ENOLOGO") document.body.classList.add("tema-enologo");
    return () => document.body.classList.remove("tema-manager", "tema-enologo");
  }, [utente?.ruolo]);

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
        <div className="brand-header">
          <img
            src="/logo-enosmart.png"
            alt="Logo EnoSmart"
            className={
              utente.ruolo === "ENOLOGO"
                ? "brand-logo brand-logo-enologo"
                : "brand-logo"
            }
          />
          <div>
            <h1 className="auth-title">EnoSmart</h1>
            <p className="muted-text" style={{ margin: 0 }}>
              {utente.ruolo === "MANAGER" ? "Area Manager" : "Area Enologo"}
            </p>
          </div>
        </div>
        <div className="topbar-actions">
          {!utente.cambio_password_richiesto && (
            <MenuNavigazione
              ruolo={utente.ruolo}
              sezioneAttiva={sezione}
              onSeleziona={setSezione}
            />
          )}
          <MenuAreaPersonale
            utente={utente}
            sezioneAttiva={sezione}
            mostraCambioPassword={mostraCambioPassword}
            onApriEnologi={() => setSezione("enologi")}
            onToggleCambioPassword={() => setMostraCambioPassword((prev) => !prev)}
            onLogout={handleLogout}
          />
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
            {sezione !== "fermentazione" && (
              <BannerAllarmi allarmiAttivi={allarmiGlobali} />
            )}
            {sezione === "dashboard" && <Dashboard onNaviga={setSezione} />}
            {sezione === "serbatoi" && (
              <GestioneSerbatoi solaLettura={utente.ruolo !== "MANAGER"} />
            )}
            {sezione === "masse" && (
              <GestioneMasse puoCreare={utente.ruolo === "MANAGER"} />
            )}
            {sezione === "fermentazione" && (
              <>
                <MonitoraggioRealtime />
                <StoricoTelemetria versioneSoglie={versioneSoglie} />
                <GestioneSoglie
                  onSoglieAggiornate={() => setVersioneSoglie((v) => v + 1)}
                />
              </>
            )}
            {sezione === "analisi" && (
              <GestioneAnalisi solaLettura={utente.ruolo !== "ENOLOGO"} />
            )}
            {sezione === "lavorazioni" && (
              <GestioneLavorazioni solaLettura={utente.ruolo !== "MANAGER"} />
            )}
            {sezione === "esiti" && (
              <GestioneEsiti solaLettura={utente.ruolo !== "MANAGER"} />
            )}
            {sezione === "tracciabilita" && <GestioneTracciabilita />}
            {sezione === "enologi" && utente.ruolo === "MANAGER" && (
              <GestioneEnologi />
            )}
          </>
        )}
      </main>
    </div>
  );
}
