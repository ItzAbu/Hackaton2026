import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { CustomRoomItem } from "./types";

/** Stanze scritte dall'azienda, dal server. null = in caricamento. */
export function useCustomRooms(): { rooms: CustomRoomItem[] | null; error: string | null; reload: () => void } {
  const [rooms, setRooms] = useState<CustomRoomItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    api.customRooms().then(
      (r) => { if (alive) setRooms(r.rooms); },
      (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : "Elenco delle stanze non disponibile."); },
    );
    return () => { alive = false; };
  }, [attempt]);
  const reload = useCallback(() => { setError(null); setAttempt((n) => n + 1); }, []);
  return { rooms, error, reload };
}
