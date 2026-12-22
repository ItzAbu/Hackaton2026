import { useCallback, useEffect, useRef, useState } from "react";
import { endXr, requestXr, useXrActive, useXrSupported, xrState } from "../game/engine/xr/xrState";
import type { GameApi } from "../services";
import { FullscreenOverlay, fullscreenSupported, requestFullscreenNow, useFullscreenGuard } from "./fullscreen";
import { TouchControls } from "./TouchControls";
import { TouchDebug, touchDebugOn } from "./TouchDebug";
import { useTouchMode } from "../game/input/device";
import { ApiError, type Answer, type AnswerResult, type FinishResult, type Room, type RoomSummary } from "../types/api";
import { Centered } from "../pages/Centered";
import { RoomScene, XrBoard, actionForCode, keyLabel, lockPointer } from "../game/engine";
import { PuzzlePanel } from "../game/puzzles";
import { VrPuzzlePanel } from "../game/puzzles/vr/VrPuzzlePanel";
import { themeForProp } from "../game/contracts";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { useTelemetry } from "../game/telemetry";
import type { RoomOutcome } from "./RoomResultScreen";
import { PauseMenu } from "./PauseMenu";
import { useBinds } from "./useBinds";
import { duckMusic } from "../game/audio";
import { INK, MONO, PAPER, SANS, SOFT, fmtTime, pxBox, pxButton } from "./pixelStyle";

const ACCENT = "#f29a4a";

function ClockIcon({ color }: { color: string }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden style={{ flex: "none" }}>
      <circle cx="13" cy="13" r="10.5" fill="none" stroke={color} strokeWidth="3" />
      <path d="M13 6.5 V13 L18 16" fill="none" stroke={color} strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}

function CheckBox({ done }: { done: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden style={{ flex: "none" }}>
      <rect x="1.5" y="1.5" width="13" height="13" fill={done ? ACCENT : "none"} stroke={PAPER} strokeWidth="2" />
      {done && <path d="M4 8.5 L7 11.5 L12 4.5" fill="none" stroke={INK} strokeWidth="2.5" />}
    </svg>
  );
}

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
  /** regola dello schermo intero attiva (concesso all'avvio). */
  fullscreenRule: boolean;
  onRoomDone: (outcome: RoomOutcome) => void;
  /** fullscreenClosed: la prova è stata chiusa per l'uscita dallo schermo intero. */
  onFinished: (result: FinishResult, fullscreenClosed?: boolean) => void;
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
          endXr(true);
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

  // sessione chiesta dalle istruzioni ma stanza non caricata: nel visore non ci sarebbe nulla
  const noScene = closing || !!current?.error;
  useEffect(() => {
    if (noScene) endXr();
  }, [noScene]);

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
  api, token, sessionId, sessionStartMs, roomId, rooms, languageName, fullscreenRule, onRoomDone, onFinished, initialRoom,
}: GameScreenProps & { initialRoom: Room }) {
  const fsExpiredRef = useRef(false);
  const [room, setRoom] = useState<Room>(initialRoom);
  const [focusedPropId, setFocusedPropId] = useState<string | null>(null);
  const [roomSolved, setRoomSolved] = useState(false);
  const [doorOpened, setDoorOpened] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  // Pausa: stato esplicito. Si apre solo col tasto di pausa o quando il browser toglie il mouse (Esc).
  const [pauseOpen, setPauseOpen] = useState(initialRoom.paused);
  const [pauseNotice, setPauseNotice] = useState<string | null>(null);
  const pauseOpenRef = useRef(initialRoom.paused);
  const lockedRef = useRef(false);
  const suppressLockPauseRef = useRef(false);
  const binds = useBinds();
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);
  const [left, setLeft] = useState(initialRoom.remainingSec);
  const deadlineRef = useRef(0);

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
    setPauseNotice(null);
  }

  function onLockChange(l: boolean) {
    const was = lockedRef.current;
    lockedRef.current = l;
    setLocked(l);
    // mouse perso mentre si gioca e non per colpa nostra (Esc del browser): si apre la pausa,
    // tranne se Esc ha fatto uscire anche dallo schermo intero: allora c'è l'overlay e il gioco non si ferma.
    if (!l && was && !suppressLockPauseRef.current && !pauseOpenRef.current && !xrState.active) {
      if (fullscreenRule) {
        // fullscreenchange e pointerlockchange arrivano in ordine non garantito
        window.setTimeout(() => {
          if (!document.fullscreenElement || document.pointerLockElement) return;
          if (!suppressLockPauseRef.current && !pauseOpenRef.current && !lockedRef.current) openPause();
        }, 120);
      } else {
        openPause();
      }
    }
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
    endXr(true);
    setEnding(true);
    setEndError(null);
    try {
      onFinished(await api.finish(token), fsExpiredRef.current || undefined);
    } catch (e) {
      setEndError(errText(e, "Impossibile terminare la partita. Riprova."));
    }
  }, [api, token, onFinished]);

  // Chiusura di un pannello con un clic: il lock va chiesto in modo sincrono nel gesto.
  // Se il browser lo rifiuta basta cliccare sulla scena: la pausa non si apre da sola.
  function closePanel() {
    relock();
    changeFocus(null);
    // nel visore l'avviso della porta compare quando il pannello si chiude
    if (xrState.active && roomSolvedRef.current && !doorOpened) showBubble("Porta sbloccata! Raggiungila e usala per aprirla");
  }

  /** In VR immersiva il mouse non va agganciato. */
  function relock() {
    if (!xrState.active) lockPointer();
  }

  const endRoom = useCallback(
    async (reason: Reason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      endXr(true); // dopo endedRef: la chiusura dal gioco non apre la pausa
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
      // il tempo scorre sempre, anche con il menu di pausa aperto
      if (!deadlineRef.current) return;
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

  // Solo sviluppo: aggancio per le prove automatiche nel browser (il mouse agganciato non è disponibile lì).
  const testHookRef = useRef<{ clickProp: (id: string) => void; enterPortal: () => void } | null>(null);
  useEffect(() => {
    testHookRef.current = {
      clickProp: (id: string) => onPropClick(id),
      enterPortal: () => { if (!endedRef.current) void endRoom("solved"); },
    };
  });
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __escapeTest?: unknown };
    w.__escapeTest = {
      clickProp: (id: string) => testHookRef.current?.clickProp(id),
      enterPortal: () => testHookRef.current?.enterPortal(),
    };
    return () => { delete w.__escapeTest; };
  }, []);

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

  function closePause() {
    pauseOpenRef.current = false;
    setPauseOpen(false);
    setConfirmExit(false);
  }

  function continueGame() {
    closePause();
    relock(); // sincrono nel clic; se fallisce non si riapre nulla
  }

  async function enterXr() {
    const session = requestXr(); // SINCRONO nel clic
    if (await session) closePause();
    else setPauseNotice("Il visore non ha aperto la sessione VR.");
  }

  function confirmExitNow() {
    setConfirmExit(false);
    void endRoom("exit");
  }

  // Schermo intero: scaduti i 30 secondi la prova termina come "Termina prova".
  const touch = useTouchMode();
  const fs = useFullscreenGuard(fullscreenRule && !ending, () => {
    if (endedRef.current) return;
    fsExpiredRef.current = true;
    pauseOpenRef.current = false;
    setConfirmExit(false);
    void endRoom("exit");
  });

  // uscite e rientri dallo schermo intero (dove il browser lo supporta)
  const fsOutside = fs.outside && fullscreenSupported();
  const fsOutAt = useRef<number | null>(null);
  useEffect(() => {
    if (fsOutside && fsOutAt.current === null) {
      fsOutAt.current = Date.now();
      track("fullscreen_exit", {});
    } else if (!fsOutside && fsOutAt.current !== null) {
      // prova chiusa mentre era fuori: nessun rientro
      if (!endedRef.current) track("fullscreen_enter", { msAway: Date.now() - fsOutAt.current });
      fsOutAt.current = null;
    }
  }, [fsOutside, track]);

  function returnToFullscreen() {
    void requestFullscreenNow(); // sincrono nel clic
    if (!openPuzzle && !pauseOpenRef.current) relock();
  }

  function applyResult(puzzleId: string, res: AnswerResult) {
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

  async function submit(puzzleId: string, answer: Answer) {
    return applyResult(puzzleId, await api.answer(token, roomId, puzzleId, answer));
  }

  // Ctrl+Q: solo per provare le stanze. Esiste solo se il server finto offre devSolve.
  const devSolveRef = useRef<() => void>(() => {});
  useEffect(() => {
    devSolveRef.current = () => {
      if (!import.meta.env.DEV || !api.devSolve || endedRef.current || ending) return;
      const target = openPuzzle ?? room.puzzles.find((p) => !p.solved);
      if (!target || target.solved) return;
      api
        .devSolve(token, roomId, target.id)
        .then((res) => {
          applyResult(target.id, res);
          if (openPuzzle) closePanel();
          showBubble("Risolto con Ctrl+Q (modalità prova)");
        })
        .catch((e) => showBubble(errText(e, "Ctrl+Q non è riuscito.")));
    };
  });
  useEffect(() => {
    if (!import.meta.env.DEV || !api.devSolve) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === "KeyQ") {
        e.preventDefault();
        devSolveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [api]);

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
  const plate: React.CSSProperties = { ...pxBox, padding: 0, overflow: "hidden" };
  const hudLabel: React.CSSProperties = { fontFamily: MONO, fontSize: 11, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: SOFT, marginBottom: 3 };
  const menuOpen = pauseOpen && !openPuzzle && !ending;
  const xrActive = useXrActive();
  const xrSupported = useXrSupported();
  // uscita dal visore a partita in corso: si apre la pausa, un enigma aperto passa al pannello 2D
  const wasXrRef = useRef(xrActive);
  useEffect(() => {
    const was = wasXrRef.current;
    wasXrRef.current = xrActive;
    if (was && !xrActive && !endedRef.current && !openPuzzle) openPause();
  }, [xrActive, openPuzzle]);
  const paused = !!openPuzzle || confirmExit || menuOpen;
  const showInvite = !locked && !menuOpen && !openPuzzle && !ending && !fs.outside;
  // controlli a tocco: solo su telefono/tablet, fuori da pausa, enigmi e chiusura
  let xrBoard: React.ReactNode = null;
  if (xrActive && menuOpen) {
    xrBoard = confirmExit ? (
      <XrBoard
        title="Terminare la prova?"
        lines={["Le stanze che non hai superato restano incomplete."]}
        buttons={[{ label: "Sì, termina", onPress: confirmExitNow }, { label: "Annulla", onPress: () => setConfirmExit(false) }]}
        onBack={() => setConfirmExit(false)}
      />
    ) : (
      <XrBoard
        title="Pausa"
        lines={[`Tempo rimasto: ${fmtTime(left)}`, `Enigmi risolti ${solvedCount} di ${room.puzzles.length}`, ...(pauseNotice ? [pauseNotice] : [])]}
        buttons={[
          { label: "Continua", onPress: continueGame },
          { label: "Esci dalla VR", onPress: () => endXr() },
          { label: "Termina prova", onPress: () => setConfirmExit(true) },
        ]}
        onBack={continueGame}
      />
    );
  } else if (xrActive && !openPuzzle && !ending && bubble) {
    xrBoard = <XrBoard title={bubble} />;
  }
  const showTouch = touch && !paused && !ending && !xrActive;
  const hintTouch = "Joystick: cammina · Trascina: guarda · Tocca un oggetto o Usa: interagisci";
  const hintTouchShort = "Joystick: cammina · Trascina: guarda · Usa: interagisci";
  const doneRooms = rooms.filter((r) => r.level < room.level || (r.level === room.level && doorOpen)).length;

  // musica: abbassata mentre c'è un pannello enigma aperto
  const puzzleOpen = !!openPuzzle;
  useEffect(() => {
    duckMusic(puzzleOpen);
    return () => duckMusic(false);
  }, [puzzleOpen]);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#0f172a", fontFamily: SANS }}>
      <SceneErrorBoundary>
        <RoomScene
          room={room}
          doorState={doorState}
          onPortalEnter={() => { if (!endedRef.current) void endRoom("solved"); }}
          paused={paused}
          onPropClick={onPropClick}
          onPosition={setPosition}
          onFps={setFps}
          onLockChange={onLockChange}
          onPause={openPause}
          overlay3d={xrActive && openPuzzle ? (
            <VrPuzzlePanel
              key={openPuzzle.id}
              puzzle={openPuzzle}
              submit={(a) => submit(openPuzzle.id, a)}
              requestHint={() => hint(openPuzzle.id)}
              onClose={closePanel}
              track={track}
            />
          ) : xrBoard}
        />
      </SceneErrorBoundary>

      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", padding: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div style={{ ...plate, width: 250, ...(touch ? { transform: "scale(0.72)", transformOrigin: "top left" } : null) }} role="group" aria-label="Stato della stanza">
            <div style={{ background: PAPER, color: INK, padding: "6px 12px", borderBottom: `3px solid ${ACCENT}` }}>
              <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 800, letterSpacing: 2 }}>LIVELLO {room.level}</div>
              <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2 }}>{room.title}</div>
            </div>
            <div style={{ padding: "8px 12px", display: "grid", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ClockIcon color={timerColor} />
                <span
                  aria-label="Tempo rimasto nella stanza"
                  style={{ fontFamily: MONO, fontSize: 30, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums", color: timerColor }}
                >
                  {fmtTime(left)}
                </span>
              </div>
              <div>
                <div style={hudLabel}>Enigmi {solvedCount}/{room.puzzles.length}</div>
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 3, fontSize: 14 }}>
                  {room.puzzles.map((p) => (
                    <li key={p.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <CheckBox done={p.solved} />
                      <span style={{ textDecoration: p.solved ? "line-through" : "none", color: p.solved ? SOFT : PAPER }}>{p.title}</span>
                      <span className="sr-only" style={{ position: "absolute", left: -9999 }}>{p.solved ? "(risolto)" : "(da risolvere)"}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div role="img" aria-label={`Stanze superate: ${doneRooms} su ${rooms.length}`}>
                  <div style={hudLabel}>Stanze</div>
                  <div style={{ display: "flex", gap: 3 }}>
                    {rooms.map((r, i) => (
                      <span
                        key={r.id}
                        aria-hidden
                        style={{
                          width: 20, height: 9, border: `2px solid ${PAPER}`, boxSizing: "border-box",
                          background: i < doneRooms ? ACCENT : "transparent",
                          outline: r.level === room.level ? `2px solid ${ACCENT}` : "none", outlineOffset: 1,
                        }}
                      />
                    ))}
                  </div>
                </div>
                {languageName && (
                  <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 800, border: `2px solid ${PAPER}`, padding: "2px 8px" }}>
                    {languageName}
                  </span>
                )}
              </div>
            </div>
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
          {touch ? null : (
            <div style={{ ...plate, padding: "7px 12px", fontSize: 14, fontWeight: 700, borderLeft: `8px solid ${ACCENT}` }}>
              Premi <kbd style={{ fontFamily: MONO, background: PAPER, color: INK, padding: "1px 8px", border: "2px solid #000" }}>{legend(binds.pause)}</kbd> per la pausa
              <div style={{ fontSize: 13, fontWeight: 500, color: SOFT, marginTop: 3 }}>
                {legend(binds.forward)} {legend(binds.left)} {legend(binds.back)} {legend(binds.right)}: muoviti · Mouse: guarda · Clic: interagisci · Esc: esce dallo schermo intero
              </div>
            </div>
          )}
        </div>

        {touch && (
          <div style={{ ...plate, position: "absolute", left: "50%", top: 12, transform: "translateX(-50%)", padding: "4px 10px", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
            {hintTouchShort}
          </div>
        )}

        {showInvite && (
          <div style={{ ...hud, position: "absolute", left: "50%", top: "62%", transform: "translateX(-50%)", padding: "6px 14px", fontSize: 16 }} role="status">
            {touch ? hintTouch : "Clicca sulla scena per guardarti intorno"}
          </div>
        )}

        {menuOpen && (
          <PauseMenu
            onXr={() => void enterXr()}
            confirmExit={confirmExit}
            ending={ending}
            notice={pauseNotice}
            onContinue={continueGame}
            onAskExit={() => setConfirmExit(true)}
            onConfirmExit={() => void confirmExitNow()}
            onCancelExit={() => setConfirmExit(false)}
          />
        )}

        {openPuzzle && !xrActive && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ pointerEvents: "auto", maxHeight: "90%", overflow: "auto", maxWidth: "95%" }}>
              <PuzzlePanel
                key={openPuzzle.id}
                puzzle={openPuzzle}
                submit={(a) => submit(openPuzzle.id, a)}
                requestHint={() => hint(openPuzzle.id)}
                onClose={closePanel}
                track={track}
                theme={themeForProp(focusedProp?.type)}
                role={room.role}
              />
            </div>
          </div>
        )}
      </div>

      {showTouch && <TouchControls onPause={openPause} />}
      {touchDebugOn && <TouchDebug />}

      {fs.outside && !ending && (
        <FullscreenOverlay
          secondsLeft={fs.secondsLeft}
          mode={fullscreenSupported() ? "fullscreen" : "visibility"}
          onReturn={fullscreenSupported() ? returnToFullscreen : fs.dismiss}
          onVr={xrSupported ? () => void enterXr() : undefined}
        />
      )}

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
