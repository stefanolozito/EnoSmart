import { useState } from "react";

const TIPI_LAVORAZIONE = [
  { valore: "TRAVASO", label: "Travaso" },
  { valore: "FILTRAGGIO", label: "Filtraggio" },
  { valore: "PRODOTTO_ENOLOGICO", label: "Aggiunta prodotto enologico" },
  { valore: "GENERICA", label: "Lavorazione generica" },
];

const STATO_INIZIALE = {
  tipo: "TRAVASO",
  massa_id: "",
  serbatoio_destinazione: "",
  volume_litri: "",
  prodotto_enologico: "",
  dosaggio: "",
  note: "",
};

export default function NuovaLavorazioneForm({ masse = [], serbatoiLiberi = [], onCreata }) {
  const [aperto, setAperto] = useState(false);
  const [form, setForm] = useState(STATO_INIZIALE);
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  function aggiornaCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
  }

  return (
    <section className="panel-card">
      <div className="panel-header" style={aperto ? undefined : { marginBottom: 0 }}>
        <h2 className="panel-title">Registra nuova lavorazione</h2>
        <button className="btn-secondary" type="button" onClick={() => setAperto((p) => !p)}>
          {aperto ? "Chiudi" : "Apri modulo"}
        </button>
      </div>
    </section>
  );
}
