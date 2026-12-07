import { useState } from "react";
import { aggiungiSerbatoio } from "../api/serbatoi.js";

const STATO_INIZIALE = {
  codice: "",
  nome: "",
  capacita_litri: "",
  materiale: "",
  note: "",
};

export default function NuovoSerbatoioForm({ onCreato }) {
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
    setCaricamento(true);
    try {
      const nuovo = await aggiungiSerbatoio({
        codice: form.codice.trim(),
        nome: form.nome.trim(),
        capacita_litri: Number(form.capacita_litri),
        materiale: form.materiale.trim(),
        note: form.note.trim() || null,
      });
      setForm(STATO_INIZIALE);
      setAperto(false);
      onCreato?.(nuovo);
    } catch (err) {
      setErrore(err.message || "Impossibile aggiungere il serbatoio");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="panel-card">
      <div
        className="panel-header"
        style={aperto ? undefined : { marginBottom: 0 }}
      >
        <h2 className="panel-title">Aggiungi nuovo serbatoio</h2>
        <button
          className="btn-secondary"
          type="button"
          aria-expanded={aperto}
          onClick={() => setAperto((prev) => !prev)}
        >
          {aperto ? "Chiudi" : "Apri modulo"}
        </button>
      </div>
    </section>
  );
}