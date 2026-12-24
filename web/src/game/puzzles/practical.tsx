import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { ChoiceData, MatchData, NetworkConfig, NetworkData, NetworkLink, NumericData } from "../../types/api";
import type { TypeProps } from "./types";
import { ReadValue, Steps } from "./types-components";
import { CALC_START, calcPress, OPS, type CalcState } from "./calculator";
import { parseNumber } from "./number";
import { CodeBlock, languageOf } from "./highlight";
import { NetworkBoard } from "./network/NetworkBoard";
import { badNodes, networkAnswer } from "./network/config";
import { DeviceCard } from "./network/DeviceCard";
import { nodeName, PIECE } from "./network/links";
import { PingBench } from "./network/PingBench";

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
  const hit = map.find(([re]) => re.test(t));
  // coppie dei cavi di rete: "bianco-verde" non è "verde"
  if (hit && /bianco.(arancio|verde|blu|marrone)/.test(t)) {
    const [, bg, label] = map.find(([re]) => re.test(t.replace(/bianco./g, "")))!;
    return { bg: `repeating-linear-gradient(45deg, #f2f2f2 0 8px, ${bg} 8px 16px)`, label: `bianco-${label}` };
  }
  if (hit) return { bg: hit[1], label: hit[2] };
  return { bg: "#6c727c", label: "" };
}

/** Rete informatica: si collega, si configura e si prova con il ping. */
export function LanInput({ data, disabled, onAnswer, work }: TypeProps<NetworkData>) {
  const [links, setLinks] = useState(work?.links ?? []);
  const [config, setConfig] = useState(work?.config ?? {});
  // jump: dallo schema si va alla scheda, dall'elenco ci si è già
  const [open, setOpen] = useState({ device: work?.device ?? "", jump: !!work?.device });
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open.jump) return;
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "nearest" });
  }, [open]);
  const change = (l: NetworkLink[], c: NetworkConfig) => {
    setLinks(l);
    setConfig(c);
    onAnswer(networkAnswer(data, l, c), true, { links: l, config: c });
  };
  const bad = badNodes(data, config);
  return (
    <div className="pz-tool">
      <Steps items={[
        "Scegli un cavo, tocca una porta e poi un'altra: il cavo resta collegato. Ogni porta tiene un cavo solo. Puoi farlo anche con i campi sotto lo schema.",
        "Per togliere un cavo toccalo nello schema, oppure premi Togli nell'elenco.",
        "Tocca il nome di un apparato, o sceglilo dall'elenco, per configurarlo.",
        "Prova la rete con il ping quante volte vuoi, poi premi Consegna la rete.",
      ]} />
      <div className="pz-use">
        <NetworkBoard data={data} links={links} disabled={disabled} onChange={(l) => change(l, config)}
          config={config} device={open.device} onDevice={(device) => setOpen({ device, jump: true })}>
          <DeviceCard ref={card} data={data} config={config} device={open.device} disabled={disabled}
            onDevice={(device) => setOpen({ device, jump: false })} onChange={(c) => change(links, c)} />
        </NetworkBoard>
        <PingBench data={data} links={links} config={config} />
        <p role="status">{bad.length > 0 && `Prima di consegnare correggi i campi segnati: ${bad.map((n) => nodeName(data, n)).join(", ")}.`}</p>
      </div>
    </div>
  );
}

/** Impianto da costruire: gli stessi collegamenti della parete di montaggio. */
export function NetworkInput({ data, disabled, onAnswer, work }: TypeProps<NetworkData>) {
  const [links, setLinks] = useState(work?.links ?? []);
  const { one, end, send } = PIECE[data.system];
  return (
    <div className="pz-tool">
      <Steps items={[
        `Scegli un ${one}, tocca un ${end} e poi un altro: il ${one} resta posato. Puoi farlo anche con i campi sotto lo schema.`,
        `Per togliere un ${one} toccalo nello schema, oppure premi Togli nell'elenco.`,
        `Quando hai finito premi ${send}.`,
      ]} />
      <div className="pz-use">
        <NetworkBoard data={data} links={links} disabled={disabled}
          onChange={(next) => { setLinks(next); onAnswer(next.length ? { links: next } : null, true, { links: next }); }} />
      </div>
    </div>
  );
}

export function WiringInput({ data, disabled, onAnswer, work }: TypeProps<MatchData>) {
  const [map, setMap] = useState<Record<string, string>>(work?.pairs ?? {}); // filo -> morsetto
  const [pick, setPick] = useState<string | null>(null); // filo in mano
  const [drag, setDrag] = useState<string | null>(null);
  const commit = (next: Record<string, string>) => {
    setMap(next);
    const complete = data.left.every((x) => next[x.id]);
    onAnswer(complete ? { pairs: data.left.map((x) => [x.id, next[x.id]] as [string, string]) } : null, true, { pairs: next });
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
    <div className="pz-tool">
      <Steps items={[
        "Clicca un filo (o trascinalo) e poi il morsetto a cui va collegato.",
        "Per scollegare un filo clicca di nuovo il filo o il morsetto.",
        "Quando tutti i fili sono collegati, premi Invia.",
      ]} />
      <div className="pz-use">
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
                  {map[l.id] && <small aria-hidden="true">✓</small>}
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
        <p className="pz-hint-text" aria-live="polite">{pick ? `In mano: ${textOf(pick)}. Scegli il morsetto.` : `Fili collegati: ${Object.keys(map).length} di ${data.left.length}. Scegli un filo, poi il suo morsetto.`}</p>
      </div>
    </div>
  );
}

export function PanelInput({ data, disabled, onAnswer, work }: TypeProps<ChoiceData>) {
  const [sel, setSel] = useState<string | null>(work?.selected ?? null);
  return (
    <div className="pz-tool">
      <Steps items={["Leggi la domanda e le etichette del quadro.", "Aziona l'interruttore giusto.", "Premi Invia."]} />
      <div className="pz-use">
        {data.code && <CodeBlock code={data.code} language={languageOf(data)} />}
        <div className="pz-board" role="radiogroup" aria-label="Quadro elettrico">
          {data.options.map((o) => {
            const on = sel === o.id;
            return (
              <button key={o.id} type="button" role="radio" aria-checked={on} disabled={disabled}
                className={`pz-breaker${on ? " pz-on" : ""}`}
                onClick={() => { setSel(o.id); onAnswer({ optionId: o.id }, true, { selected: o.id }); }}>
                <span className={`gm-node${on ? " is-now" : ""}`} aria-hidden="true" />
                <span className="pz-label">{o.text}</span>
                <span className="pz-lever" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const KEYS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "±", "0", ","];

export function MultimeterInput({ data, disabled, onAnswer, onPaste, work }: TypeProps<NumericData>) {
  const [raw, setRaw] = useState(work?.text ?? "");
  const set = (v: string) => {
    setRaw(v);
    const n = parseNumber(v);
    onAnswer(n === null ? null : { value: n }, true, { text: v });
  };
  const press = (k: string) => {
    if (k === "±") return set(raw.startsWith("-") ? raw.slice(1) : "-" + raw);
    if (k === "," && /[.,]/.test(raw)) return;
    set(raw + k);
  };
  return (
    <div className="pz-tool">
      <Steps items={[
        "Leggi i dati e calcola il valore che segnerebbe il multimetro.",
        "Inseriscilo con il tastierino (o con la tastiera): solo il numero" + (data.unit ? `, senza "${data.unit}"` : "") + ".",
        "Premi Invia (o Invio sulla tastiera).",
      ]} />
      <div className="pz-use">
        {data.code && <CodeBlock code={data.code} language={languageOf(data)} />}
        <div className="pz-meter">
          <label className="pz-lcd">
            <span className="gm-sr">Valore letto</span>
            <input type="text" inputMode="decimal" value={raw} disabled={disabled} autoComplete="off" placeholder="0"
              onChange={(e) => set(e.target.value)}
              onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
            <span className="pz-lcd-unit">{data.unit ?? ""}</span>
          </label>
          <div className="pz-dial" aria-hidden="true">{["V", "A", "Ω"].map((u) => <span key={u} className={data.unit?.endsWith(u) ? "pz-on" : undefined}>{u}</span>)}</div>
          <div className="pz-keypad" role="group" aria-label="Tastierino">
            {KEYS.map((k) => (
              <button key={k} type="button" className="pz-key" disabled={disabled} onClick={() => press(k)}
                aria-label={k === "±" ? "Cambia segno" : k === "," ? "Virgola" : k}>{k}</button>
            ))}
            <button type="button" className="pz-key pz-key-wide" disabled={disabled} onClick={() => set(raw.slice(0, -1))} aria-label="Cancella ultima cifra">⌫</button>
            <button type="button" className="pz-key pz-key-wide" disabled={disabled} onClick={() => set("")} aria-label="Azzera">C</button>
          </div>
        </div>
        <ReadValue raw={raw} unit={data.unit} />
      </div>
    </div>
  );
}

const CALC_KEYS = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ",", "=", "+", "⌫", "C"];
const CALC_NAMES: Record<string, string> = { "÷": "Diviso", "×": "Per", "−": "Meno", "+": "Più", "=": "Uguale", ",": "Virgola", "⌫": "Cancella ultima cifra", C: "Azzera" };
const TYPED: Record<string, string> = { "/": "÷", "*": "×", "-": "−", "+": "+", "=": "=" };

/** Calcolatrice da tavolo con rotolo di carta: la risposta è il valore sul display, a conto chiuso. */
export function CalculatorInput({ data, disabled, onAnswer, onPaste, work }: TypeProps<NumericData>) {
  const [calc, setCalc] = useState<CalcState>(work?.calc ?? { ...CALC_START, text: work?.text ?? "" });
  const update = (next: CalcState) => {
    setCalc(next);
    const n = next.pending ? null : parseNumber(next.text);
    onAnswer(n === null ? null : { value: n }, true, { text: next.pending ? "" : next.text, calc: next });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    // Invio chiude il conto in sospeso; a conto chiuso lo gestisce il pannello e invia la risposta
    const k = e.key === "Enter" ? (calc.pending ? "=" : undefined) : e.key === "-" && !calc.text ? undefined : TYPED[e.key];
    if (!k) return;
    e.preventDefault();
    e.stopPropagation();
    update(calcPress(calc, k));
  };
  return (
    <div className="pz-tool">
      <Steps items={[
        "Fai i conti con i tasti (o con la tastiera). Il punto separa le migliaia, la virgola i decimali.",
        "Premi = per chiudere il conto: vale il numero sul display" + (data.unit ? `, in ${data.unit}` : "") + ".",
        "Premi Invia.",
      ]} />
      <div className="pz-use">
        {data.code && <CodeBlock code={data.code} language={languageOf(data)} />}
        <div className="pz-calc">
          <ol className="pz-tape" aria-label="Rotolo di carta">
            {calc.tape.slice(-6).map((t, i) => <li key={calc.tape.length + i}>{t}</li>)}
          </ol>
          <label className="pz-lcd">
            <span className="gm-sr">Display</span>
            <input type="text" inputMode="decimal" value={calc.text} disabled={disabled} autoComplete="off" placeholder="0"
              onKeyDown={onKeyDown}
              // dopo un operatore si scrive un numero nuovo, non in coda al vecchio
              onChange={(e) => update({ ...calc, text: calc.fresh && e.target.value.startsWith(calc.text) ? e.target.value.slice(calc.text.length) : e.target.value, fresh: false })}
              onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
            <span className="pz-lcd-unit">{calc.pending?.op ?? data.unit ?? ""}</span>
          </label>
          <div className="pz-keypad" role="group" aria-label="Tasti">
            {CALC_KEYS.map((k) => (
              <button key={k} type="button" className={`pz-key${OPS.includes(k) || k === "=" ? " pz-key-op" : ""}${k === "⌫" || k === "C" ? " pz-key-wide" : ""}`}
                disabled={disabled} aria-label={CALC_NAMES[k] ?? k} onClick={() => update(calcPress(calc, k))}>{k}</button>
            ))}
          </div>
        </div>
        {calc.pending
          ? <p className="pz-hint-text" style={{ minHeight: "1.4em" }}>Conto in sospeso: premi = per avere il risultato.</p>
          : <ReadValue raw={calc.text} unit={data.unit} />}
      </div>
    </div>
  );
}
