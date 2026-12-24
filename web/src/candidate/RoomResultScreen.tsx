import { useEffect, useState } from "react";
import type { GameApi } from "../services";
import { ApiError, type FinishResult, type RoomSummary } from "../types/api";
import { OfficeShell } from "./OfficeShell";
import { puzzlesText } from "./roomsText";
import { requestXr, useXrSupported, xrState } from "../game/engine/xr/xrState";
import { ExpiredAlert, FullscreenOverlay, fullscreenSupported, requestFullscreenNow, useFullscreenGuard } from "./fullscreen";
import { tr } from "../game/text";

export interface RoomOutcome {
  roomId: string;
  level: number;
  title: string;
  reason: "solved" | "timeout";
  solved: number;
  total: number;
  nextRoomId: string | null;
}

export function RoomResultScreen({ api, token, role, outcome, flat = false, fullscreenRule, onEnter, onFinished }: {
  api: GameApi;
  token: string;
  role?: string;
  outcome: RoomOutcome;
  /** si gioca senza 3D: niente visore */
  flat?: boolean;
  fullscreenRule: boolean;
  onEnter: (roomId: string, rooms: RoomSummary[]) => void;
  onFinished: (result: FinishResult, fullscreenClosed?: boolean) => void;
}) {
  // prova scaduta fuori dallo schermo intero: la chiusura va confermata dal server
  const [expiry, setExpiry] = useState<"sending" | "failed" | null>(null);
  const expire = () => {
    setExpiry("sending");
    api.finish(token).then((r) => onFinished(r, true)).catch(() => setExpiry("failed"));
  };
  const fs = useFullscreenGuard(fullscreenRule, expire);
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // fissato al montaggio: dopo un rifiuto hold torna falso ma i bottoni devono restare
  const [fromXr] = useState(() => xrState.hold);
  const xr = useXrSupported() && !flat;

  useEffect(() => {
    let alive = true;
    api
      .getPlay(token)
      .then((i) => {
        if (alive) setRooms(i.rooms);
      })
      .catch((e) => {
        if (alive) setLoadError(e instanceof ApiError ? e.message : tr("Impossibile aggiornare lo stato delle stanze."));
      });
    return () => {
      alive = false;
    };
  }, [api, token, attempt]);

  // l'ordine è quello dell'elenco: in un gioco composto dall'azienda i livelli possono non crescere
  const doneIndex = rooms?.findIndex((r) => r.id === outcome.roomId) ?? -1;
  const next: RoomSummary | undefined = rooms
    ? rooms.find((r) => r.id === outcome.nextRoomId && r.status !== "locked") ??
      rooms.find((r, i) => i > doneIndex && (r.status === "available" || r.status === "playing"))
    : undefined;

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      onFinished(await api.finish(token));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : tr("Impossibile terminare la partita. Riprova."));
      setBusy(false);
    }
  }

  async function enterXr(roomId: string, list: RoomSummary[]) {
    const session = requestXr(); // SINCRONO nel gesto
    setBusy(true);
    setError(null);
    if (await session) return onEnter(roomId, list);
    setError(tr("Il visore non ha aperto la sessione VR. Riprova."));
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
    <OfficeShell title={ok ? tr("Stanza completata") : tr("Tempo scaduto")} role={role}>
      {expiry && <ExpiredAlert failed={expiry === "failed"} onRetry={expire} />}
      {fs.outside && !expiry && (
        <FullscreenOverlay
          secondsLeft={fs.secondsLeft}
          mode={fullscreenSupported() ? "fullscreen" : "visibility"}
          onReturn={fullscreenSupported() ? () => void requestFullscreenNow() : fs.dismiss}
          onVr={xr && rooms && next ? () => void enterXr(next.id, rooms) : undefined}
        />
      )}
      <p className="gm-lead">{outcome.title}{tr(": enigmi risolti")} <strong>{tr("{0} su {1}", outcome.solved, outcome.total)}</strong>.</p>
      {rooms && (
        <ol className="gm-rooms">
          {rooms.map((r, i) => {
            const now = r.id === next?.id;
            const past = i <= doneIndex;
            return (
              <li key={r.id} aria-current={now ? "step" : undefined}>
                <span className={`gm-node${now ? " is-now" : past ? " is-done" : ""}`} aria-hidden />
                {now ? <b>{r.title}</b> : <span>{r.title}</span>}
                <span className="gm-soft">{now ? tr("prossima") : r.status === "solved" ? tr("superata") : past ? tr("chiusa") : ""}</span>
                <span className="gm-num">{Math.round(r.timeLimitSec / 60)} min</span>
              </li>
            );
          })}
        </ol>
      )}
      {!rooms && !loadError && <p>{tr("Aggiornamento...")}</p>}
      {loadError && (
        <>
          <p role="alert" className="gm-err">{loadError}</p>
          <button className="gm-btn gm-primary" onClick={() => { setLoadError(null); setAttempt((n) => n + 1); }}>{tr("Riprova")}</button>
        </>
      )}
      {rooms && next && (
        <>
          <p style={{ marginTop: 22 }}>{tr("Prossima stanza:")} <strong>{next.title}</strong>, {puzzlesText(next.puzzleCount)} {tr("in {0} minuti. Il suo tempo parte quando entri; intanto il tempo massimo di tutta la partita sta scorrendo.", Math.round(next.timeLimitSec / 60))}</p>
          {error && <p role="alert" className="gm-err">{error}</p>}
          <div className="gm-actions">
            {fromXr && xr && (
              <button className="gm-btn gm-primary" onClick={() => void enterXr(next.id, rooms)} disabled={busy}>{tr("Entra in VR con il visore")}</button>
            )}
            <button className={`gm-btn${fromXr && xr ? "" : " gm-primary"}`} onClick={() => enterFlat(next.id, rooms)} disabled={busy}>{tr("Entra")}</button>
          </div>
        </>
      )}
      {rooms && !next && (
        <>
          <p style={{ marginTop: 22 }}>{outcome.nextRoomId === null ? tr("Era l'ultima stanza.") : tr("Non ci sono altre stanze disponibili.")} {tr("Concludi la prova per vedere il riepilogo.")}</p>
          {error && <p role="alert" className="gm-err">{error}</p>}
          <div className="gm-actions">
            <button className="gm-btn gm-primary" onClick={finish} disabled={busy}>{busy ? tr("Chiusura...") : tr("Concludi")}</button>
          </div>
        </>
      )}
    </OfficeShell>
  );
}
