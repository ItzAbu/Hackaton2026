// Formato comune con il server: docs/proposte/crea-stanze.md, "Piano di lavoro e formato comune".
export type ActivityKind = "wiring" | "ledger" | "panel" | "documents" | "choice" | "multimeter" | "calculator" | "procedure";

export interface Pair { left: string; right: string }
interface ActivityBase { title: string; prompt: string; skill: string; level: number; hints: string[] }
export type Activity = ActivityBase & (
  | { kind: "wiring" | "ledger"; pairs: Pair[] }
  /** correct: indice della voce giusta, -1 finché l'azienda non la indica */
  | { kind: "panel" | "documents" | "choice"; options: string[]; correct: number }
  /** value: null finché il campo è vuoto */
  | { kind: "multimeter" | "calculator"; value: number | null; tolerance: number; unit: string }
  | { kind: "procedure"; steps: string[] });

export interface RoomItem { point: string; prop: string; activity?: Activity }
export interface RoomDraft { title: string; environment: string; timeLimitMin: number; items: RoomItem[] }

export interface PointProp { type: string; name: string; kinds: ActivityKind[] }
export interface RoomPoint { id: string; label: string; x: number; z: number; rotationY: number; props: PointProp[] }
/** Origine al centro della stanza: porta verso z negativo, partenza verso z positivo. */
export interface RoomEnvironment { id: string; name: string; description: string; layout: string; width: number; depth: number; points: RoomPoint[] }

export interface DraftProblem { path: string; message: string; level: "error" | "warning" }
