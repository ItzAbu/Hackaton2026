import { useEffect, useState } from "react";
import type { GameApi } from "../services";
import { ApiError, type FinishResult, type RoomSummary } from "../types/api";
import { Centered } from "../pages/Centered";
import { pxButton, pxButtonSecondary, pxTitle } from "./pixelStyle";
import { requestXr, useXrSupported, xrState } from "../game/engine/xr/xrState";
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
  // fissato al montaggio: dopo un rifiuto hold torna falso ma i bottoni devono restare
  const [fromXr] = useState(() => xrState.hold);
  const xr = useXrSupported();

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

  async function enterXr(roomId: string, list: RoomSummary[]) {
    const session = requestXr(); // SINCRONO nel gesto
    setBusy(true);
    setError(null);
    if (await session) return onEnter(roomId, list);
    setError("Il visore non ha aperto la sessione VR. Riprova.");
    setBusy(false);
  }

  function enterFlat(roomId: string, list: RoomSummary[]) {
    if (fromXr) {
      // si continua senza visore: torna la regola normale
      xrState.hold = false;
      if (fullscreenRule) void requestFullscreenNow(); // SINCRONO nel gesto
    }
    onEnter(roomId, list);
  }

  const ok = outcome.reason === "solved";
  return (
    <Centered>
      {fs.outside && !expiring && (
        <FullscreenOverlay
          secondsLeft={fs.secondsLeft}
          onReturn={() => void requestFullscreenNow()}
          onVr={xr && rooms && next ? () => void enterXr(next.id, rooms) : undefined}
        />
      )}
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
          {error && <p role="alert" style={{ color: "var(--err)" }}>{error}</p>}
          {fromXr && xr && (
            <button style={{ ...pxButton, marginRight: 10 }} onClick={() => void enterXr(next.id, rooms)} disabled={busy}>Entra in VR con il visore</button>
          )}
          <button style={fromXr && xr ? pxButtonSecondary : pxButton} onClick={() => enterFlat(next.id, rooms)} disabled={busy}>Entra</button>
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
