import type { Answer, HintResult, NetworkConfig, NetworkLink, NetworkMounted } from "../../types/api";
import { trKey } from "../text";
import type { CalcState } from "./calculator";

/** Domande a scelta: la risposta è tra quelle già sbagliate (Draft.wrong). */
export const ALREADY_WRONG = trKey("Hai già provato questa risposta: non è stata inviata di nuovo.");

/** Lavoro non inviato, nella forma comune al pannello 2D e a quello del visore (nomi di NavState). */
export interface Work {
  selected?: string | null;
  order?: string[];
  text?: string;
  pairs?: Record<string, string>;
  lines?: string[];
  /** riga scelta (0-based) e righe modificate */
  marked?: number | null;
  edited?: number[];
  /** cavi o tubi posati, nel pannello o sulla parete */
  links?: NetworkLink[];
  /** pezzi messi nei punti di fissaggio */
  mounted?: NetworkMounted;
  /** campi cambiati sugli apparati di rete */
  config?: NetworkConfig;
  /** solo 2D: apparato toccato sulla parete, il pannello si apre sulla sua scheda */
  device?: string;
  /** solo 2D: posizione (1-based) della riga da inserire, conto della calcolatrice */
  insertAt?: number;
  calc?: CalcState;
}

/** Bozza di un enigma: risposta pronta e modifiche non ancora contate in answer_change. */
export interface Draft extends Work {
  answer: Answer | null;
  changes: number;
  /** domande a scelta: risposte già sbagliate, rimandarle costerebbe altri punti */
  wrong?: string[];
}

/** Props facoltative dei due pannelli: chi non le passa riparte da zero a ogni apertura. */
export interface PanelMemory {
  loadDraft?: () => Draft | undefined;
  saveDraft?: (draft: Draft) => void;
  /** aiuti già ricevuti nella stanza */
  hints?: HintResult[];
}

/** Props comuni dei componenti per tipo di enigma. */
export interface TypeProps<D> {
  data: D;
  disabled: boolean;
  /** risposta corrente (null = incompleta). counted=false per il valore iniziale non modificato dall'utente. work = stato da ritrovare riaprendo. */
  onAnswer: (answer: Answer | null, counted?: boolean, work?: Work) => void;
  /** lavoro da cui ripartire (letto solo al montaggio) */
  work?: Work;
  /** incolla in un campo di testo: solo la lunghezza (field opzionale, default "<tipo>-text"). */
  onPaste: (chars: number, field?: string) => void;
}
