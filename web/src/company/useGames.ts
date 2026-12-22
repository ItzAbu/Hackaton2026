import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { CustomGame, Game } from "./types";

/**
 * Giochi attivi, dal server: quelli pronti (un gioco spento non è mai proponibile) e quelli composti
 * dall'azienda. null = in caricamento.
 */
export function useGames(): { games: Game[] | null; customGames: CustomGame[]; error: string | null; reload: () => void } {
  const [data, setData] = useState<{ games: Game[]; customGames: CustomGame[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.all([api.games(), api.customGames()]).then(
      ([a, b]) => { if (alive) setData({ games: a.games, customGames: b.games }); },
      (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : "Elenco dei giochi non disponibile."); },
    );
    return () => { alive = false; };
  }, [attempt]);
  const reload = useCallback(() => { setError(null); setAttempt((n) => n + 1); }, []);
  return { games: data?.games ?? null, customGames: data?.customGames ?? [], error, reload };
}
