import { useState } from "react";
import { creaEnologo } from "../api/auth.js";

const STATO_INIZIALE = { nome: "", cognome: "", email: "", password: "" };

export default function NuovoEnologoForm({ onCreato }) {
  const [form, setForm] = useState(STATO_INIZIALE);
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    setCaricamento(true);
    try {
      const nuovo = await creaEnologo({
        nome: form.nome.trim(),
        cognome: form.cognome.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      setForm(STATO_INIZIALE);
      onCreato?.(nuovo);
    } catch (err) {
      setErrore(err.message || "Impossibile registrare l'enologo");
    } finally {
      setCaricamento(false);
    }
  }

  function aggiornaCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
  }

  return (
    <section className="panel-card">
      <h2 className="panel-title">Registra nuovo enologo</h2>

      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="enologo-nome">Nome</label>
            <input
              id="enologo-nome"
              type="text"
              value={form.nome}
              onChange={(e) => aggiornaCampo("nome", e.target.value)}
              maxLength={100}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="enologo-cognome">Cognome</label>
            <input
              id="enologo-cognome"
              type="text"
              value={form.cognome}
              onChange={(e) => aggiornaCampo("cognome", e.target.value)}
              maxLength={100}
              required
            />
          </div>
        </div>
      </form>
    </section>
  );
}
