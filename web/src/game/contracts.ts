// Interfacce interne tra le parti del frontend (non il contratto con il server).
// engine/ (fe-3d), puzzles/ (fe-rooms), telemetry/ (fe-telemetria), candidate/ (fe-ui).
import type { ReactNode } from "react";
import type { Answer, AnswerResult, EventDataMap, GameEventType, HintResult, Puzzle, Room } from "../types/api";

/** Props del componente <RoomScene> esportato da game/engine/index.ts.
 *  Movimento libero in prima persona: WASD/frecce + mouse (pointer lock), la mano col dito è il mirino. */
export interface RoomSceneProps {
  room: Room;
  /** clic (con il dito puntato) su un oggetto interattivo entro la distanza di interazione. */
  onPropClick: (propId: string) => void;
  /** Porta: "locked" finché gli enigmi non sono tutti risolti; "unlocked" = risolti ma porta ancora chiusa
   *  (il clic sulla porta arriva a onPropClick e chi usa la scena passa a "open"); "open" = porta aperta
   *  con il portale visibile dietro. */
  doorState: "locked" | "unlocked" | "open";
  /** il giocatore attraversa (o clicca) il portale dietro la porta aperta: si passa alla stanza successiva. */
  onPortalEnter?: () => void;
  /** true mentre è aperto un pannello (enigma, pausa): niente movimento, pointer lock rilasciato. */
  paused: boolean;
  /** posizione del giocatore (x, z), chiamata almeno ogni 500 ms mentre si muove. */
  onPosition?: (x: number, z: number) => void;
  /** fps medio misurato, per session_meta. */
  onFps?: (avgFps: number) => void;
  /** il giocatore ha agganciato/rilasciato il mouse (per mostrare "clicca per giocare"). */
  onLockChange?: (locked: boolean) => void;
  /** nel visore (WebXR): tasto B o Y premuto mentre si gioca, per aprire la pausa. */
  onPause?: () => void;
  /** elementi 3D extra da disegnare dentro la scena (es. il pannello degli enigmi in modalità VR). */
  overlay3d?: ReactNode;
}

/** Funzione per emettere un evento: id e t li aggiunge la telemetria. */
export type Track = <T extends GameEventType>(
  type: T,
  data?: EventDataMap[T],
  ctx?: { puzzleId?: string },
) => void;

/** Props del componente <PuzzlePanel> esportato da game/puzzles/index.ts. */
export interface PuzzlePanelProps {
  puzzle: Puzzle;
  /** invia la risposta al server (via GameApi); il pannello mostra l'esito. */
  submit: (answer: Answer) => Promise<AnswerResult>;
  /** chiede l'aiuto successivo al server. */
  requestHint: () => Promise<HintResult>;
  onClose: () => void;
  track: Track;
  /** aspetto del pannello in base all'oggetto cliccato (TODOLIST: lavagna, foglio sul portablocco, monitor). */
  theme?: PanelTheme;
  /** ruolo del gioco: solo aspetto (es. i cartellini delle procedure) */
  role?: string;
}

/** whiteboard = lavagna; paper = foglio sul portablocco (schedario, scrivania); monitor = schermo del pc con finestra
 *  in stile sistema operativo anni 2000 (terminal, log-monitor); console = console del rack (server-rack). */
export type PanelTheme =
  | "whiteboard" | "paper" | "monitor" | "console" | "default"
  // elettricista: quadro elettrico (lamiera grigia, interruttori), banco da lavoro (legno e attrezzi), progetto (carta blu)
  | "panel" | "workbench" | "blueprint";

/** Tema del pannello per tipo di prop. */
export function themeForProp(type: string | undefined): PanelTheme {
  switch (type) {
    case "whiteboard": return "whiteboard";
    case "cabinet": case "desk": return "paper";
    // contabile: fogli presi da schedario, registri, scrivania e cassaforte
    case "filing-cabinet": case "ledger-shelf": case "calculator-desk": case "safe": return "paper";
    case "terminal": case "log-monitor": return "monitor";
    case "server-rack": return "console";
    case "electrical-panel": case "junction-box": return "panel";
    case "workbench": case "cable-reel": return "workbench";
    case "blueprint-table": return "blueprint";
    default: return "default";
  }
}
