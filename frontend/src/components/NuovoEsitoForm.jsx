import { useState } from "react";
import { registraEsito } from "../api/esiti.js";

const TIPI_ESITO = [
  { valore: "CONFEZIONAMENTO", label: "Confezionamento" },
  { valore: "VENDITA_SFUSO", label: "Vendita sfuso" },
  { valore: "BLEND", label: "Blend" },
  { valore: "DISTRUZIONE", label: "Distruzione" },
];

const STATO_INIZIALE = {
  tipo_esito: "CONFEZIONAMENTO",
  massa_id: "",
  massa_destinazione_id: "",
  lotto_confezionamento: "",
  acquirente: "",
  motivo: "",
  note: "",
};

export default function NuovoEsitoForm({ masse = [], onCreato }) {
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
        <h2 className="panel-title">Registra esito finale</h2>
        <button className="btn-secondary" type="button" onClick={() => setAperto((p) => !p)}>
          {aperto ? "Chiudi" : "Apri modulo"}
        </button>
      </div>
    </section>
  );
}
