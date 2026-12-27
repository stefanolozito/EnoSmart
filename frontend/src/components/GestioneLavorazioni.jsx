import { useEffect, useState } from "react";
import { listaLavorazioni } from "../api/lavorazioni.js";
import { listaMasse } from "../api/masse.js";
import { listaSerbatoi } from "../api/serbatoi.js";
import NuovaLavorazioneForm from "./NuovaLavorazioneForm.jsx";

export default function GestioneLavorazioni({ solaLettura = false }) {
  const [lavorazioni, setLavorazioni] = useState([]);
  const [masse, setMasse] = useState([]);
  const [serbatoiLiberi, setSerbatoiLiberi] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState("");
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  async function caricaDati() {
    setErrore("");
    const richieste = [listaLavorazioni(filtroTipo ? { tipo: filtroTipo } : {})];
    if (!solaLettura) {
      richieste.push(listaMasse(), listaSerbatoi());
    }

    const [resLav, resMasse, resSerb] = await Promise.allSettled(richieste);
    if (resLav.status === "fulfilled") {
      setLavorazioni(resLav.value);
    } else {
      setErrore(resLav.reason?.message || "Errore nel caricamento delle lavorazioni");
    }
    if (resMasse?.status === "fulfilled") setMasse(resMasse.value);
    if (resSerb?.status === "fulfilled") {
      setSerbatoiLiberi(resSerb.value.filter((s) => s.stato === "LIBERO"));
    }
    setCaricamento(false);
  }

  useEffect(() => {
    caricaDati();
  }, [filtroTipo, solaLettura]);

  return (
    <div className="manager-stack">
      {!solaLettura && (
        <NuovaLavorazioneForm
          masse={masse}
          serbatoiLiberi={serbatoiLiberi}
          onCreata={caricaDati}
        />
      )}
    </div>
  );
}
