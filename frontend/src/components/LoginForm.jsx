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
      <div className="brand-header" style={{ marginBottom: "0.35rem" }}>
        <img
          src="/logo-enosmart.png"
          alt="Logo EnoSmart"
          className="brand-logo brand-logo-login"
        />
        <h1 className="auth-title" style={{ margin: 0 }}>EnoSmart</h1>
      </div>
      <p className="auth-subtitle">Accedi alla piattaforma gestionale di cantina</p>
      <form onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="form-field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        {errore && (
          <p className="form-error" role="alert">
            {errore}
          </p>
        )}

        <button className="btn-primary" type="submit" disabled={caricamento}>
          {caricamento ? "Accesso in corso..." : "Accedi"}
        </button>
      </form>
    </section>
  );
}
