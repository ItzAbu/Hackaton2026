import { useEffect, useState } from "react";
import type { GameApi } from "../services";
import { ApiError, type FinishResult, type RoomSummary } from "../types/api";
import { Centered } from "../pages/Centered";
import { pxButton, pxTitle } from "./pixelStyle";
import { FullscreenOverlay, requestFullscreenNow, useFullscreenGuard } from "./fullscreen";

export interface RoomOutcome {
  roomId: string;
  level: number;
  title: string;
  reason: "solved" | "timeout";
  solved: number;
  total: number;
  nextRoomId: string | null;
}

export function RoomResultScreen({ api, token, outcome, fullscreenRule, onEnter, onFinished }: {
  api: GameApi;
  token: string;
  outcome: RoomOutcome;
  fullscreenRule: boolean;
  onEnter: (roomId: string, rooms: RoomSummary[]) => void;
  onFinished: (result: FinishResult, fullscreenClosed?: boolean) => void;
}) {
  const [expiring, setExpiring] = useState(false);
  const expire = () => {
    setExpiring(true);
    api.finish(token).then((r) => onFinished(r, true)).catch(() => setExpiring(false));
  };
  const fs = useFullscreenGuard(fullscreenRule, expire);
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .getPlay(token)
      .then((i) => {
        if (alive) setRooms(i.rooms);
      })
      .catch((e) => {
        if (alive) setLoadError(e instanceof ApiError ? e.message : "Impossibile aggiornare lo stato delle stanze.");
      });
    return () => {
      alive = false;
    };
  }, [api, token, attempt]);

  const next: RoomSummary | undefined = rooms
    ? rooms.find((r) => r.id === outcome.nextRoomId && r.status !== "locked") ??
      rooms.find((r) => r.level > outcome.level && (r.status === "available" || r.status === "playing"))
    : undefined;

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      onFinished(await api.finish(token));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Impossibile terminare la partita. Riprova.");
      setBusy(false);
    }
  }

  const ok = outcome.reason === "solved";
  return (
    <Centered>
      {fs.outside && !expiring && <FullscreenOverlay secondsLeft={fs.secondsLeft} onReturn={() => void requestFullscreenNow()} />}
      <h1 style={{ ...pxTitle, color: ok ? "var(--ok)" : "var(--accent)" }}>{ok ? "Stanza completata" : "Tempo scaduto"}</h1>
      <p style={{ marginTop: 0 }}>
        Livello {outcome.level} · {outcome.title}
        <br />
        Enigmi risolti in questa stanza: <strong>{outcome.solved} su {outcome.total}</strong>
      </p>
      {!rooms && !loadError && <p>Aggiornamento...</p>}
      {loadError && (
        <>
          <p role="alert" style={{ color: "var(--err)" }}>{loadError}</p>
          <button style={pxButton} onClick={() => { setLoadError(null); setAttempt((n) => n + 1); }}>Riprova</button>
        </>
      )}
      {rooms && next && (
        <>
          <p>Prossima stanza: <strong>Livello {next.level} · {next.title}</strong> ({Math.round(next.timeLimitSec / 60)} min, {next.puzzleCount} enigmi). Il suo tempo parte quando entri.</p>
          <button style={pxButton} onClick={() => onEnter(next.id, rooms)}>Entra</button>
        </>
      )}
      {rooms && !next && (
        <>
          <p>{outcome.nextRoomId === null ? "Era l'ultima stanza." : "Non ci sono altre stanze disponibili."} Concludi la prova per vedere il riepilogo.</p>
          {error && <p role="alert" style={{ color: "var(--err)" }}>{error}</p>}
          <button style={pxButton} onClick={finish} disabled={busy}>{busy ? "Chiusura..." : "Concludi"}</button>
        </>
      )}
    </Centered>
  );
}
