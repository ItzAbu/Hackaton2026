import { useEffect, useState } from "react";

interface State<T> {
  key: string;
  data?: T; // ultimo dato ricevuto, anche di una chiave precedente
  error?: string;
}

// Carica dati da una chiamata asincrona. `depKey` descrive i parametri: quando cambia, ricarica.
// Mentre ricarica restituisce i dati precedenti (non l'errore), con loading = true.
export function useFetch<T>(depKey: string, load: () => Promise<T>) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<State<T>>({ key: "" });
  const key = `${depKey}#${tick}`;

  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => {
        if (!cancelled) setState({ key, data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState((prev) => ({ key, data: prev.data, error: err instanceof Error ? err.message : "Errore imprevisto." }));
      });
    return () => {
      cancelled = true;
    };
    // `load` cambia a ogni render: conta solo la chiave dei parametri.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ready = state.key === key;
  return {
    loading: !ready,
    data: state.data,
    error: ready ? state.error : undefined,
    reload: () => setTick((t) => t + 1),
  };
}
