import { useCallback, useEffect, useRef, useState } from "react";
import type { GameApi } from "../services";
import { ApiError, type Answer, type FinishResult, type Room, type RoomSummary } from "../types/api";
import { Centered } from "../pages/Centered";
import { RoomScene, actionForCode, keyLabel, lockPointer } from "../game/engine";
import { PuzzlePanel } from "../game/puzzles";
import { useTelemetry } from "../game/telemetry";
import type { RoomOutcome } from "./RoomResultScreen";
import { createPauseController, type PauseController } from "./pauseController";
import { PauseMenu, type PauseMode } from "./PauseMenu";
import { useBinds } from "./useBinds";
import { INK, MONO, PAPER, SANS, fmtTime, pxBox, pxButton } from "./pixelStyle";

export interface GameScreenProps {
  api: GameApi;
  token: string;
  sessionId: string;
  /** ora di avvio della partita (ms), uguale per tutte le stanze. */
  sessionStartMs: number;
  /** stanza corrente: una sola alla volta. */
  roomId: string;
  rooms: RoomSummary[];
  /** nome del linguaggio scelto, mostrato nell'HUD. */
  languageName?: string;
  onRoomDone: (outcome: RoomOutcome) => void;
  onFinished: (result: FinishResult) => void;
}

type Reason = "solved" | "timeout" | "exit";

const BUBBLE_MS = 3000;

function legend(codes: string[]): string {
  const l = codes.filter(Boolean).map(keyLabel);
  return l.length ? l.join("/") : "-";
}

function errText(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
}

type Load = { key: number; room?: Room; error?: string };

export function GameScreen(props: GameScreenProps) {
  const { api, token, roomId, rooms, onFinished, onRoomDone } = props;
  const [load, setLoad] = useState<Load | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const cb = useRef({ rooms, onFinished, onRoomDone });
  useEffect(() => {
    cb.current = { rooms, onFinished, onRoomDone };
  });

  const runFinish = useCallback(async () => {
    setClosing(true);
    setCloseError(null);
    try {
      cb.current.onFinished(await api.finish(token));
    } catch (e) {
      setCloseError(errText(e, "Impossibile terminare la partita. Riprova."));
    }
  }, [api, token]);

  useEffect(() => {
    let alive = true;
    api
      .getRoom(token, roomId)
      .then((r) => {
        if (alive) setLoad({ key: attempt, room: r });
      })
      .catch((e) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 410 && e.code === "session_closed") {
          void runFinish();
        } else if (e instanceof ApiError && e.status === 410 && e.code === "room_closed") {
          // stanza già chiusa (ripresa dopo ricaricamento): si passa al risultato
          const s = cb.current.rooms.find((x) => x.id === roomId);
          cb.current.onRoomDone({
            roomId, level: s?.level ?? 0, title: s?.title ?? "", reason: s?.status === "solved" ? "solved" : "timeout",
            solved: s?.status === "solved" ? s.puzzleCount : 0, total: s?.puzzleCount ?? 0, nextRoomId: null,
          });
        } else {
          setLoad({ key: attempt, error: errText(e, "Impossibile caricare la stanza. Controlla la connessione.") });
        }
      });
    return () => {
      alive = false;
    };
  }, [api, token, roomId, attempt, runFinish]);

  const current = load && load.key === attempt ? load : null;

  if (closing) {
    return (
      <Centered>
        <h1 style={{ marginTop: 0, fontSize: 22 }}>Partita conclusa</h1>
        {closeError ? (
          <>
            <p role="alert" style={{ color: "var(--err)" }}>{closeError}</p>
            <button style={pxButton} onClick={runFinish}>Riprova</button>
          </>
        ) : (
          <p>Chiusura in corso...</p>
        )}
      </Centered>
    );
  }
  if (current?.error) {
    return (
      <Centered>
        <h1 style={{ marginTop: 0, fontSize: 22 }}>Errore</h1>
        <p role="alert" style={{ color: "var(--err)" }}>{current.error}</p>
        <button style={pxButton} onClick={() => setAttempt((n) => n + 1)}>Riprova</button>
      </Centered>
    );
  }
  if (!current?.room) {
    return (
      <Centered>
        <p>Caricamento della stanza...</p>
      </Centered>
    );
  }
  return <GameView {...props} initialRoom={current.room} />;
}

function GameView({
  api, token, sessionId, sessionStartMs, roomId, rooms, languageName, onRoomDone, onFinished, initialRoom,
}: GameScreenProps & { initialRoom: Room }) {
  const [room, setRoom] = useState<Room>(initialRoom);
  const [focusedPropId, setFocusedPropId] = useState<string | null>(null);
  const [roomSolved, setRoomSolved] = useState(false);
  const [doorOpened, setDoorOpened] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  // Pausa: stato esplicito. Si apre solo col tasto di pausa o quando il browser toglie il mouse (Esc).
  const [pauseOpen, setPauseOpen] = useState(initialRoom.paused);
  const [serverPaused, setServerPaused] = useState(initialRoom.paused);
  const [budgetOut, setBudgetOut] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const [pauseLeft, setPauseLeft] = useState(initialRoom.pauseLeftSec);
  const [pauseNotice, setPauseNotice] = useState<string | null>(null);
  const pauseOpenRef = useRef(initialRoom.paused);
  const lockedRef = useRef(false);
  const suppressLockPauseRef = useRef(false);
  const binds = useBinds();
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);
  const [left, setLeft] = useState(initialRoom.remainingSec);
  const deadlineRef = useRef(0);

  const ctrlRef = useRef<PauseController | null>(null);
  useEffect(() => {
    ctrlRef.current = createPauseController(
      { pause: () => api.pause(token, roomId), resume: () => api.resume(token, roomId) },
      {
        onServerPaused: setServerPaused,
        onPaused: (res) => {
          deadlineRef.current = Date.now() + res.remainingSec * 1000;
          setLeft(res.remainingSec);
          setPauseLeft(res.pauseLeftSec);
        },
        onResumed: (res) => {
          deadlineRef.current = Date.now() + res.remainingSec * 1000;
          setLeft(res.remainingSec);
          setPauseLeft(res.pauseLeftSec);
        },
        onPauseRefused: (e) => {
          if (e instanceof ApiError && e.status === 409) setBudgetOut(true);
          else setPauseNotice(errText(e, "Impossibile mettere in pausa."));
        },
      },
      initialRoom.paused,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { track, setPosition, setFps, flush } = useTelemetry({
    api, token, sessionId, roomId, sessionStartMs, enabled: true,
  });

  const endedRef = useRef(false);
  const roomSolvedRef = useRef(false);
  const nextRoomRef = useRef<string | null>(null);
  const bubbleTimer = useRef<number | undefined>(undefined);
  const focusRef = useRef<{ id: string; since: number } | null>(null);

  useEffect(
    () => () => {
      window.clearTimeout(bubbleTimer.current);
    },
    [],
  );

  function openPause() {
    if (pauseOpenRef.current) return;
    pauseOpenRef.current = true;
    setPauseOpen(true);
    setBudgetOut(false);
    setExhausted(false);
    setPauseNotice(null);
    void ctrlRef.current?.pause();
  }

  function onLockChange(l: boolean) {
    const was = lockedRef.current;
    lockedRef.current = l;
    setLocked(l);
    // mouse perso mentre si gioca e non per colpa nostra (Esc del browser): si apre la pausa
    if (!l && was && !suppressLockPauseRef.current && !pauseOpenRef.current) openPause();
  }

  // object_interact: un oggetto con enigma resta "in uso" finché il pannello è aperto.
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

  const runFinish = useCallback(async () => {
    setEnding(true);
    setEndError(null);
    try {
      onFinished(await api.finish(token));
    } catch (e) {
      setEndError(errText(e, "Impossibile terminare la partita. Riprova."));
    }
  }, [api, token, onFinished]);

  // Chiusura di un pannello con un clic: il lock va chiesto in modo sincrono nel gesto.
  // Se il browser lo rifiuta basta cliccare sulla scena: la pausa non si apre da sola.
  function closePanel() {
    lockPointer();
    changeFocus(null);
  }

  const endRoom = useCallback(
    async (reason: Reason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      setEnding(true);
      changeFocus(null);
      track("room_exit", { reason });
      await flush();
      if (reason === "exit") {
        await runFinish();
      } else {
        const solved = room.puzzles.filter((p) => p.solved).length;
        onRoomDone({
          roomId, level: room.level, title: room.title, reason, solved, total: room.puzzles.length,
          nextRoomId: nextRoomRef.current,
        });
      }
    },
    [changeFocus, track, flush, runFinish, onRoomDone, room, roomId],
  );

  // Timer: scadenza assoluta, riallineata ad ogni getRoom.
  useEffect(() => {
    deadlineRef.current = Date.now() + initialRoom.remainingSec * 1000;
  }, [initialRoom]);
  useEffect(() => {
    const id = window.setInterval(() => {
      // fermo solo mentre il menu è aperto E il server è davvero in pausa
      if (!deadlineRef.current || (pauseOpenRef.current && ctrlRef.current?.serverPaused)) return;
      const s = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0 && !roomSolvedRef.current) void endRoom("timeout");
    }, 500);
    return () => window.clearInterval(id);
  }, [endRoom]);

  const refresh = useCallback(async () => {
    try {
      const r = await api.getRoom(token, roomId);
      deadlineRef.current = Date.now() + r.remainingSec * 1000;
      setRoom((old) => ({ ...old, remainingSec: r.remainingSec }));
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 410 || endedRef.current) return;
      if (e.code === "room_closed" && !roomSolvedRef.current) void endRoom("timeout");
      else if (e.code === "session_closed") {
        endedRef.current = true;
        void runFinish();
      }
    }
  }, [api, token, roomId, endRoom, runFinish]);

  // Porta: sbloccata quando tutti gli enigmi sono risolti, si apre solo al clic e rivela il portale.
  const doorOpen = roomSolved || room.puzzles.every((p) => p.solved);
  const doorState: "locked" | "unlocked" | "open" = !doorOpen ? "locked" : doorOpened ? "open" : "unlocked";
  const solvedCount = room.puzzles.filter((p) => p.solved).length;

  function showBubble(text: string) {
    setBubble(text);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), BUBBLE_MS);
  }

  function onPropClick(propId: string) {
    if (endedRef.current) return;
    const prop = room.scene.props.find((p) => p.id === propId);
    if (!prop) return;
    if (prop.type === "door") {
      if (!doorOpen) showBubble("Risolvi tutti gli enigmi per aprirla");
      else if (!doorOpened) setDoorOpened(true);
      else showBubble("Attraversa il portale per entrare nella stanza successiva");
      return;
    }
    if (prop.puzzleId && room.puzzles.some((p) => p.id === prop.puzzleId)) {
      changeFocus(propId);
      return;
    }
    showBubble(prop.label ?? "Niente di utile qui.");
    track("object_interact", { objectId: prop.id, durationMs: BUBBLE_MS });
  }

  const focusedProp = room.scene.props.find((p) => p.id === focusedPropId);
  const openPuzzle = focusedProp?.puzzleId ? room.puzzles.find((p) => p.id === focusedProp.puzzleId) : undefined;

  useEffect(() => {
    suppressLockPauseRef.current = !!openPuzzle || ending;
  }, [openPuzzle, ending]);

  // Il tasto di pausa (azione "pause") apre il menu. Con un enigma aperto Tab serve all'editor.
  const pauseKeysOff = !!openPuzzle || ending || pauseOpen;
  useEffect(() => {
    if (pauseKeysOff) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (actionForCode(e.code) === "pause") {
        e.preventDefault();
        openPause(); // prima del rilascio del mouse: così l'evento di lock perso non conta come Esc
        document.exitPointerLock();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pauseKeysOff]);

  function continueGame() {
    pauseOpenRef.current = false;
    setPauseOpen(false);
    setConfirmExit(false);
    void ctrlRef.current?.resume();
    lockPointer(); // sincrono nel clic; se fallisce non si riapre nulla
  }

  async function confirmExitNow() {
    setConfirmExit(false);
    await ctrlRef.current?.resume();
    void endRoom("exit");
  }

  async function submit(puzzleId: string, answer: Answer) {
    const res = await api.answer(token, roomId, puzzleId, answer);
    setRoom((r) => ({
      ...r,
      puzzles: r.puzzles.map((p) =>
        p.id === puzzleId ? { ...p, attempts: res.attempts, solved: p.solved || res.puzzleSolved } : p,
      ),
    }));
    if (res.roomSolved) {
      roomSolvedRef.current = true;
      nextRoomRef.current = res.nextRoomId;
      setRoomSolved(true);
    } else {
      void refresh();
    }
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

  const timerColor = left < 60 ? "#ff8a7a" : left < 120 ? "#ffb255" : PAPER;
  const hud: React.CSSProperties = { ...pxBox, padding: "8px 12px" };
  const menuOpen = pauseOpen && !openPuzzle && !ending;
  useEffect(() => {
    if (!(pauseOpen && serverPaused)) return;
    let n = pauseLeft;
    const id = window.setInterval(() => {
      n -= 1;
      setPauseLeft(Math.max(0, n));
      if (n <= 0) {
        window.clearInterval(id);
        setExhausted(true);
        void ctrlRef.current?.resume();
      }
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pauseOpen, serverPaused]);
  const pauseMode: PauseMode = !menuOpen
    ? "none"
    : serverPaused
      ? "paused"
      : exhausted
        ? "exhausted"
        : budgetOut
          ? "nopause"
          : "pending";
  // velo opaco solo con menu aperto e server davvero in pausa; chiudere il menu lo toglie sempre
  const veil = menuOpen && serverPaused;
  const paused = !!openPuzzle || confirmExit || menuOpen;
  const showInvite = !locked && !menuOpen && !openPuzzle && !ending;
  const progress = rooms.map((r) => (r.level < room.level || (r.level === room.level && doorOpen) ? "\u25A3" : "\u25A1")).join("");

  return (
    <div style={{ position: "fixed", inset: 0, background: "#0f172a", fontFamily: SANS }}>
      <RoomScene
        room={room}
        doorState={doorState}
        onPortalEnter={() => { if (!endedRef.current) void endRoom("solved"); }}
        paused={paused}
        onPropClick={onPropClick}
        onPosition={setPosition}
        onFps={setFps}
        onLockChange={onLockChange}
      />

      {veil && <div style={{ position: "absolute", inset: 0, background: "#0f172a" }} aria-hidden />}

      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", padding: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div style={{ ...hud, minWidth: 240 }}>
            <div style={{ fontFamily: MONO, fontSize: 14, fontWeight: 700 }}>Livello {room.level} · {room.title}</div>
            <div style={{ fontSize: 15, margin: "4px 0" }} aria-label="Avanzamento delle stanze">
              Stanze {progress}
            </div>
            {languageName && <div style={{ fontSize: 15 }}>Linguaggio: {languageName}</div>}
            <div style={{ fontSize: 15 }}>Enigmi {solvedCount}/{room.puzzles.length}</div>
            <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0, fontSize: 15 }}>
              {room.puzzles.map((p) => (
                <li key={p.id}>
                  <span aria-hidden>{p.solved ? "\u25A0" : "\u25A1"}</span> {p.title}
                </li>
              ))}
            </ul>
          </div>

          <div style={{ ...hud, textAlign: "right" }}>
            <div
              aria-label="Tempo rimasto nella stanza"
              style={{ fontFamily: MONO, fontSize: 30, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: timerColor }}
            >
              {fmtTime(left)}
            </div>
            {veil && <div style={{ fontSize: 15, fontWeight: 700 }}>In pausa</div>}
          </div>
        </div>

        {doorOpen && (
          <div style={{ ...hud, position: "absolute", left: "50%", top: 110, transform: "translateX(-50%)", background: "#0f3d27" }} role="status">
            {doorOpened ? "Attraversa il portale per entrare nella stanza successiva" : "Porta sbloccata! Raggiungila e cliccala per aprirla"}
          </div>
        )}
        {bubble && (
          <div style={{ ...hud, position: "absolute", left: "50%", bottom: 70, transform: "translateX(-50%)", maxWidth: "80%" }} role="status">
            {bubble}
          </div>
        )}

        <div style={{ position: "absolute", left: 12, bottom: 12, display: "grid", gap: 6, justifyItems: "start" }}>
          <div style={{ ...hud, padding: "8px 14px", fontSize: 17, fontWeight: 700 }}>
            Premi <kbd style={{ fontFamily: MONO, background: PAPER, color: INK, padding: "1px 8px", border: "2px solid #000" }}>{legend(binds.pause)}</kbd> per mettere in pausa
          </div>
          <div style={{ ...hud, padding: "4px 10px", fontSize: 13, borderWidth: 2, boxShadow: "2px 2px 0 #000" }}>
            {legend(binds.forward)} {legend(binds.left)} {legend(binds.back)} {legend(binds.right)}: muoviti · Mouse: guarda · Clic: interagisci
          </div>
        </div>

        {showInvite && (
          <div style={{ ...hud, position: "absolute", left: "50%", top: "62%", transform: "translateX(-50%)", padding: "6px 14px", fontSize: 16 }} role="status">
            Clicca sulla scena per guardarti intorno
          </div>
        )}

        {menuOpen && (
          <PauseMenu
            mode={pauseMode}
            pauseLeft={pauseLeft}
            confirmExit={confirmExit}
            ending={ending}
            notice={pauseNotice}
            onContinue={continueGame}
            onAskExit={() => setConfirmExit(true)}
            onConfirmExit={() => void confirmExitNow()}
            onCancelExit={() => setConfirmExit(false)}
          />
        )}

        {openPuzzle && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ pointerEvents: "auto", maxHeight: "90%", overflow: "auto", maxWidth: "95%" }}>
              <PuzzlePanel
                key={openPuzzle.id}
                puzzle={openPuzzle}
                submit={(a) => submit(openPuzzle.id, a)}
                requestHint={() => hint(openPuzzle.id)}
                onClose={closePanel}
                track={track}
              />
            </div>
          </div>
        )}
      </div>

      {ending && (
        <div style={{ position: "absolute", inset: 0, background: "#0f172a", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12 }}>
          <div style={{ ...hud, padding: 20, textAlign: "center" }}>
            {endError ? (
              <>
                <p role="alert" style={{ color: "#ff8a7a", marginTop: 0 }}>{endError}</p>
                <button style={pxButton} onClick={runFinish}>Riprova</button>
              </>
            ) : (
              <p style={{ margin: 0 }}>Salvataggio in corso...</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
