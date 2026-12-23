import { useRef, useState } from "react";
import { KINDS } from "./draft";
import { pasteRows } from "./paste";
import type { Activity } from "./types";

const MAX_SHOWN = 20;

/** Righe prese da un foglio di calcolo: prima si vede che cosa entra e che cosa no, poi si conferma. */
export function PasteList({ activity, onAdd }: { activity: Activity; onAdd: (next: Activity, firstRow: number, count: number) => void }) {
  const [text, setText] = useState("");
  const details = useRef<HTMLDetailsElement>(null);
  const { row, row2, max } = KINDS[activity.kind];
  const { next, added, dropped } = pasteRows(activity, text);

  function confirm() {
    onAdd(next, added[0].at, added.length);
    setText("");
    details.current!.open = false;
  }

  return (
    <details className="re-more" ref={details}>
      <summary>Incolla un elenco</summary>
      <label className="co-field">
        <span>{row2 ? `Due colonne: ${row!.toLowerCase()} e ${row2.toLowerCase()}` : `Una riga per ogni voce (${row!.toLowerCase()})`}</span>
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
        <span className="co-caption">
          Copia le caselle dal foglio di calcolo e incollale qui.{row2 && " Se scrivi a mano, separa le due colonne con un punto e virgola."} Al massimo {max} righe in tutto.
        </span>
      </label>
      <p role="status" className="re-paste-count">{text.trim() && `Righe che entrano: ${added.length}. Righe scartate: ${dropped.length}.`}</p>
      {added.length > 0 && (
        <table className="re-paste">
          <caption>Entrano</caption>
          <tbody>{added.map((r) => <tr key={r.at}><th scope="row">{r.at + 1}</th>{r.cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
        </table>
      )}
      {dropped.length > 0 && (
        <table className="re-paste">
          <caption>Non entrano</caption>
          <tbody>
            {dropped.slice(0, MAX_SHOWN).map((r, i) => <tr key={i}><td>{r.text}</td><td>{r.reason}.</td></tr>)}
            {dropped.length > MAX_SHOWN && <tr><td colSpan={2}>E altre {dropped.length - MAX_SHOWN}.</td></tr>}
          </tbody>
        </table>
      )}
      <button type="button" className="co-btn co-btn-secondary" disabled={added.length === 0} onClick={confirm}>
        {added.length === 1 ? "Aggiungi 1 riga" : `Aggiungi ${added.length || "le"} righe`}
      </button>
    </details>
  );
}
