import { useEffect, useState } from "react";
import type { DraftProblem, RoomDraft } from "./types";

const PAUSE_MS = 700;

/**
 * Controllo del server dopo una pausa di scrittura. L'esito vale solo per la bozza con cui è stato chiesto:
 * appena si modifica torna null, e una risposta arrivata tardi non conta.
 */
export function useDraftCheck(draft: RoomDraft, check: (d: RoomDraft) => Promise<{ problems: DraftProblem[] }>) {
  const [result, setResult] = useState<{ draft: RoomDraft; problems?: DraftProblem[]; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      check(draft).then(
        ({ problems }) => { if (alive) setResult({ draft, problems }); },
        (e: unknown) => { if (alive) setResult({ draft, error: e instanceof Error ? e.message : "Controllo non riuscito." }); },
      );
    }, PAUSE_MS);
    return () => { alive = false; clearTimeout(t); };
  }, [draft, check, attempt]);

  const current = result?.draft === draft ? result : null;
  return {
    problems: current?.problems ?? null,
    error: current?.error ?? null,
    retry: () => { setResult(null); setAttempt((n) => n + 1); },
    /** Problemi arrivati per un'altra via, es. dalla pubblicazione. */
    setProblems: (d: RoomDraft, problems: DraftProblem[]) => setResult({ draft: d, problems }),
  };
}
