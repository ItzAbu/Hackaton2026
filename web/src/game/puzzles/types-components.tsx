import { useEffect, useState } from "react";
import type { ChoiceData, CodeFixData, MatchData, NumericData, SequenceData } from "../../types/api";
import type { TypeProps } from "./types";

const codeBox: React.CSSProperties = {
  background: "var(--bg)", borderRadius: 8, padding: 10, margin: "0 0 12px",
  overflowX: "auto", fontSize: 14, lineHeight: 1.5,
};
const lineNo: React.CSSProperties = { color: "var(--muted)", display: "inline-block", width: 32, textAlign: "right", marginRight: 12, userSelect: "none" };

function CodeBlock({ code }: { code: string[] }) {
  return (
    <pre style={codeBox}>
      {code.map((l, i) => (
        <div key={i}><span style={lineNo}>{i + 1}</span>{l}</div>
      ))}
    </pre>
  );
}

export function ChoiceInput({ data, disabled, onAnswer }: TypeProps<ChoiceData>) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div>
      {data.code && <CodeBlock code={data.code} />}
      <div role="radiogroup" aria-label="Opzioni" style={{ display: "grid", gap: 8 }}>
        {data.options.map((o) => (
          <label key={o.id} style={{
            display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 8, cursor: "pointer",
            background: sel === o.id ? "var(--accent-2)" : "var(--panel-2)",
          }}>
            <input type="radio" name="choice" value={o.id} checked={sel === o.id} disabled={disabled}
              onChange={() => { setSel(o.id); onAnswer({ optionId: o.id }); }} />
            <span>{o.text}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function CodeFixInput({ data, disabled, onAnswer, onPaste }: TypeProps<CodeFixData>) {
  const [line, setLine] = useState<number | null>(null);
  const [text, setText] = useState("");
  const withText = data.expects === "line+text";
  const emit = (l: number | null, t: string) => {
    if (l === null || (withText && !t.trim())) return onAnswer(null);
    onAnswer(withText ? { line: l, text: t } : { line: l });
  };
  const row = (n: number, content: string, extra?: boolean) => (
    <button key={n} type="button" disabled={disabled} aria-pressed={line === n}
      onClick={() => { setLine(n); emit(n, text); }}
      style={{
        display: "block", width: "100%", textAlign: "left", borderRadius: 4, padding: "2px 6px",
        background: line === n ? "var(--accent-2)" : "transparent", color: "var(--text)", fontWeight: 400,
        fontFamily: "inherit", fontSize: 14, fontStyle: extra ? "italic" : undefined,
      }}>
      <span style={lineNo}>{n}</span>{content}
    </button>
  );
  return (
    <div>
      <p style={{ color: "var(--muted)", margin: "0 0 6px" }}>Clicca la riga da correggere, o l'ultima riga vuota per inserirne una nuova.</p>
      <div style={codeBox}>
        <pre style={{ margin: 0 }}>
          {data.code.map((l, i) => row(i + 1, l))}
          {row(data.code.length + 1, "(dopo l'ultima riga)", true)}
        </pre>
      </div>
      {withText && (
        <label style={{ display: "grid", gap: 4 }}>
          Testo della riga
          <input type="text" value={text} disabled={disabled} autoComplete="off" spellCheck={false}
            onChange={(e) => { setText(e.target.value); emit(line, e.target.value); }}
            onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
        </label>
      )}
    </div>
  );
}

export function SequenceInput({ data, disabled, onAnswer }: TypeProps<SequenceData>) {
  const [items, setItems] = useState(data.items);
  useEffect(() => { onAnswer({ order: data.items.map((i) => i.id) }, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    onAnswer({ order: next.map((x) => x.id) });
  };
  return (
    <ol style={{ margin: 0, paddingLeft: 24, display: "grid", gap: 8 }}>
      {items.map((it, i) => (
        <li key={it.id}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", background: "var(--panel-2)", padding: "6px 10px", borderRadius: 8 }}>
            <span style={{ flex: 1 }}>{it.text}</span>
            <button type="button" className="secondary" disabled={disabled || i === 0} aria-label={`Sposta su: ${it.text}`} onClick={() => move(i, -1)}>▲</button>
            <button type="button" className="secondary" disabled={disabled || i === items.length - 1} aria-label={`Sposta giù: ${it.text}`} onClick={() => move(i, 1)}>▼</button>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function NumericInput({ data, disabled, onAnswer, onPaste }: TypeProps<NumericData>) {
  const [raw, setRaw] = useState("");
  const change = (v: string) => {
    setRaw(v);
    const t = v.trim().replace(",", ".");
    const n = Number(t);
    onAnswer(t !== "" && Number.isFinite(n) ? { value: n } : null);
  };
  return (
    <div>
      {data.code && <CodeBlock code={data.code} />}
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        Risposta
        <input type="text" inputMode="decimal" value={raw} disabled={disabled} autoComplete="off"
          onChange={(e) => change(e.target.value)}
          onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
        {data.unit && <span style={{ color: "var(--muted)" }}>{data.unit}</span>}
      </label>
    </div>
  );
}

export function MatchInput({ data, disabled, onAnswer }: TypeProps<MatchData>) {
  const [map, setMap] = useState<Record<string, string>>({});
  const change = (l: string, r: string) => {
    const next = { ...map };
    if (r) next[l] = r; else delete next[l];
    setMap(next);
    const complete = data.left.every((x) => next[x.id]);
    onAnswer(complete ? { pairs: data.left.map((x) => [x.id, next[x.id]] as [string, string]) } : null);
  };
  const used = new Set(Object.values(map));
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {data.left.map((l) => (
        <label key={l.id} style={{ display: "grid", gap: 4 }}>
          <span>{l.text}</span>
          <select value={map[l.id] ?? ""} disabled={disabled} onChange={(e) => change(l.id, e.target.value)}>
            <option value="">- scegli -</option>
            {data.right.map((r) => (
              <option key={r.id} value={r.id} disabled={used.has(r.id) && map[l.id] !== r.id}>{r.text}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
