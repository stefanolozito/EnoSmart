import { useEffect, useState } from "react";
import { getProfilo, getToken, logout } from "./api/auth.js";
import { getAllarmiAttivi } from "./api/telemetria.js";
import BannerAllarmi from "./components/BannerAllarmi.jsx";
import CambiaPasswordForm from "./components/CambiaPasswordForm.jsx";
import GestioneAnalisi from "./components/GestioneAnalisi.jsx";
import GestioneEnologi from "./components/GestioneEnologi.jsx";
import GestioneMasse from "./components/GestioneMasse.jsx";
import GestioneSerbatoi from "./components/GestioneSerbatoi.jsx";
import GestioneSoglie from "./components/GestioneSoglie.jsx";
import LoginForm from "./components/LoginForm.jsx";
import MonitoraggioRealtime from "./components/MonitoraggioRealtime.jsx";

export default function App() {
  const [utente, setUtente] = useState(null);
  const [verificaSessione, setVerificaSessione] = useState(Boolean(getToken()));
  const [mostraCambioPassword, setMostraCambioPassword] = useState(false);
  const [sezioneManager, setSezioneManager] = useState("serbatoi");
  const [sezioneEnologo, setSezioneEnologo] = useState("serbatoi");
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
    setSezioneManager("serbatoi");
    setSezioneEnologo("serbatoi");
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
            {(utente.ruolo === "MANAGER" ? sezioneManager : sezioneEnologo) !==
              "monitoraggio" && <BannerAllarmi allarmiAttivi={allarmiGlobali} />}
            {utente.ruolo === "MANAGER" ? (
              <>
                <nav className="nav-tabs" aria-label="Sezioni Manager">
                  <button
                    className={
                      sezioneManager === "serbatoi"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneManager("serbatoi")}
                  >
                    Parco Serbatoi
                  </button>
                  <button
                    className={
                      sezioneManager === "masse"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneManager("masse")}
                  >
                    Gestione Masse
                  </button>
                  <button
                    className={
                      sezioneManager === "soglie"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneManager("soglie")}
                  >
                    Soglie
                  </button>
                  <button
                    className={
                      sezioneManager === "monitoraggio"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneManager("monitoraggio")}
                  >
                    Monitoraggio Live
                  </button>
                  <button
                    className={
                      sezioneManager === "analisi"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneManager("analisi")}
                  >
                    Analisi
                  </button>
                  <button
                    className={
                      sezioneManager === "enologi"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneManager("enologi")}
                  >
                    Gestione Enologi
                  </button>
                </nav>
                {sezioneManager === "serbatoi" && <GestioneSerbatoi />}
                {sezioneManager === "masse" && <GestioneMasse puoCreare />}
                {sezioneManager === "soglie" && <GestioneSoglie />}
                {sezioneManager === "monitoraggio" && <MonitoraggioRealtime />}
                {sezioneManager === "analisi" && <GestioneAnalisi solaLettura />}
                {sezioneManager === "enologi" && <GestioneEnologi />}
              </>
            ) : (
              <>
                <nav className="nav-tabs" aria-label="Sezioni Enologo">
                  <button
                    className={
                      sezioneEnologo === "serbatoi"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneEnologo("serbatoi")}
                  >
                    Parco Serbatoi
                  </button>
                  <button
                    className={
                      sezioneEnologo === "masse"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneEnologo("masse")}
                  >
                    Masse
                  </button>
                  <button
                    className={
                      sezioneEnologo === "soglie"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneEnologo("soglie")}
                  >
                    Soglie
                  </button>
                  <button
                    className={
                      sezioneEnologo === "monitoraggio"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneEnologo("monitoraggio")}
                  >
                    Monitoraggio Live
                  </button>
                  <button
                    className={
                      sezioneEnologo === "analisi"
                        ? "nav-tab nav-tab-active"
                        : "nav-tab"
                    }
                    type="button"
                    onClick={() => setSezioneEnologo("analisi")}
                  >
                    Analisi
                  </button>
                </nav>
                {sezioneEnologo === "serbatoi" && <GestioneSerbatoi solaLettura />}
                {sezioneEnologo === "masse" && <GestioneMasse />}
                {sezioneEnologo === "soglie" && <GestioneSoglie />}
                {sezioneEnologo === "monitoraggio" && <MonitoraggioRealtime />}
                {sezioneEnologo === "analisi" && <GestioneAnalisi />}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}