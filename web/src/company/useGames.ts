import { useEffect, useState } from "react";
import { api } from "./api";
import type { Game } from "./types";

/** Giochi attivi, dal server: un gioco spento non è mai proponibile. null = in caricamento. */
export function useGames(): { games: Game[] | null; error: string | null } {
  const [games, setGames] = useState<Game[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api.games().then(
      (r) => { if (alive) setGames(r.games); },
      (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : "Elenco dei giochi non disponibile."); },
    );
    return () => { alive = false; };
  }, []);
  return { games, error };
}
