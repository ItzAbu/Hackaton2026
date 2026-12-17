// Interfacce interne tra le parti del frontend (non il contratto con il server).
// engine/ (fe-3d), puzzles/ (fe-rooms), telemetry/ (fe-telemetria), candidate/ (fe-ui).
import type { Answer, AnswerResult, EventDataMap, GameEventType, HintResult, Puzzle, Room } from "../types/api";

/** Props del componente <RoomScene> esportato da game/engine/index.ts. */
export interface RoomSceneProps {
  room: Room;
  /** id della prop su cui la camera è centrata, null = vista d'insieme. */
  focusedPropId: string | null;
  /** clic su un oggetto della stanza. */
  onPropClick: (propId: string) => void;
  /** clic sul vuoto / pavimento: torna alla vista d'insieme. */
  onBackgroundClick: () => void;
  /** true quando tutti gli enigmi sono risolti: la porta si apre. */
  doorOpen: boolean;
  /** chiamata quando la camera arriva su un punto (x, z del punto osservato). */
  onViewChange?: (x: number, z: number) => void;
  /** fps medio misurato, per session_meta. */
  onFps?: (avgFps: number) => void;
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
}
