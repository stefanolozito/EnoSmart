import { useEffect, useRef, useState } from "react";

const SEZIONI_MANAGER = [
  { id: "serbatoi", label: "Parco Serbatoi" },
  { id: "masse", label: "Gestione Masse" },
  { id: "fermentazione", label: "Controllo Fermentazione" },
  { id: "analisi", label: "Analisi" },
  { id: "lavorazioni", label: "Lavorazioni" },
  { id: "esiti", label: "Esiti" },
  { id: "tracciabilita", label: "Tracciabilita" },
];

const SEZIONI_ENOLOGO = [
  { id: "serbatoi", label: "Parco Serbatoi" },
  { id: "masse", label: "Masse" },
  { id: "fermentazione", label: "Controllo Fermentazione" },
  { id: "analisi", label: "Analisi" },
  { id: "lavorazioni", label: "Lavorazioni" },
  { id: "esiti", label: "Esiti" },
  { id: "tracciabilita", label: "Tracciabilita" },
];

export default function MenuNavigazione({ ruolo, sezioneAttiva, onSeleziona }) {
  const [aperto, setAperto] = useState(false);
  const contenitoreRef = useRef(null);
  const sezioni = ruolo === "MANAGER" ? SEZIONI_MANAGER : SEZIONI_ENOLOGO;
  const attivaNelMenu = sezioni.find((s) => s.id === sezioneAttiva);

  useEffect(() => {
    function chiudiSeFuori(event) {
      if (contenitoreRef.current && !contenitoreRef.current.contains(event.target)) {
        setAperto(false);
      }
    }
    document.addEventListener("mousedown", chiudiSeFuori);
    return () => document.removeEventListener("mousedown", chiudiSeFuori);
  }, []);

  function scegli(id) {
    onSeleziona(id);
    setAperto(false);
  }

  return (
    <nav className="topbar-nav" aria-label="Menu principale" ref={contenitoreRef}>
      <button
        type="button"
        className={sezioneAttiva === "dashboard" ? "menu-item menu-item-active" : "btn-secondary"}
        onClick={() => scegli("dashboard")}
      >
        Home
      </button>

      <div className="dropdown">
        <button
          type="button"
          className={attivaNelMenu ? "menu-item menu-item-active" : "btn-secondary"}
          aria-expanded={aperto}
          onClick={() => setAperto((prev) => !prev)}
        >
          {attivaNelMenu ? `Menu: ${attivaNelMenu.label}` : "Menu"}
        </button>

        {aperto && (
          <div className="dropdown-panel" role="menu">
            {sezioni.map((voce) => (
              <button
                key={voce.id}
                type="button"
                role="menuitem"
                className={
                  sezioneAttiva === voce.id
                    ? "dropdown-item dropdown-item-active"
                    : "dropdown-item"
                }
                onClick={() => scegli(voce.id)}
              >
                {voce.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
