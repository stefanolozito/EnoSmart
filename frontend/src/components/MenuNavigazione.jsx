const VOCI_MANAGER = [
  { id: "dashboard", label: "Dashboard" },
  { id: "serbatoi", label: "Parco Serbatoi" },
  { id: "masse", label: "Gestione Masse" },
  { id: "soglie", label: "Soglie" },
  { id: "monitoraggio", label: "Monitoraggio Live" },
  { id: "enologi", label: "Gestione Enologi" },
];

const VOCI_ENOLOGO = [
  { id: "dashboard", label: "Dashboard" },
  { id: "serbatoi", label: "Parco Serbatoi" },
  { id: "masse", label: "Masse" },
  { id: "soglie", label: "Soglie" },
  { id: "monitoraggio", label: "Monitoraggio Live" },
];

export default function MenuNavigazione({ ruolo, sezioneAttiva, onSeleziona }) {
  const voci = ruolo === "MANAGER" ? VOCI_MANAGER : VOCI_ENOLOGO;

  return (
    <nav className="app-menu" aria-label="Menu principale">
      {voci.map((voce) => (
        <button
          key={voce.id}
          type="button"
          className={
            sezioneAttiva === voce.id ? "menu-item menu-item-active" : "menu-item"
          }
          onClick={() => onSeleziona(voce.id)}
        >
          {voce.label}
        </button>
      ))}
    </nav>
  );
}
