import { useCallback, useEffect, useState } from "react";
import { listaEsiti } from "../api/esiti.js";
import { listaMasse } from "../api/masse.js";
import NuovoEsitoForm from "./NuovoEsitoForm.jsx";

export default function GestioneEsiti({ solaLettura = false }) {
  const [esiti, setEsiti] = useState([]);
  const [masse, setMasse] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState("");
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  const caricaDati = useCallback(async () => {
    setErrore("");
    const richieste = [listaEsiti(filtroTipo ? { tipo_esito: filtroTipo } : {})];
    if (!solaLettura) richieste.push(listaMasse());

    const [resEsiti, resMasse] = await Promise.allSettled(richieste);
    if (resEsiti.status === "fulfilled") {
      setEsiti(resEsiti.value);
    } else {
      setErrore(resEsiti.reason?.message || "Errore nel caricamento degli esiti");
    }
    if (resMasse?.status === "fulfilled") setMasse(resMasse.value);
    setCaricamento(false);
  }, [filtroTipo, solaLettura]);

  useEffect(() => {
    caricaDati();
  }, [caricaDati]);

  return (
    <div className="manager-stack">
      {!solaLettura && <NuovoEsitoForm masse={masse} onCreato={caricaDati} />}
      {errore && <p className="form-error" role="alert">{errore}</p>}
      {caricamento && <p className="muted-text">Caricamento in corso...</p>}
    </div>
  );
}