import { useState } from "react";
import type { ChoiceData, MatchData, NumericData } from "../../types/api";
import type { TypeProps } from "./types";
import { Steps } from "./types-components";
import { CodeBlock, languageOf } from "./highlight";

/* Presentazioni delle prove pratiche (data.view). Il formato di answer è quello dei componenti base. */

/** Colore del filo ricavato dal testo (solo aspetto). */
function wireLook(text: string): { bg: string; label: string } {
  const t = text.toLowerCase();
  if (/giallo.?verde/.test(t)) return { bg: "repeating-linear-gradient(45deg, #f2c200 0 8px, #1f8f3a 8px 16px)", label: "giallo-verde" };
  const map: [RegExp, string, string][] = [
    [/marrone/, "#7a4a24", "marrone"], [/grigio/, "#9a9ea6", "grigio"], [/nero/, "#1a1a1a", "nero"],
    [/blu|azzurro/, "#2a6fd6", "blu"], [/rosso/, "#d6342a", "rosso"], [/verde/, "#1f8f3a", "verde"],
    [/giallo/, "#f2c200", "giallo"], [/bianco/, "#f2f2f2", "bianco"], [/arancio/, "#ee8a1c", "arancio"],
  ];
  for (const [re, bg, label] of map) if (re.test(t)) return { bg, label };
  return { bg: "#6c727c", label: "" };
}

export function WiringInput({ data, disabled, onAnswer }: TypeProps<MatchData>) {
  const [map, setMap] = useState<Record<string, string>>({}); // filo -> morsetto
  const [pick, setPick] = useState<string | null>(null); // filo in mano
  const [drag, setDrag] = useState<string | null>(null);
  const commit = (next: Record<string, string>) => {
    setMap(next);
    const complete = data.left.every((x) => next[x.id]);
    onAnswer(complete ? { pairs: data.left.map((x) => [x.id, next[x.id]] as [string, string]) } : null);
  };
  const wireOn = (rid: string) => Object.keys(map).find((k) => map[k] === rid);
  const connect = (wid: string, rid: string) => {
    const next = { ...map };
    for (const k of Object.keys(next)) if (next[k] === rid) delete next[k];
    next[wid] = rid;
    setPick(null); setDrag(null);
    commit(next);
  };
  const clickWire = (id: string) => {
    if (map[id]) { const n = { ...map }; delete n[id]; commit(n); setPick(id); return; } // scollega e riprendi in mano
    setPick(pick === id ? null : id);
  };
  const clickTerm = (rid: string) => {
    if (pick) return connect(pick, rid);
    const w = wireOn(rid);
    if (w) { const n = { ...map }; delete n[w]; commit(n); setPick(w); }
  };
  const textOf = (id: string) => data.left.find((l) => l.id === id)?.text ?? "";
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Steps items={[
        "Clicca un filo (o trascinalo) e poi il morsetto a cui va collegato.",
        "Per scollegare un filo clicca di nuovo il filo o il morsetto.",
        "Quando tutti i fili sono collegati, premi Invia.",
      ]} />
      <div className="pz-wiring">
        <div className="pz-wires" role="group" aria-label="Fili">
          {data.left.map((l) => {
            const look = wireLook(l.text);
            const on = pick === l.id;
            return (
              <button key={l.id} type="button" disabled={disabled} aria-pressed={on} draggable={!disabled}
                className={`pz-wire${on ? " pz-sel" : ""}${map[l.id] ? " pz-wired" : ""}`}
                aria-label={`Filo: ${l.text}${map[l.id] ? " (collegato)" : ""}`}
                onClick={() => clickWire(l.id)}
                onDragStart={(e) => { setDrag(l.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", l.id); }}
                onDragEnd={() => setDrag(null)}>
                <span className="pz-wire-cable" style={{ background: look.bg }} aria-hidden="true" />
                <span className="pz-wire-txt">{l.text}</span>
              </button>
            );
          })}
        </div>
        <div className="pz-terminals" role="group" aria-label="Morsettiera">
          {data.right.map((r) => {
            const w = wireOn(r.id);
            return (
              <button key={r.id} type="button" disabled={disabled}
                className={`pz-term${w ? " pz-has" : ""}${pick ? " pz-ready" : ""}`}
                aria-label={`Morsetto: ${r.text}${w ? ` (collegato: ${textOf(w)})` : ""}`}
                onClick={() => clickTerm(r.id)}
                onDragOver={(e) => { if (drag) e.preventDefault(); }}
                onDrop={(e) => { e.preventDefault(); if (drag) connect(drag, r.id); }}>
                <span className="pz-term-screw" aria-hidden="true" />
                <span className="pz-term-txt">{r.text}</span>
                {w && <span className="pz-term-wire" style={{ background: wireLook(textOf(w)).bg }} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="pz-hint-text">{Object.keys(map).length}/{data.left.length} fili collegati{pick ? `. In mano: ${textOf(pick)}` : ""}</p>
    </div>
  );
}

export function PanelInput({ data, disabled, onAnswer }: TypeProps<ChoiceData>) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Steps items={["Leggi la domanda e le etichette del quadro.", "Alza la leva dell'interruttore giusto.", "Premi Invia."]} />
      {data.code && <CodeBlock code={data.code} language={languageOf(data)} />}
      <div className="pz-board" role="radiogroup" aria-label="Quadro elettrico">
        {data.options.map((o) => {
          const on = sel === o.id;
          return (
            <button key={o.id} type="button" role="radio" aria-checked={on} disabled={disabled}
              className={`pz-breaker${on ? " pz-up" : ""}`}
              onClick={() => { setSel(o.id); onAnswer({ optionId: o.id }); }}>
              <span className="pz-lever-slot" aria-hidden="true"><span className="pz-lever" /></span>
              <span className="pz-state" aria-hidden="true">{on ? "I" : "O"}</span>
              <span className="pz-label">{o.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const KEYS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "±", "0", ","];

export function MultimeterInput({ data, disabled, onAnswer, onPaste }: TypeProps<NumericData>) {
  const [raw, setRaw] = useState("");
  const set = (v: string) => {
    setRaw(v);
    const t = v.trim().replace(",", ".");
    const n = Number(t);
    onAnswer(t !== "" && Number.isFinite(n) ? { value: n } : null);
  };
  const press = (k: string) => {
    if (k === "±") return set(raw.startsWith("-") ? raw.slice(1) : "-" + raw);
    if (k === "," && /[.,]/.test(raw)) return;
    set(raw + k);
  };
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Steps items={[
        "Leggi i dati e calcola il valore che segnerebbe il multimetro.",
        "Inseriscilo con il tastierino (o con la tastiera): solo il numero" + (data.unit ? `, senza "${data.unit}"` : "") + ".",
        "Premi Invia (o Invio sulla tastiera).",
      ]} />
      {data.code && <CodeBlock code={data.code} language={languageOf(data)} />}
      <div className="pz-meter">
        <label className="pz-lcd">
          <span className="pz-sr">Valore letto</span>
          <input type="text" inputMode="decimal" value={raw} disabled={disabled} autoComplete="off" placeholder="0"
            onChange={(e) => set(e.target.value)}
            onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
          <span className="pz-lcd-unit">{data.unit ?? ""}</span>
        </label>
        <div className="pz-dial" aria-hidden="true"><span>V~</span><span>A</span><span>Ω</span></div>
        <div className="pz-keypad" role="group" aria-label="Tastierino">
          {KEYS.map((k) => (
            <button key={k} type="button" className="pz-key" disabled={disabled} onClick={() => press(k)}
              aria-label={k === "±" ? "Cambia segno" : k === "," ? "Virgola" : k}>{k}</button>
          ))}
          <button type="button" className="pz-key pz-key-wide" disabled={disabled} onClick={() => set(raw.slice(0, -1))} aria-label="Cancella ultima cifra">⌫</button>
          <button type="button" className="pz-key pz-key-wide" disabled={disabled} onClick={() => set("")} aria-label="Azzera">C</button>
        </div>
      </div>
    </div>
  );
}
