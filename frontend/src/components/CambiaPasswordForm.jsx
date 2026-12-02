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
      setErrore("Le nuove password non coincidono");
      return;
    }

    setCaricamento(true);
    try {
      const res = await cambiaPassword(form.attuale, form.nuova);
      setForm(STATO_INIZIALE);
      setSuccesso(res.detail || "Password aggiornata con successo");
      onCompletato?.();
    } catch (err) {
      setErrore(err.message || "Impossibile aggiornare la password");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="panel-card">
      <h2 className="panel-title">Cambia password</h2>
      {obbligatorio && (
        <p className="muted-text">
          Primo accesso: imposta una nuova password personale per continuare.
        </p>
      )}
    </section>
  );
}