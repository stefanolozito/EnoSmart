import { useEffect, useState } from "react";
import { listaMasse, listaSerbatoi } from "../api/masse.js";
import NuovaMassaForm from "./NuovaMassaForm.jsx";

export default function GestioneMasse() {
  const [masse, setMasse] = useState([]);
  const [serbatoiLiberi, setSerbatoiLiberi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  async function caricaDati() {
    setErrore("");
    try {
      const [elencoMasse, elencoSerbatoi] = await Promise.all([
        listaMasse(),
        listaSerbatoi(),
      ]);
      setMasse(elencoMasse);
      setSerbatoiLiberi(elencoSerbatoi.filter((s) => s.stato === "LIBERO"));
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento delle masse");
    } finally {
      setCaricamento(false);
    }
  }

  useEffect(() => {
    caricaDati();
  }, []);

  function handleCreata() {
    caricaDati();
  }

  return (
    <div className="manager-stack">
      <NuovaMassaForm serbatoiLiberi={serbatoiLiberi} onCreata={handleCreata} />
    </div>
  );
}
