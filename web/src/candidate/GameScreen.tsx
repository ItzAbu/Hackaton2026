import { useCallback, useEffect, useRef, useState } from "react";
import { endXr, requestXr, useXrActive, useXrSupported, xrState } from "../game/engine/xr/xrState";
import type { GameApi } from "../services";
import { escLocked, FullscreenOverlay, fullscreenSupported, requestFullscreenNow, useFullscreenGuard } from "./fullscreen";
import { TouchControls } from "./TouchControls";
import { TouchDebug, touchDebugOn } from "./TouchDebug";
import { useTouchMode } from "../game/input/device";
import { ApiError, type Answer, type AnswerResult, type FinishResult, type HintResult, type Room, type RoomSummary } from "../types/api";
import { RoomScene, XrBoard, actionForCode, keyLabel, lockPointer, tripBreaker } from "../game/engine";
import { PuzzlePanel } from "../game/puzzles";
import { useNetwork } from "../game/puzzles/network/useNetwork";
import { WallText } from "../game/puzzles/network/WallText";
import { VrPuzzlePanel } from "../game/puzzles/vr/VrPuzzlePanel";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { useTelemetry } from "../game/telemetry";
import type { RoomOutcome } from "./RoomResultScreen";
import { PauseMenu } from "./PauseMenu";
import { useBinds } from "./useBinds";
import { duckMusic } from "../game/audio";
import { fmtTime } from "./fmtTime";
import { tr } from "../game/text";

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
  /** demo pubblica: la pausa non parla dei 30 secondi */
  demo?: boolean;
  /** senza 3D: gli enigmi si aprono dall'elenco. Resta in memoria, l'azienda non lo vede: potrebbe far capire una disabilità */
  flat?: boolean;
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

/** Rifiuto certo del server: la richiesta non ha cambiato nulla. Negli altri casi va riletto lo stato vero. */
function rejected(e: unknown): boolean {
  return e instanceof ApiError && (e.status === 400 || e.status === 429);
}

const noReply = () => new ApiError(0, "network_error", tr("Risposta del server non arrivata."));

/** Ogni quanto si rilegge lo stato finché l'esito di una richiesta resta sconosciuto. */
const RECHECK_MS = 4000;
const NO_HINTS: HintResult[] = [];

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

  // Zoom bloccato solo durante la partita: nelle altre pagine serve a chi ingrandisce per leggere
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>("meta[name=viewport]");
    if (!meta) return;
    const before = meta.content;
    meta.content = before + ", maximum-scale=1, user-scalable=no";
    return () => { meta.content = before; };
  }, []);

  const runFinish = useCallback(async () => {
    setClosing(true);
    setCloseError(null);
    try {
      cb.current.onFinished(await api.finish(token));
    } catch (e) {
      setCloseError(errText(e, tr("Impossibile terminare la partita. Riprova.")));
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
          setLoad({ key: attempt, error: errText(e, tr("Impossibile caricare la stanza. Controlla la connessione.")) });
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
      <div className="gm-alert">
        <h1>{tr("Partita conclusa")}</h1>
        {closeError ? (
          <>
            <p role="alert" className="gm-err">{closeError}</p>
            <button className="gm-btn gm-primary" onClick={runFinish}>{tr("Riprova")}</button>
          </>
        ) : (
          <p>{tr("Chiusura in corso...")}</p>
        )}
      </div>
    );
  }
  if (current?.error) {
    return (
      <div className="gm-alert">
        <h1>{tr("La stanza non si è aperta")}</h1>
        <p role="alert" className="gm-err">{current.error}</p>
        <button className="gm-btn gm-primary" onClick={() => setAttempt((n) => n + 1)}>{tr("Riprova")}</button>
      </div>
    );
  }
  if (!current?.room) return <div className="gm-alert"><p>{tr("Caricamento della stanza...")}</p></div>;
  return <GameView {...props} initialRoom={current.room} />;
}

function GameView({
  api, token, sessionId, sessionStartMs, roomId, rooms, languageName, demo, flat = false, fullscreenRule, onRoomDone, onFinished, initialRoom,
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
  // si giocava col mouse agganciato: solo allora va riagganciato alla ripresa, chi usa la tastiera lo perderebbe
  const mouseRef = useRef(initialRoom.paused);
  // tasto che ha aperto la pausa
  const pauseCodeRef = useRef<string | null>(null);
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
  // una richiesta è partita e non si sa se il server l'ha registrata
  const unsureRef = useRef(false);
  const lastSyncRef = useRef(0);
  // bozze e aiuti degli enigmi: solo in memoria, finché dura la stanza
  const { network, draftOf, aimText, heldText } = useNetwork(room.puzzles, showBubble, openPanel);
  const [hints, setHints] = useState<Record<string, HintResult[]>>({});
  const bubbleTimer = useRef<number | undefined>(undefined);
  const focusRef = useRef<{ id: string; since: number } | null>(null);

  useEffect(
    () => () => {
      window.clearTimeout(bubbleTimer.current);
    },
    [],
  );

  function openPause(code: string | null = null) {
    if (pauseOpenRef.current) return;
    pauseOpenRef.current = true;
    pauseCodeRef.current = code;
    if (lockedRef.current) mouseRef.current = true;
    setPauseOpen(true);
    setPauseNotice(null);
  }

  function onLockChange(l: boolean) {
    const was = lockedRef.current;
    lockedRef.current = l;
    setLocked(l);
    if (l) mouseRef.current = true;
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
      setEndError(errText(e, tr("Impossibile terminare la partita. Riprova.")));
    }
  }, [api, token, onFinished]);

  // Chiusura di un pannello con un clic: il lock va chiesto in modo sincrono nel gesto.
  // Se il browser lo rifiuta basta cliccare sulla scena: la pausa non si apre da sola.
  function closePanel() {
    relock();
    changeFocus(null);
    // nel visore l'avviso della porta compare quando il pannello si chiude
    if (xrState.active && roomSolvedRef.current && !doorOpened) showBubble(tr("Porta sbloccata! Raggiungila e usala per aprirla"));
  }

  /** In VR immersiva il mouse non va agganciato, e nemmeno per chi gioca senza. */
  function relock() {
    if (!xrState.active && mouseRef.current) lockPointer();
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

  const markRoomSolved = useCallback((nextRoomId: string | null) => {
    roomSolvedRef.current = true;
    nextRoomRef.current = nextRoomId;
    setRoomSolved(true);
    setRoom((r) => ({ ...r, puzzles: r.puzzles.map((p) => ({ ...p, solved: true })) }));
  }, []);

  /** Rilegge dal server tempo, enigmi ed esito della stanza. Se la rete manca non cambia nulla. */
  const sync = useCallback(async (): Promise<Room | undefined> => {
    if (endedRef.current || roomSolvedRef.current) return;
    lastSyncRef.current = Date.now();
    try {
      const r = await api.getRoom(token, roomId);
      unsureRef.current = false;
      deadlineRef.current = Date.now() + r.remainingSec * 1000;
      setRoom((old) => ({
        ...old,
        remainingSec: r.remainingSec,
        puzzles: old.puzzles.map((p) => {
          const now = r.puzzles.find((x) => x.id === p.id);
          return now ? { ...p, solved: p.solved || now.solved, attempts: Math.max(p.attempts, now.attempts), hintsUsed: Math.max(p.hintsUsed, now.hintsUsed) } : p;
        }),
      }));
      return r;
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 410) return;
    }
    // stanza chiusa: risolta o scaduta lo dice solo l'elenco delle stanze
    unsureRef.current = true;
    try {
      const { rooms: list } = await api.getPlay(token);
      if (endedRef.current || roomSolvedRef.current) return;
      unsureRef.current = false;
      const i = list.findIndex((r) => r.id === roomId);
      if (list[i]?.status === "solved") markRoomSolved(list[i + 1]?.id ?? null);
      else if (list[i]?.status === "timeout") void endRoom("timeout");
      else {
        endedRef.current = true;
        void runFinish();
      }
    } catch { /* rete assente: riprova il timer */ }
  }, [api, token, roomId, endRoom, runFinish, markRoomSolved]);

  useEffect(() => {
    const id = window.setInterval(() => {
      // il tempo scorre sempre, anche con il menu di pausa aperto
      if (!deadlineRef.current) return;
      const s = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setLeft(s);
      if (roomSolvedRef.current) return;
      // con una risposta senza conferma "Tempo scaduto" potrebbe essere falso: prima decide il server
      if (unsureRef.current) {
        if (Date.now() - lastSyncRef.current > RECHECK_MS) void sync();
      } else if (s <= 0) void endRoom("timeout");
    }, 500);
    return () => window.clearInterval(id);
  }, [endRoom, sync]);

  useEffect(() => {
    const onOnline = () => void sync();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [sync]);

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
      enterPortal,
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

  function enterPortal() {
    if (!endedRef.current) void endRoom("solved");
  }
  function leaveByButton() {
    closePause();
    if (doorOpened || flat) enterPortal();
    else setDoorOpened(true);
  }

  function onPropClick(propId: string) {
    if (endedRef.current) return;
    const prop = room.scene.props.find((p) => p.id === propId);
    if (!prop) return;
    if (prop.type === "door") {
      if (!doorOpen) showBubble(tr("Risolvi tutti gli enigmi per aprirla"));
      else if (!doorOpened) setDoorOpened(true);
      else showBubble(tr("Attraversa il portale per entrare nella stanza successiva"));
      return;
    }
    if (prop.puzzleId && room.puzzles.some((p) => p.id === prop.puzzleId)) {
      mouseRef.current = lockedRef.current;
      changeFocus(propId);
      return;
    }
    showBubble(prop.label ?? tr("Niente di utile qui."));
    track("object_interact", { objectId: prop.id, durationMs: BUBBLE_MS });
  }

  const focusedProp = room.scene.props.find((p) => p.id === focusedPropId);
  const openPuzzle = focusedProp?.puzzleId ? room.puzzles.find((p) => p.id === focusedProp.puzzleId) : undefined;

  useEffect(() => {
    suppressLockPauseRef.current = !!openPuzzle || ending;
  }, [openPuzzle, ending]);

  // Schermo intero: scaduti i 30 secondi la prova termina come "Termina prova".
  const touch = useTouchMode();
  const fs = useFullscreenGuard(fullscreenRule && !ending, () => {
    if (endedRef.current) return;
    fsExpiredRef.current = true;
    pauseOpenRef.current = false;
    setConfirmExit(false);
    void endRoom("exit");
  });

  // Il tasto di pausa (azione "pause") apre il menu e lo stesso tasto lo chiude. Con un enigma o un avviso aperto Tab serve al pannello.
  // Tab è un tasto di pausa solo col mouse agganciato: senza, muove il fuoco (elenco degli enigmi, pulsanti del menu).
  // Con Esc bloccato dal browser anche Esc apre e chiude la pausa.
  const pauseKeysOff = !!openPuzzle || ending || fs.outside;
  useEffect(() => {
    if (pauseKeysOff) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const esc = e.code === "Escape" && escLocked();
      if (pauseOpenRef.current) {
        const same = e.code === pauseCodeRef.current || (e.code !== "Tab" && actionForCode(e.code) === "pause");
        // Esc fuori dallo schermo intero: è il tasto che libera il mouse e apre la pausa
        if (!same && !esc && (e.code !== "Escape" || document.fullscreenElement)) return;
        e.preventDefault();
        return continueRef.current();
      }
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (esc || (actionForCode(e.code) === "pause" && (e.code !== "Tab" || lockedRef.current))) {
        e.preventDefault();
        openPause(e.code); // prima del rilascio del mouse: così l'evento di lock perso non conta come Esc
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
  const continueRef = useRef(continueGame);
  useEffect(() => { continueRef.current = continueGame; });

  async function enterXr() {
    const session = requestXr(); // SINCRONO nel clic
    if (await session) closePause();
    else setPauseNotice(tr("Il visore non ha aperto la sessione VR."));
  }

  function confirmExitNow() {
    setConfirmExit(false);
    void endRoom("exit");
  }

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
    if (res.roomSolved) markRoomSolved(res.nextRoomId);
    else void sync();
    return res;
  }

  async function submit(puzzleId: string, answer: Answer) {
    const before = unsureRef.current;
    unsureRef.current = true;
    lastSyncRef.current = Date.now();
    let res: AnswerResult;
    try {
      res = await api.answer(token, roomId, puzzleId, answer);
      if (!res) throw noReply();
    } catch (e) {
      unsureRef.current = !rejected(e) || before;
      // se era giusta il pannello lo vede da puzzle.solved
      if (!rejected(e)) await sync();
      throw e;
    }
    unsureRef.current = before;
    return applyResult(puzzleId, res);
  }

  /** Leva del quadro: invia la stessa risposta di "Prova l'impianto" del pannello. */
  async function pullBreaker(puzzleId: string) {
    const answer = draftOf(puzzleId).loadDraft()?.answer;
    let text = tr("Collega prima almeno un cavo.");
    if (answer) {
      try {
        if ((await submit(puzzleId, answer)).correct) return showBubble(tr("L'impianto funziona!"));
        text = tr("Non è corretto");
      } catch (e) {
        text = errText(e, tr("La prova non è riuscita. Riprova."));
      }
    }
    tripBreaker(puzzleId);
    showBubble(text);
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
    let res: HintResult;
    try {
      res = await api.hint(token, roomId, puzzleId);
      if (!res) throw noReply();
    } catch (e) {
      if (rejected(e)) throw e;
      unsureRef.current = true;
      const used = room.puzzles.find((p) => p.id === puzzleId)?.hintsUsed ?? 0;
      const now = (await sync())?.puzzles.find((p) => p.id === puzzleId);
      if (now && now.hintsUsed > used) throw new ApiError(409, "conflict", tr("L'aiuto è stato contato, ma il testo non è arrivato e non si può recuperare."));
      throw e;
    }
    setHints((h) => ({ ...h, [puzzleId]: [...(h[puzzleId] ?? []), res] }));
    setRoom((r) => ({
      ...r,
      puzzles: r.puzzles.map((p) => (p.id === puzzleId ? { ...p, hintsUsed: res.hintNumber } : p)),
    }));
    return res;
  }

  /** Memoria dell'enigma aperto, uguale per il pannello 2D e per quello del visore. */
  const memoryOf = (puzzleId: string) => ({ ...draftOf(puzzleId), hints: hints[puzzleId] ?? NO_HINTS });

  // Dall'elenco si apre lo stesso pannello dell'oggetto nella stanza; chiuso il pannello il fuoco torna alla voce.
  const openerRef = useRef<HTMLElement | null>(null);
  function openFromList(puzzleId: string, opener: HTMLElement) {
    if (!room.scene.props.some((p) => p.puzzleId === puzzleId)) return;
    closePause();
    openerRef.current = opener;
    openPanel(puzzleId);
  }
  function openPanel(puzzleId: string) {
    const prop = room.scene.props.find((p) => p.puzzleId === puzzleId);
    if (prop) onPropClick(prop.id);
  }
  useEffect(() => {
    if (openPuzzle || !openerRef.current) return;
    openerRef.current.focus();
    openerRef.current = null;
  }, [openPuzzle]);

  const flatTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (!pauseOpenRef.current) flatTitle.current?.focus(); }, []);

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
  const showInvite = !flat && !locked && !menuOpen && !openPuzzle && !ending && !fs.outside;
  // controlli a tocco: solo su telefono/tablet, fuori da pausa, enigmi e chiusura
  let xrBoard: React.ReactNode = null;
  if (xrActive && menuOpen) {
    xrBoard = confirmExit ? (
      <XrBoard
        title={tr("Terminare la prova?")}
        lines={[tr("Le stanze che non hai superato restano incomplete.")]}
        buttons={[{ label: tr("Sì, termina"), onPress: confirmExitNow }, { label: tr("Annulla"), onPress: () => setConfirmExit(false) }]}
        onBack={() => setConfirmExit(false)}
      />
    ) : (
      <XrBoard
        title={tr("Pausa")}
        lines={[tr("Tempo rimasto: {0}", fmtTime(left)), tr("Enigmi risolti {0} di {1}", solvedCount, room.puzzles.length), ...(pauseNotice ? [pauseNotice] : [])]}
        buttons={[
          { label: tr("Continua"), onPress: continueGame },
          { label: tr("Esci dalla VR"), onPress: () => endXr() },
          { label: tr("Termina prova"), onPress: () => setConfirmExit(true) },
        ]}
        onBack={continueGame}
      />
    );
  } else if (xrActive && !openPuzzle && !ending && bubble) {
    xrBoard = <XrBoard title={bubble} />;
  }
  const showTouch = touch && !flat && !paused && !ending && !xrActive;
  const roomNo = Math.max(0, rooms.findIndex((r) => r.id === roomId));
  const low = left < 60;

  // musica: abbassata mentre c'è un pannello enigma aperto
  const puzzleOpen = !!openPuzzle;
  useEffect(() => {
    duckMusic(puzzleOpen);
    return () => duckMusic(false);
  }, [puzzleOpen]);

  return (
    <div className={`gm-game${flat ? " is-flat" : ""}`}>
      {!flat && <SceneErrorBoundary>
        <RoomScene
          room={room}
          doorState={doorState}
          onPortalEnter={enterPortal}
          paused={paused}
          onPropClick={onPropClick}
          onPosition={setPosition}
          onFps={setFps}
          onLockChange={onLockChange}
          onPause={() => openPause()}
          network={{ ...network, onTarget: (t) => ("breaker" in t && !room.puzzles.find((p) => p.id === t.puzzleId)?.solved ? void pullBreaker(t.puzzleId) : network.onTarget(t)) }}
          overlay3d={xrActive && openPuzzle ? (
            <VrPuzzlePanel
              key={openPuzzle.id}
              puzzle={openPuzzle}
              submit={(a) => submit(openPuzzle.id, a)}
              requestHint={() => hint(openPuzzle.id)}
              {...memoryOf(openPuzzle.id)}
              onClose={closePanel}
              track={track}
              // a scatti di 10 secondi: ogni cambio ridisegna tutto il pannello
              clock={fmtTime(left > 60 ? left - (left % 10) : left)}
            />
          ) : xrBoard}
        />
      </SceneErrorBoundary>}

      {/* sotto l'avviso dello schermo intero nulla deve prendere il fuoco */}
      <div className="gm-layer" inert={fs.outside}>
        <header className={`gm-hud${touch && !flat ? " is-touch" : ""}`} aria-label={tr("Stato della stanza")}>
          <div>
            <h1>{room.title}</h1>
            <p>{tr("Stanza {0} di {1}{2}", roomNo + 1, rooms.length, languageName ? `, ${languageName}` : "")}</p>
          </div>
          {/* ogni tratto è lungo quanto il tempo massimo della stanza */}
          <ol className="gm-line" role="img" aria-label={tr("Stanza {0} di {1}", roomNo + 1, rooms.length)}>
            {rooms.map((r, i) => (
              <li key={r.id} style={{ flexGrow: r.timeLimitSec, flexBasis: 0 }}>
                {i <= roomNo && <i style={{ width: `calc((100% - 18px) * ${i < roomNo ? 1 : 1 - Math.min(1, left / room.timeLimitSec)})` }} />}
                <span className={`gm-node${i < roomNo ? " is-done" : i === roomNo ? " is-now" : ""}`} />
              </li>
            ))}
          </ol>
          <div className={`gm-time${low ? " is-low" : ""}`}>
            <span aria-label={tr("Tempo rimasto nella stanza")}>{fmtTime(left)}</span>
            {low && <small>{tr("Ultimo minuto")}</small>}
          </div>
        </header>

        {flat && (
          <div className="gm-flat-head">
            <h2 ref={flatTitle} tabIndex={-1}>{tr("Enigmi della stanza")}</h2>
            <p>{tr("Apri gli enigmi dall'elenco. Quando li hai risolti tutti puoi aprire la porta.")}</p>
          </div>
        )}
        <ul className="gm-todo" aria-label={tr("Enigmi risolti {0} di {1}", solvedCount, room.puzzles.length)} inert={!!openPuzzle || ending}>
          {room.puzzles.map((p) => {
            const state = p.solved ? "is-done" : p.id === openPuzzle?.id ? "is-now" : "";
            return (
              <li key={p.id} className={state}>
                <button type="button" onClick={(e) => openFromList(p.id, e.currentTarget)}>
                  <span className={`gm-node ${state}`} aria-hidden />
                  <span>{p.title}{p.solved ? tr(" (risolto)") : <span className="gm-sr"> {tr("(da risolvere)")}</span>}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {doorOpen && !openPuzzle && (
          <div className="gm-plate gm-say at-door">
            <span className="gm-node is-now" aria-hidden />
            <span role="status">{flat ? tr("Porta sbloccata!") : doorOpened ? tr("Attraversa il portale per entrare nella stanza successiva") : tr("Porta sbloccata! Raggiungila e usala per aprirla")}</span>
            {/* senza mouse la porta non si può cliccare */}
            <button type="button" className="gm-btn gm-small" onClick={leaveByButton}>{doorOpened ? tr("Vai avanti") : tr("Apri la porta")}</button>
          </div>
        )}
        {left <= 0 && !doorOpen && !ending && (
          <div className="gm-plate gm-say at-door" role="status">{tr("Tempo finito. Aspetto dal server l'esito dell'ultima risposta.")}</div>
        )}
        {bubble && <div className="gm-plate gm-say at-bubble" role="status">{bubble}</div>}

        {flat && <button type="button" className="gm-btn gm-flat-pause" inert={!!openPuzzle || menuOpen || ending} onClick={() => openPause()}>{tr("Pausa")}</button>}

        {!flat && !openPuzzle && !menuOpen && !ending && <WallText aim={aimText} held={heldText} />}

        {flat || openPuzzle || menuOpen ? null : touch ? (
          <div className="gm-plate gm-help is-touch">{tr("Joystick: cammina. Trascina: guarda. Usa: interagisci.")}</div>
        ) : (
          <div className="gm-plate gm-help">
            <span>{[binds.forward, binds.left, binds.back, binds.right].map((k, i) => <kbd key={i}>{legend(k)}</kbd>)} {tr("muoviti")}</span>
            <span>{tr("Mouse o")} {[binds.turnLeft, binds.turnRight].map((k, i) => <kbd key={i}>{legend(k)}</kbd>)} {tr("guarda")}</span>
            <span>{tr("Clic o")} <kbd>E</kbd> {tr("interagisci")}</span>
            <span><kbd>{legend(binds.pause)}</kbd> {tr("pausa")}</span>
            <span><kbd>Esc</kbd> {escLocked() ? tr("pausa, tenuto premuto esce dallo schermo intero") : tr("esce dallo schermo intero")}</span>
          </div>
        )}

        {showInvite && !touch && <div className="gm-plate gm-say at-invite" role="status">{tr("Clicca sulla scena o usa le frecce")}{!doorOpen && tr(", oppure apri un enigma dall'elenco")}</div>}

        {menuOpen && (
          <PauseMenu
            onXr={flat ? undefined : () => void enterXr()}
            demo={demo}
            flat={flat}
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
          <PuzzlePanel
            key={openPuzzle.id}
            puzzle={openPuzzle}
            submit={(a) => submit(openPuzzle.id, a)}
            requestHint={() => hint(openPuzzle.id)}
            {...memoryOf(openPuzzle.id)}
            onClose={closePanel}
            track={track}
            clock={fmtTime(left)}
          />
        )}
      </div>

      {showTouch && <TouchControls onPause={() => openPause()} />}
      {touchDebugOn && <TouchDebug />}

      {fs.outside && !ending && (
        <FullscreenOverlay
          secondsLeft={fs.secondsLeft}
          mode={fullscreenSupported() ? "fullscreen" : "visibility"}
          onReturn={fullscreenSupported() ? returnToFullscreen : fs.dismiss}
          onVr={xrSupported && !flat ? () => void enterXr() : undefined}
        />
      )}

      {ending && (
        <div className="gm-alert">
          {endError ? (
            <>
              <p role="alert" className="gm-err">{endError}</p>
              <button className="gm-btn gm-primary" onClick={runFinish}>{tr("Riprova")}</button>
            </>
          ) : (
            <p>{tr("Salvataggio in corso...")}</p>
          )}
        </div>
      )}
    </div>
  );
}
