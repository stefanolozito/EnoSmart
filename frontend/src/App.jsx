import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function App() {
  const [stato, setStato] = useState("Verifica connessione in corso...");

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "ok" && data.database) {
          setStato("Backend e database operativi");
        } else {
          setStato("Servizio attivo con stato degradato");
        }
      })
      .catch(() => {
        setStato("Backend non raggiungibile!");
      });
  }, []);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem" }}>
      <h1>EnoSmart</h1>
      <p>Stato piattaforma: {stato}</p>
    </main>
  );
}

