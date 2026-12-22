import { useEffect, useRef, useState } from "react";

export default function MenuAreaPersonale({
  utente,
  sezioneAttiva,
  mostraCambioPassword,
  onApriEnologi,
  onToggleCambioPassword,
  onLogout,
}) {
  const [aperto, setAperto] = useState(false);
  const contenitoreRef = useRef(null);

  useEffect(() => {
    function chiudiSeFuori(event) {
      if (contenitoreRef.current && !contenitoreRef.current.contains(event.target)) {
        setAperto(false);
      }
    }
    document.addEventListener("mousedown", chiudiSeFuori);
    return () => document.removeEventListener("mousedown", chiudiSeFuori);
  }, []);

  return (
    <div className="dropdown" ref={contenitoreRef}>
      <button
        type="button"
        className="btn-secondary"
        aria-expanded={aperto}
        onClick={() => setAperto((prev) => !prev)}
      >
        Area personale
      </button>

      {aperto && (
        <div className="dropdown-panel dropdown-panel-right" role="menu">
          <div className="dropdown-meta">
            <strong>{utente.nome} {utente.cognome}</strong>
            <span className="muted-text">{utente.email}</span>
          </div>

          {!utente.cambio_password_richiesto && utente.ruolo === "MANAGER" && (
            <button
              type="button"
              role="menuitem"
              className={
                sezioneAttiva === "enologi"
                  ? "dropdown-item dropdown-item-active"
                  : "dropdown-item"
              }
              onClick={() => {
                onApriEnologi?.();
                setAperto(false);
              }}
            >
              Gestione Enologi
            </button>
          )}

          {!utente.cambio_password_richiesto && (
            <button
              type="button"
              role="menuitem"
              className="dropdown-item"
              onClick={() => {
                onToggleCambioPassword();
                setAperto(false);
              }}
            >
              {mostraCambioPassword ? "Chiudi cambio password" : "Cambia password"}
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            className="dropdown-item dropdown-item-danger"
            onClick={() => {
              setAperto(false);
              onLogout();
            }}
          >
            Esci
          </button>
        </div>
      )}
    </div>
  );
}
