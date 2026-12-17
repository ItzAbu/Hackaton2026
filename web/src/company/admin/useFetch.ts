import { useEffect, useState } from "react";

interface State<T> {
  key: string;
  data?: T;
  error?: string;
}

// Carica dati da una chiamata asincrona. `depKey` descrive i parametri: quando cambia, ricarica.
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
        if (!cancelled) setState({ key, error: err instanceof Error ? err.message : "Errore imprevisto." });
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
    data: ready ? state.data : undefined,
    error: ready ? state.error : undefined,
    reload: () => setTick((t) => t + 1),
  };
}
