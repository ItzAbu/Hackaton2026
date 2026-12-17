import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameApi } from "../services";
import { ApiError, type Answer, type FinishResult, type Room } from "../types/api";
import { Centered } from "../pages/Centered";
import { RoomScene } from "../game/engine";
import { PuzzlePanel } from "../game/puzzles";
import { useTelemetry } from "../game/telemetry";

export interface GameScreenProps {
  api: GameApi;
  token: string;
  sessionId: string;
  roomId: string;
  remainingSec: number;
  onFinished: (result: FinishResult) => void;
}

type Reason = "solved" | "timeout" | "exit";

function fmt(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function errText(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
}

export function GameScreen(props: GameScreenProps) {
  const { api, token, roomId, onFinished } = props;
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const runFinish = useCallback(async () => {
    setClosing(true);
    setCloseError(null);
    try {
      onFinished(await api.finish(token));
    } catch (e) {
      setCloseError(errText(e, "Impossibile terminare la partita. Riprova."));
    }
  }, [api, token, onFinished]);

  useEffect(() => {
    let alive = true;
    setError(null);
    api
      .getRoom(token, roomId)
      .then((r) => {
        if (alive) setRoom(r);
      })
      .catch((e) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 410 && e.code === "session_closed") {
          void runFinish();
        } else {
          setError(errText(e, "Impossibile caricare la stanza. Controlla la connessione."));
        }
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, token, roomId, attempt]);

  if (closing && !room) {
    return (
      <Centered>
        <h1 style={{ marginTop: 0, fontSize: 24 }}>Partita conclusa</h1>
        {closeError ? (
          <>
            <p role="alert" style={{ color: "var(--err)" }}>{closeError}</p>
            <button onClick={runFinish}>Riprova</button>
          </>
        ) : (
          <p>Chiusura in corso...</p>
        )}
      </Centered>
    );
  }
  if (error) {
    return (
      <Centered>
        <h1 style={{ marginTop: 0, fontSize: 24 }}>Errore</h1>
        <p role="alert" style={{ color: "var(--err)" }}>{error}</p>
        <button onClick={() => setAttempt((n) => n + 1)}>Riprova</button>
      </Centered>
    );
  }
  if (!room) {
    return (
      <Centered>
        <p>Caricamento della stanza...</p>
      </Centered>
    );
  }
  return <GameView {...props} initialRoom={room} />;
}

function GameView({
  api,
  token,
  sessionId,
  roomId,
  remainingSec,
  onFinished,
  initialRoom,
}: GameScreenProps & { initialRoom: Room }) {
  const [room, setRoom] = useState<Room>(initialRoom);
  const [focusedPropId, setFocusedPropId] = useState<string | null>(null);
  const [roomSolved, setRoomSolved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  const sessionStartMs = useMemo(
    () => Date.now() - (initialRoom.timeLimitSec - remainingSec) * 1000,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const { track, setPosition, setFps, flush } = useTelemetry({
    api,
    token,
    sessionId,
    roomId,
    sessionStartMs,
    enabled: true,
  });

  // Timer: scadenza assoluta, riallineata ad ogni getRoom.
  const deadlineRef = useRef(Date.now() + initialRoom.remainingSec * 1000);
  const [left, setLeft] = useState(initialRoom.remainingSec);

  useEffect(() => {
    setPosition(0, 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // object_interact
  const focusRef = useRef<{ id: string; since: number } | null>(null);
  const changeFocus = useCallback(
    (id: string | null) => {
      const cur = focusRef.current;
      if (cur && cur.id === id) return;
      if (cur) track("object_interact", { objectId: cur.id, durationMs: Date.now() - cur.since });
      focusRef.current = id ? { id, since: Date.now() } : null;
      setFocusedPropId(id);
    },
    [track],
  );

  // Fine partita
  const endedRef = useRef(false);
  const runFinish = useCallback(async () => {
    setEnding(true);
    setEndError(null);
    try {
      onFinished(await api.finish(token));
    } catch (e) {
      setEndError(errText(e, "Impossibile terminare la partita. Riprova."));
    }
  }, [api, token, onFinished]);

  const endGame = useCallback(
    async (reason: Reason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      setEnding(true);
      changeFocus(null);
      track("room_exit", { reason });
      try {
        await flush();
      } catch {
        /* la telemetria non blocca la chiusura */
      }
      await runFinish();
    },
    [changeFocus, track, flush, runFinish],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0) void endGame("timeout");
    }, 500);
    return () => window.clearInterval(id);
  }, [endGame]);

  const refresh = useCallback(async () => {
    try {
      const r = await api.getRoom(token, roomId);
      deadlineRef.current = Date.now() + r.remainingSec * 1000;
      setRoom((old) => ({ ...old, remainingSec: r.remainingSec }));
    } catch (e) {
      if (e instanceof ApiError && e.status === 410 && e.code === "session_closed" && !endedRef.current) {
        endedRef.current = true;
        void runFinish();
      }
    }
  }, [api, token, roomId, runFinish]);

  const doorOpen = roomSolved || room.puzzles.every((p) => p.solved);
  const solvedCount = room.puzzles.filter((p) => p.solved).length;

  function flash(text: string) {
    setMsg(text);
    window.setTimeout(() => setMsg((m) => (m === text ? null : m)), 3000);
  }

  function onPropClick(propId: string) {
    const prop = room.scene.props.find((p) => p.id === propId);
    if (!prop) return;
    if (prop.type === "door") {
      if (doorOpen) void endGame("solved");
      else flash("Risolvi tutti gli enigmi per aprirla");
      return;
    }
    changeFocus(propId);
  }

  const focusedProp = room.scene.props.find((p) => p.id === focusedPropId);
  const openPuzzle = focusedProp?.puzzleId ? room.puzzles.find((p) => p.id === focusedProp.puzzleId) : undefined;

  async function submit(puzzleId: string, answer: Answer) {
    const res = await api.answer(token, roomId, puzzleId, answer);
    setRoom((r) => ({
      ...r,
      puzzles: r.puzzles.map((p) =>
        p.id === puzzleId ? { ...p, attempts: res.attempts, solved: p.solved || res.puzzleSolved } : p,
      ),
    }));
    if (res.roomSolved) setRoomSolved(true);
    void refresh();
    return res;
  }

  async function hint(puzzleId: string) {
    const res = await api.hint(token, roomId, puzzleId);
    setRoom((r) => ({
      ...r,
      puzzles: r.puzzles.map((p) => (p.id === puzzleId ? { ...p, hintsUsed: res.hintNumber } : p)),
    }));
    return res;
  }

  const urgent = left < 120;
  const timerColor = left < 60 ? "#ef4444" : urgent ? "#f97316" : "#fff";
  const hud: React.CSSProperties = {
    background: "rgba(15,23,42,0.8)",
    color: "#fff",
    borderRadius: 8,
    padding: "8px 12px",
    pointerEvents: "auto",
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#0f172a" }}>
      <RoomScene
        room={room}
        focusedPropId={focusedPropId}
        onPropClick={onPropClick}
        onBackgroundClick={() => changeFocus(null)}
        doorOpen={doorOpen}
        onViewChange={setPosition}
        onFps={setFps}
      />

      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", padding: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div style={{ ...hud, minWidth: 220 }}>
            <div style={{ fontSize: 13, opacity: 0.8 }}>Enigmi risolti {solvedCount}/{room.puzzles.length}</div>
            <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, fontSize: 14 }}>
              {room.puzzles.map((p) => {
                const prop = room.scene.props.find((x) => x.puzzleId === p.id);
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => prop && changeFocus(prop.id)}
                      disabled={!prop}
                      style={{
                        background: "none",
                        border: 0,
                        color: "inherit",
                        cursor: prop ? "pointer" : "default",
                        padding: "2px 0",
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <span aria-hidden>{p.solved ? "\u2713" : "\u25CB"}</span> {p.title}{" "}
                      <span style={{ opacity: 0.6 }}>(livello {p.level})</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div style={{ ...hud, textAlign: "right" }}>
            <div
              aria-label="Tempo rimasto"
              style={{ fontSize: 28, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: timerColor }}
            >
              {fmt(left)}
            </div>
            {confirmExit ? (
              <div style={{ marginTop: 6 }}>
                <div style={{ fontSize: 13, marginBottom: 4 }}>Vuoi davvero terminare?</div>
                <button onClick={() => void endGame("exit")} disabled={ending}>Sì, termina</button>{" "}
                <button className="secondary" onClick={() => setConfirmExit(false)}>Annulla</button>
              </div>
            ) : (
              <button className="secondary" style={{ marginTop: 6 }} onClick={() => setConfirmExit(true)} disabled={ending}>
                Termina
              </button>
            )}
          </div>
        </div>

        {doorOpen && (
          <div style={{ ...hud, position: "absolute", left: "50%", bottom: 24, transform: "translateX(-50%)", background: "rgba(22,163,74,0.9)" }}>
            Porta aperta! Clicca la porta per uscire
          </div>
        )}
        {msg && !doorOpen && (
          <div style={{ ...hud, position: "absolute", left: "50%", bottom: 24, transform: "translateX(-50%)" }} role="status">
            {msg}
          </div>
        )}

        {openPuzzle && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
            <div style={{ pointerEvents: "auto", maxHeight: "90%", overflow: "auto", maxWidth: "95%" }}>
              <PuzzlePanel
                key={openPuzzle.id}
                puzzle={openPuzzle}
                submit={(a) => submit(openPuzzle.id, a)}
                requestHint={() => hint(openPuzzle.id)}
                onClose={() => changeFocus(null)}
                track={track}
              />
            </div>
          </div>
        )}
      </div>

      {ending && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(15,23,42,0.85)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", flexDirection: "column", gap: 12 }}>
          {endError ? (
            <>
              <p role="alert" style={{ color: "#fca5a5" }}>{endError}</p>
              <button onClick={runFinish}>Riprova</button>
            </>
          ) : (
            <p>Chiusura in corso...</p>
          )}
        </div>
      )}
    </div>
  );
}
