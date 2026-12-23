// Formato comune con il server: docs/proposte/crea-stanze.md, "Piano di lavoro e formato comune"; impianti: docs/proposte/impianti.md.
import type { NetworkLink, NetworkMaterial, NetworkNode, NetworkSystem } from "../../types/api";

export type ActivityKind = "wiring" | "ledger" | "panel" | "documents" | "choice" | "multimeter" | "calculator" | "procedure" | "network";

export interface Pair { left: string; right: string }
/** Componente di un impianto; cell: posto sulla parete, da 0 a 7. */
export interface DraftNode { id: string; type: string; cell: number; label?: string }
interface ActivityBase { title: string; prompt: string; skill: string; level: number; hints: string[] }
export type Activity = ActivityBase & (
  | { kind: "wiring" | "ledger"; pairs: Pair[] }
  /** correct: indice della voce giusta, -1 finché l'azienda non la indica */
  | { kind: "panel" | "documents" | "choice"; options: string[]; correct: number }
  /** value: null finché il campo è vuoto */
  | { kind: "multimeter" | "calculator"; value: number | null; tolerance: number; unit: string }
  | { kind: "procedure"; steps: string[] }
  /** links: la rete giusta, posata dall'azienda */
  | { kind: "network"; system: NetworkSystem; nodes: DraftNode[]; links: NetworkLink[]; materials: string[] });
export type NetworkActivity = Extract<Activity, { kind: "network" }>;

export interface RoomItem { point: string; prop: string; activity?: Activity }
export interface RoomDraft { title: string; environment: string; timeLimitMin: number; items: RoomItem[] }

export interface PointProp { type: string; name: string; kinds: ActivityKind[] }
export interface RoomPoint { id: string; label: string; x: number; z: number; rotationY: number; props: PointProp[] }
/** Origine al centro della stanza: porta verso z negativo, partenza verso z positivo. */
export interface RoomEnvironment { id: string; name: string; description: string; layout: string; width: number; depth: number; points: RoomPoint[] }

/** Componenti, materiali e posti della parete di montaggio, dal server. */
export interface NetworkCatalog {
  parts: (Omit<NetworkNode, "id" | "x" | "y"> & { system: NetworkSystem })[];
  materials: (NetworkMaterial & { system: NetworkSystem })[];
  cells: { x: number; y: number }[];
}

/** Modello pronto: arriva solo con l'accesso azienda, perché contiene le risposte. */
export interface RoomTemplate { id: string; name: string; description: string; trade: string; draft: RoomDraft }

export interface DraftProblem { path: string; message: string; level: "error" | "warning" }
