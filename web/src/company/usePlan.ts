import { useEffect, useState } from "react";
import { api } from "./api";
import type { PlanView } from "./types";

/** Abbonamento dal server, riletto quando cambia `refresh`. null = in caricamento. */
export function usePlan(refresh?: unknown): { plan: PlanView | null; error: string | null; setPlan: (p: PlanView) => void } {
  const [plan, setPlan] = useState<PlanView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api.plan().then(
      (p) => { if (alive) { setPlan(p); setError(null); } },
      (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : "Piano non disponibile."); },
    );
    return () => { alive = false; };
  }, [refresh]);
  return { plan, error, setPlan };
}
