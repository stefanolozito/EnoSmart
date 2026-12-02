import { useState } from "react";
import { cambiaPassword } from "../api/auth.js";

const STATO_INIZIALE = { attuale: "", nuova: "", conferma: "" };
export default function CambiaPasswordForm({ obbligatorio = false, onCompletato }) {
  const [form, setForm] = useState(STATO_INIZIALE);
  const [errore, setErrore] = useState("");
  const [successo, setSuccesso] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    setSuccesso("");

    if (form.nuova !== form.conferma) {
      setErrore("Le password non coincidono");
      return;
    }

    setCaricamento(true);
    try {
      const res = await cambiaPassword(form.attuale, form.nuova);
      setForm(STATO_INIZIALE);
      setSuccesso(res.detail || "Password aggiornata!");
      onCompletato?.();
    } catch (err) {
      setErrore(err.message || "Impossibile aggiornare la password");
    } finally {
      setCaricamento(false);
    }
  }

  function aggiornaCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
  }

  return (
    
    <section className="panel-card">
      <h2 className="panel-title">Cambia password</h2>
      {obbligatorio && (
        <p className="muted-text">
          Primo accesso: imposta una nuova password per continuare.
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="pwd-attuale">Password attuale</label>
          <input
            id="pwd-attuale"
            type="password"
            value={form.attuale}
            onChange={(e) => aggiornaCampo("attuale", e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="pwd-nuova">Nuova password</label>
            <input
              id="pwd-nuova"
              type="password"
              value={form.nuova}
              onChange={(e) => aggiornaCampo("nuova", e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="pwd-conferma">Conferma nuova password</label>
            <input
              id="pwd-conferma"
              type="password"
              value={form.conferma}
              onChange={(e) => aggiornaCampo("conferma", e.target.value)}
              autoComplete="new-password"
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
        {successo && <p className="form-success">{successo}</p>}

        <button className="btn-primary" type="submit" disabled={caricamento}>
          {caricamento ? "Aggiornamento in corso..." : "Aggiorna password"}
        </button>
      </form>
    </section>
  );
}