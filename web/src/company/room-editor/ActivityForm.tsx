import { SKILL_LABEL } from "../format";
import { KINDS, MAX_HINTS, METER_UNITS, NO_TOLERANCE, TEXT, addRow, removeRow, swapRows } from "./draft";
import { NumberBox, Rows, TextBox, fieldId } from "./fields";
import { PasteList } from "./PasteList";
import type { Activity, Pair } from "./types";

/** Modulo di un'attività. path: posizione nella bozza, es. "items.2.activity". */
export function ActivityForm({ activity: a, path, onChange, onFocus, onSay }: {
  activity: Activity; path: string; onChange: (a: Activity) => void; onFocus: (path: string) => void; onSay: (text: string) => void;
}) {
  const k = KINDS[a.kind];
  const name = k.row ?? "";

  function rows(field: string, count: number, row: (i: number) => React.ReactNode, first = "") {
    const p = `${path}.${field}`;
    return (
      <Rows path={p} name={name} addLabel="Aggiungi una riga" count={count} min={k.min} max={k.max} row={row}
        onAdd={() => { onChange(addRow(a)); onFocus(`${p}.${count}${first}`); }}
        onRemove={(i) => { onChange(removeRow(a, i)); onFocus(`${p}.${Math.min(i, count - 2)}${first}`); onSay(`${name} ${i + 1} tolto dall'elenco.`); }}
        onSwap={(i, to) => { onChange(swapRows(a, i, to)); onFocus(`${p}.${to}.${to < i ? "up" : "down"}`); onSay(`Riga ora in posizione ${to + 1} di ${count}.`); }} />
    );
  }

  let answer: React.ReactNode;
  if ("pairs" in a) {
    const set = (i: number, part: Partial<Pair>) => onChange({ ...a, pairs: a.pairs.map((p, j) => (j === i ? { ...p, ...part } : p)) });
    answer = rows("pairs", a.pairs.length, (i) => (
      <div className="re-pair">
        <TextBox path={`${path}.pairs.${i}.left`} label={`${k.row} ${i + 1}`} max={k.chars} value={a.pairs[i].left} onChange={(left) => set(i, { left })} />
        <TextBox path={`${path}.pairs.${i}.right`} label={`${k.row2} ${i + 1}`} max={k.chars} value={a.pairs[i].right} onChange={(right) => set(i, { right })} />
      </div>
    ), ".left");
  } else if ("options" in a) {
    answer = rows("options", a.options.length, (i) => (
      <div className="re-option">
        <label className="co-check-hit">
          <input type="radio" className="co-check" name={`${path}.correct`} checked={a.correct === i} onChange={() => onChange({ ...a, correct: i })}
            id={i === Math.max(a.correct, 0) ? fieldId(`${path}.correct`) : undefined} aria-label={`${k.row} ${i + 1} è la voce giusta`} />
        </label>
        <TextBox path={`${path}.options.${i}`} label={`${k.row} ${i + 1}`} max={k.chars} value={a.options[i]}
          onChange={(v) => onChange({ ...a, options: a.options.map((o, j) => (j === i ? v : o)) })} />
      </div>
    ));
  } else if ("steps" in a) {
    answer = rows("steps", a.steps.length, (i) => (
      <TextBox path={`${path}.steps.${i}`} label={`${k.row} ${i + 1}`} max={k.chars} value={a.steps[i]}
        onChange={(v) => onChange({ ...a, steps: a.steps.map((s, j) => (j === i ? v : s)) })} />
    ));
  } else if ("value" in a) { // gli impianti hanno il loro modulo, NetworkForm: non ancora collegato
    answer = (
      <div className="re-three">
        <NumberBox path={`${path}.value`} label="Valore giusto" value={a.value} empty={null} onChange={(value) => onChange({ ...a, value })} />
        <NumberBox path={`${path}.tolerance`} label="Tolleranza" value={a.tolerance} empty={NO_TOLERANCE} onChange={(tolerance) => onChange({ ...a, tolerance })} />
        <label className="co-field">
          <span>{a.kind === "multimeter" ? "Unità" : "Unità (facoltativa)"}</span>
          {a.kind === "multimeter" ? (
            <select id={fieldId(`${path}.unit`)} value={a.unit} onChange={(e) => onChange({ ...a, unit: e.target.value })}>
              {METER_UNITS.map((u) => <option key={u}>{u}</option>)}
            </select>
          ) : (
            <input id={fieldId(`${path}.unit`)} value={a.unit} maxLength={TEXT.unit[1]} autoComplete="off" onChange={(e) => onChange({ ...a, unit: e.target.value })} />
          )}
        </label>
      </div>
    );
  }

  return (
    <>
      <label className="co-field">
        <span>Titolo</span>
        <TextBox path={`${path}.title`} max={TEXT.title[1]} value={a.title} onChange={(title) => onChange({ ...a, title })} />
      </label>
      <label className="co-field">
        <span>Testo per il candidato</span>
        <TextBox path={`${path}.prompt`} rows={3} max={TEXT.prompt[1]} value={a.prompt} onChange={(prompt) => onChange({ ...a, prompt })} />
        <span className="co-caption">{a.prompt.length} caratteri su {TEXT.prompt[1]}</span>
      </label>

      <fieldset className="re-set">
        <legend>Risposta giusta</legend>
        <p className="co-muted">
          {k.help}
          {"options" in a && " Il cerchio pieno segna la voce giusta."}
          {"value" in a && " Con tolleranza 0 vale solo il valore esatto."}
          {k.max >= 4 && " Con 4 righe o più è più difficile arrivarci per tentativi."}
        </p>
        {answer}
        {k.max > 0 && (
          <PasteList activity={a} onAdd={(next, first, count) => {
            onChange(next);
            onFocus("pairs" in a ? `${path}.pairs.${first}.left` : `${path}.${"options" in a ? "options" : "steps"}.${first}`);
            onSay(count === 1 ? "Aggiunta 1 riga." : `Aggiunte ${count} righe.`);
          }} />
        )}
      </fieldset>

      <div className="co-form-grid">
        <label className="co-field">
          <span>Competenza</span>
          <select id={fieldId(`${path}.skill`)} value={a.skill} onChange={(e) => onChange({ ...a, skill: e.target.value })}>
            <option value="">Scegli</option>
            {Object.entries(SKILL_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="co-field">
          <span>Livello</span>
          <select id={fieldId(`${path}.level`)} value={a.level} onChange={(e) => onChange({ ...a, level: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}{n === 1 ? ", il più facile" : n === 5 ? ", il più difficile" : ""}</option>)}
          </select>
        </label>
      </div>

      <fieldset className="re-set">
        <legend>Aiuti (facoltativi)</legend>
        <p className="co-muted">Il candidato li legge solo se li chiede, uno alla volta. Ogni aiuto conta nella valutazione.</p>
        <Rows path={`${path}.hints`} name="Aiuto" addLabel="Aggiungi un aiuto" count={a.hints.length} min={0} max={MAX_HINTS}
          row={(i) => <TextBox path={`${path}.hints.${i}`} label={`Aiuto ${i + 1}`} max={TEXT.hint[1]} value={a.hints[i]}
            onChange={(v) => onChange({ ...a, hints: a.hints.map((h, j) => (j === i ? v : h)) })} />}
          onAdd={() => { onChange({ ...a, hints: [...a.hints, ""] }); onFocus(`${path}.hints.${a.hints.length}`); }}
          onRemove={(i) => { onChange({ ...a, hints: a.hints.filter((_, j) => j !== i) }); onFocus(`${path}.hints`); onSay(`Aiuto ${i + 1} tolto.`); }} />
      </fieldset>
    </>
  );
}
