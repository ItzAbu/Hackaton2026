// Campi piccoli usati dai moduli dell'editor. L'id di ogni campo è il suo percorso nella bozza.
import { useState, type ReactNode } from "react";
import { parseNumber, plainNumber } from "../../game/puzzles/number";

export const fieldId = (path: string): string => `re-${path}`;

/** Testo su un solo paragrafo che cresce in altezza: nel gioco gli a capo non si vedono. */
export function TextBox({ path, value, max, onChange, label, rows = 1 }: {
  path: string; value: string; max: number; onChange: (v: string) => void; label?: string; rows?: number;
}) {
  return (
    <textarea id={fieldId(path)} className="re-text" rows={rows} maxLength={max} value={value} aria-label={label} placeholder={label}
      autoComplete="off" onChange={(e) => onChange(e.target.value.replace(/[\r\n]+/g, " "))} />
  );
}

/** Numero scritto all'italiana, letto con la stessa regola del gioco. empty: valore salvato se il campo è vuoto o non valido. */
export function NumberBox<E extends number | null>({ path, value, empty, onChange, label }: {
  path: string; value: number | E; empty: E; onChange: (v: number | E) => void; label: string;
}) {
  const [typed, setTyped] = useState("");
  const read = parseNumber(typed);
  // se il valore è cambiato da fuori, il testo scritto prima non vale più
  const raw = read === value || (read === null && value === empty) ? typed : value === null || value === empty ? "" : plainNumber(value);
  const shown = parseNumber(raw);
  const wrong = raw.trim() !== "" && shown === null;
  const note = `${fieldId(path)}-note`;
  return (
    <div className="co-field">
      <label htmlFor={fieldId(path)}>{label}</label>
      <input id={fieldId(path)} type="text" inputMode="decimal" maxLength={12} autoComplete="off" value={raw} aria-invalid={wrong} aria-describedby={note}
        onChange={(e) => { setTyped(e.target.value); onChange(parseNumber(e.target.value) ?? empty); }} />
      <span className="co-caption" id={note} aria-live="polite">
        {wrong ? "Non è un numero: usa cifre e virgola." : shown !== null && /[.,]/.test(raw) ? `Valore letto: ${plainNumber(shown)}` : ""}
      </span>
    </div>
  );
}

/** Elenco di righe da aggiungere, togliere e spostare. */
export function Rows({ path, name, addLabel, count, min, max, row, onAdd, onRemove, onSwap }: {
  path: string; name: string; addLabel: string; count: number; min: number; max: number;
  row: (i: number) => ReactNode; onAdd: () => void; onRemove: (i: number) => void; onSwap?: (from: number, to: number) => void;
}) {
  // aria-disabled e non disabled: arrivati al limite il focus resta sul pulsante
  const button = (i: number, id: string, sign: string, text: string, off: boolean, run: () => void) => (
    <button type="button" className="co-btn co-btn-secondary re-sq" id={fieldId(`${path}.${i}.${id}`)} aria-disabled={off}
      aria-label={`${text}: ${name} ${i + 1}`} onClick={() => { if (!off) run(); }}><span aria-hidden="true">{sign}</span></button>
  );
  return (
    <>
      <ol className="re-rows">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <div className="re-row-body">{row(i)}</div>
            <span className="re-row-tools">
              {onSwap && button(i, "up", "▲", "Sposta su", i === 0, () => onSwap(i, i - 1))}
              {onSwap && button(i, "down", "▼", "Sposta giù", i === count - 1, () => onSwap(i, i + 1))}
              {button(i, "remove", "✕", "Togli", count <= min, () => onRemove(i))}
            </span>
          </li>
        ))}
      </ol>
      <button type="button" className="co-btn co-btn-secondary" id={fieldId(path)} aria-disabled={count >= max}
        onClick={() => { if (count < max) onAdd(); }}>{addLabel}</button>
    </>
  );
}
