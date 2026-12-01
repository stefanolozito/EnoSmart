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
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="enologo-email">Email</label>
            <input
              id="enologo-email"
              type="email"
              value={form.email}
              onChange={(e) => aggiornaCampo("email", e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="enologo-password">Password iniziale</label>
            <input
              id="enologo-password"
              type="password"
              value={form.password}
              onChange={(e) => aggiornaCampo("password", e.target.value)}
              minLength={8}
              required
            />
          </div>
        </div>

        {errore && (
          <p className="form-error" role="alert">
            {errore}
          </p>
        )}

        <button className="btn-primary" type="submit" disabled={caricamento}>
          {caricamento ? "Registrazione in corso..." : "Registra enologo"}
        </button>
      </form>
    </section>
  );
}
