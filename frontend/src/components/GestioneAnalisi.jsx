import { useCallback, useEffect, useState } from "react";
import { listaAnalisi, listaCampionamenti } from "../api/analisi.js";
import { listaMasse } from "../api/masse.js";

export default function GestioneAnalisi({ solaLettura = false }) {
  const [campionamenti, setCampionamenti] = useState([]);
  const [analisi, setAnalisi] = useState([]);
  const [masseAttive, setMasseAttive] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  const caricaDati = useCallback(async () => {
    setErrore("");
    try {
      const [camp, anl, masse] = await Promise.all([
        listaCampionamenti(),
        listaAnalisi(),
        solaLettura ? Promise.resolve([]) : listaMasse().catch(() => []),
      ]);
      setCampionamenti(camp);
      setAnalisi(anl);
      setMasseAttive(masse);
    } catch (err) {
      setErrore(err.message || "Errore nel caricamento delle analisi");
    } finally {
      setCaricamento(false);
    }
  }, [solaLettura]);

  useEffect(() => {
    caricaDati();
  }, [caricaDati]);

  return (
    <div className="manager-stack">
      {errore && <p className="form-error" role="alert">{errore}</p>}
      {caricamento && <p className="muted-text">Caricamento in corso...</p>}
    </div>
  );
}

