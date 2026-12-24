// Interfacce interne tra le parti del frontend (non il contratto con il server).
// engine/ (fe-3d), puzzles/ (fe-rooms), telemetry/ (fe-telemetria), candidate/ (fe-ui).
import type { ReactNode } from "react";
import type { Answer, AnswerResult, EventDataMap, GameEventType, HintResult, NetworkLink, NetworkMounted, Puzzle, Room } from "../types/api";

/** Che cosa indica il mirino: una bobina, un morsetto ("<nodo>.<morsetto>"), un cavo posato, la leva del quadro (prova dell'impianto), un apparato da configurare (id del nodo),
 *  un pezzo del banco (tipo) o un punto di fissaggio, libero o con il suo pezzo (id del punto). */
export type NetworkTarget = { puzzleId: string } & ({ material: string } | { terminal: string } | { link: number } | { breaker: true } | { node: string } | { stock: string } | { mount: string });

/** Lavoro sulle pareti di montaggio della stanza (docs/proposte/impianti.md). Il motore disegna e avvisa, lo stato è di chi usa la scena. */
export interface NetworkWork {
  /** collegamenti posati, per id dell'enigma */
  links: Record<string, NetworkLink[]>;
  /** cavo o tubo in mano; from = morsetto dove è già fissato */
  held: { puzzleId: string; material: string; from: string | null } | null;
  /** pezzo in mano, da fissare a un punto: mai insieme a un cavo */
  piece: { puzzleId: string; type: string } | null;
  /** pezzi montati, per id dell'enigma */
  mounted: Record<string, NetworkMounted>;
  /** clic su uno dei bersagli entro la distanza di interazione; il resto della parete arriva a onPropClick */
  onTarget: (target: NetworkTarget) => void;
  /** il mirino entra in un bersaglio o lo lascia (null), per la scritta a schermo */
  onAim?: (target: NetworkTarget | null) => void;
}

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
  /** pareti di montaggio: assente = si vedono ma non si possono toccare i morsetti */
  network?: NetworkWork;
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
