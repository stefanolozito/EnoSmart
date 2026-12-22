import { useState } from "react";
import { richiediCampionamento } from "../api/analisi.js";

export default function RichiestaCampionamentoForm({ masseAttive = [], onCreato }) {
  const [aperto, setAperto] = useState(false);
  const [massaId, setMassaId] = useState("");
  const [note, setNote] = useState("");
  const [errore, setErrore] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrore("");
    setCaricamento(true);
    try {
      const nuovo = await richiediCampionamento({
        massa_id: massaId,
        note: note.trim() || null,
      });
      setMassaId("");
      setNote("");
      setAperto(false);
      onCreato?.(nuovo);
    } catch (err) {
      setErrore(err.message || "Impossibile richiedere il campionamento");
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
        <h2 className="panel-title">Richiedi campionamento</h2>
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

