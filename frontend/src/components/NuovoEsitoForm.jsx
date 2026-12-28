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

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    const payload = {
      tipo_esito: form.tipo_esito,
      massa_id: form.massa_id,
      note: form.note.trim() || null,
    };

    if (form.tipo_esito === "BLEND") {
      payload.massa_destinazione_id = form.massa_destinazione_id;
    }
    if (form.tipo_esito === "CONFEZIONAMENTO" && form.lotto_confezionamento.trim()) {
      payload.lotto_confezionamento = form.lotto_confezionamento.trim();
    }
    if (form.tipo_esito === "VENDITA_SFUSO" && form.acquirente.trim()) {
      payload.acquirente = form.acquirente.trim();
    }
    if (form.tipo_esito === "DISTRUZIONE") {
      payload.motivo = form.motivo.trim();
    }

    setCaricamento(true);
    try {
      const nuovo = await registraEsito(payload);
      setForm(STATO_INIZIALE);
      setAperto(false);
      onCreato?.(nuovo);
    } catch (err) {
      setErrore(err.message || "Impossibile registrare l'esito");
    } finally {
      setCaricamento(false);
    }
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


