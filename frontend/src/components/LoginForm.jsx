import { useState } from "react";
import { login } from "../api/auth.js";

export default function LoginForm({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    setCaricamento(true);
    try {
      const data = await login(email.trim(), password);
      onLoginSuccess(data);
    } catch (err) {
      setErrore(err.message || "Credenziali non valide");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <section className="auth-card">
      <h1 className="auth-title">EnoSmart</h1>
      <p className="auth-subtitle">Accedi alla piattaforma gestionale di cantina</p>
    </section>
  );
}
