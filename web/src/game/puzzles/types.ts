import type { Answer } from "../../types/api";

/** Props comuni dei componenti per tipo di enigma. */
export interface TypeProps<D> {
  data: D;
  disabled: boolean;
  /** risposta corrente (null = incompleta). counted=false per il valore iniziale non modificato dall'utente. */
  onAnswer: (answer: Answer | null, counted?: boolean) => void;
  /** incolla in un campo di testo: solo la lunghezza (field opzionale, default "<tipo>-text"). */
  onPaste: (chars: number, field?: string) => void;
}
