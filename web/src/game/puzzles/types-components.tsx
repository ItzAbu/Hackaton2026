import { useEffect, useRef, useState } from "react";
import type { ChoiceData, CodeFixData, MatchData, NumericData, SequenceData } from "../../types/api";
import type { TypeProps, Work } from "./types";
import { parseNumber, plainNumber } from "./number";
import { CodeEditor } from "./CodeEditor";
import { CodeBlock, Highlighted, LangLabel, languageOf } from "./highlight";

/** Istruzioni operative: chiuse sotto la domanda, si aprono con un clic. */
export function Steps({ items }: { items: string[] }) {
  return (
    <details className="pz-steps">
      <summary>Come si risponde</summary>
      <ol>
        {items.map((t, i) => <li key={i}>{t}</li>)}
      </ol>
    </details>
  );
}

/** documents: le opzioni sono fogli affiancati sul tavolo. */
export function ChoiceInput({ data, disabled, onAnswer, work, documents = false }: TypeProps<ChoiceData> & { documents?: boolean }) {
  const [sel, setSel] = useState<string | null>(work?.selected ?? null);
  return (
    <div className="pz-tool">
      <Steps items={documents
        ? ["Leggi la domanda e confronta i fogli.", "Scegli il foglio giusto.", "Premi Invia."]
        : ["Leggi la domanda (e il codice, se c'è).", "Scegli una risposta.", "Premi Invia."]} />
      <div className="pz-use">
        {data.code && <CodeBlock code={data.code} language={languageOf(data)} />}
        <div role="radiogroup" aria-label={documents ? "Fogli" : "Opzioni"} className={`pz-options${documents ? " pz-docs" : ""}`}>
          {data.options.map((o) => (
            <label key={o.id} className={`pz-option${sel === o.id ? " pz-on" : ""}`}>
              <input type="radio" className="gm-radio" name="choice" value={o.id} checked={sel === o.id} disabled={disabled}
                onChange={() => { setSel(o.id); onAnswer({ optionId: o.id }, true, { selected: o.id }); }} />
              <span>{o.text}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

type Sel = { kind: "edit"; n: number } | { kind: "insert"; at: number } | null;

export function CodeFixInput(props: TypeProps<CodeFixData>) {
  return (props.data.expects as string) === "code" ? <CodeFixEditor {...props} /> : <CodeFixLineInput {...props} />;
}

function CodeFixEditor({ data, disabled, onAnswer, onPaste, work }: TypeProps<CodeFixData>) {
  const lang = languageOf(data);
  return (
    <div className="pz-tool">
      <Steps items={[
        "Leggi il codice e trova il problema.",
        "Correggilo direttamente nell'editor (puoi modificare, aggiungere o togliere righe).",
        "Premi Invia (o Ctrl+Invio).",
      ]} />
      <div className="pz-use">
        <LangLabel language={lang} />
        <CodeEditor original={data.code} initial={work?.lines} language={lang} disabled={disabled}
          onChange={(lines, counted, raw) => onAnswer(lines ? { code: lines } : null, counted, { lines: raw })}
          onPaste={(n) => onPaste(n, "code-editor")} />
      </div>
    </div>
  );
}

function CodeFixLineInput({ data, disabled, onAnswer, onPaste, work }: TypeProps<CodeFixData>) {
  const [sel, setSel] = useState<Sel>(() => work?.insertAt ? { kind: "insert", at: work.insertAt } : work?.marked != null ? { kind: "edit", n: work.marked + 1 } : null);
  const [text, setText] = useState(() => work?.insertAt ? work.text ?? "" : work?.marked != null ? work.lines?.[work.marked] ?? "" : "");
  const withText = data.expects === "line+text";
  const total = data.code.length;
  const lang = languageOf(data);
  const lineOf = (s: Sel) => (s === null ? null : s.kind === "edit" ? s.n : s.at);

  const lastTyped = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // answer_change: ogni scelta di riga conta una volta; la digitazione conta a sessioni (pausa > 2 s)
  const emit = (s: Sel, t: string, counted = true) => {
    const l = lineOf(s);
    const keep: Work = s?.kind === "edit"
      ? { marked: s.n - 1, lines: data.code.map((c, i) => (i === s.n - 1 ? t : c)), edited: withText ? [s.n - 1] : [] }
      : { insertAt: s?.at, text: t };
    if (l === null || (withText && !t.trim())) return onAnswer(null, counted, keep);
    onAnswer(withText ? { line: l, text: t } : { line: l }, counted, keep);
  };
  const chooseEdit = (n: number) => {
    if (sel?.kind === "edit" && sel.n === n) return; // stessa riga: non perdere il testo scritto
    const t = data.code[n - 1].trim() === "" ? "" : data.code[n - 1];
    const s: Sel = { kind: "edit", n };
    setSel(s); setText(t); emit(s, t);
  };
  const chooseInsert = (at: number) => {
    if (sel?.kind === "insert" && sel.at === at) return;
    const t = sel?.kind === "insert" ? text : "";
    const s: Sel = { kind: "insert", at };
    setSel(s); setText(t); emit(s, t);
  };
  const selKey = sel === null ? "" : `${sel.kind}${sel.kind === "edit" ? sel.n : sel.at}`;
  // da tastiera: dopo aver scelto la riga il cursore passa al campo di testo
  useEffect(() => { if (selKey && withText) inputRef.current?.focus(); }, [selKey, withText]);

  const gap = (at: number) => {
    const on = sel?.kind === "insert" && sel.at === at;
    return (
      <button key={`g${at}`} type="button" className={`pz-gap${on ? " pz-sel" : ""}`} disabled={disabled}
        aria-pressed={on}
        aria-label={at === 1 ? "Inserisci una riga all'inizio" : `Inserisci una riga dopo la riga ${at - 1}`}
        onClick={() => chooseInsert(at)}>
        <span>{on ? `▶ nuova riga ${at} selezionata` : at === 1 ? "+ inserisci qui (all'inizio, diventa la riga 1)" : `+ inserisci qui (dopo la riga ${at - 1}, diventa la riga ${at})`}</span>
      </button>
    );
  };

  const preview: { text: string; hot: boolean }[] | null = (() => {
    if (!sel || !withText) return null;
    const rows = data.code.map((t) => ({ text: t, hot: false }));
    if (sel.kind === "edit") rows[sel.n - 1] = { text, hot: true };
    else rows.splice(sel.at - 1, 0, { text, hot: true });
    return rows;
  })();

  const steps = withText
    ? [
        "Clicca la riga da correggere (o 'inserisci qui' tra due righe se ne manca una).",
        "Scrivi come deve diventare la riga.",
        "Premi Invia.",
      ]
    : [
        "Clicca la riga sbagliata (o 'inserisci qui' tra due righe se ne manca una).",
        "Non serve scrivere altro: basta indicare la riga.",
        "Premi Invia.",
      ];

  return (
    <div className="pz-tool">
      <Steps items={steps} />
      <div className="pz-use">
        <LangLabel language={lang} />
        <div className="pz-code" role="group" aria-label="Codice: scegli la riga">
          {data.code.map((l, i) => {
            const n = i + 1;
            const on = sel?.kind === "edit" && sel.n === n;
            return (
              <div key={n}>
                {gap(n)}
                <button type="button" className={`pz-line${on ? " pz-sel" : ""}`} disabled={disabled} aria-pressed={on}
                  onClick={() => chooseEdit(n)}>
                  <span className="pz-no">{n}</span>
                  <span className="pz-src"><Highlighted text={l} language={lang} /></span>
                  {on && <span className="pz-badge">riga {n} selezionata</span>}
                </button>
              </div>
            );
          })}
          {gap(total + 1)}
        </div>
        <p className="pz-hint-text">
          {sel === null && "Passa il mouse tra due righe per vedere '+ inserisci qui'. "}
          Per inserire una riga DOPO la riga k, clicca lo spazio sotto la k: la nuova riga diventa la k+1.
        </p>
        {sel && (
          <div className="pz-banner pz-note" role="status">
            {sel.kind === "edit" ? `Correggi la riga ${sel.n}` : `Inserisci una nuova riga in posizione ${sel.at}`}
          </div>
        )}
        {withText && sel && (
          <label className="pz-field">
            {sel.kind === "edit" ? `Come deve diventare la riga ${sel.n}` : `Testo della nuova riga ${sel.at}`}
            <input ref={inputRef} type="text" value={text} disabled={disabled} autoComplete="off" spellCheck={false}
              placeholder={sel.kind === "insert" ? "scrivi qui la riga da aggiungere" : undefined}
              onChange={(e) => {
                const now = performance.now();
                const counted = now - lastTyped.current > 2000;
                lastTyped.current = now;
                setText(e.target.value); emit(sel, e.target.value, counted);
              }}
              onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
          </label>
        )}
        {preview && (
          <div>
            <p className="pz-preview-title">Il tuo codice diventa:</p>
            <div className="pz-code" role="group" aria-label="Anteprima del codice risultante">
              {preview.map((r, i) => (
                <div key={i} className={`pz-line${r.hot ? " pz-new" : ""}`}>
                  <span className="pz-no">{i + 1}</span>
                  <span className="pz-src"><Highlighted text={r.text} language={lang} /></span>
                  {r.hot && <span className="pz-badge">{sel?.kind === "insert" ? "nuova" : "modificata"}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function SequenceInput({ data, disabled, onAnswer, work }: TypeProps<SequenceData>) {
  const [items, setItems] = useState(() => work?.order?.flatMap((id) => data.items.find((i) => i.id === id) ?? []) ?? data.items);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => { onAnswer({ order: items.map((i) => i.id) }, false, { order: items.map((i) => i.id) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // la voce spostata tiene il focus sulla freccia; in cima o in fondo la freccia si spegne e il focus va alla voce,
  // non all'altra freccia: con Invio tenuto premuto la voce tornerebbe indietro
  const listRef = useRef<HTMLOListElement>(null);
  const moved = useRef<{ at: number; d: number } | null>(null);
  useEffect(() => {
    if (!moved.current) return;
    const li = listRef.current?.children[moved.current.at] as HTMLElement | undefined;
    const arrow = li?.querySelectorAll("button")[moved.current.d < 0 ? 0 : 1];
    (arrow?.disabled ? li : arrow)?.focus();
    moved.current = null;
  }, [items]);
  const apply = (next: typeof items) => { setItems(next); onAnswer({ order: next.map((x) => x.id) }, true, { order: next.map((x) => x.id) }); };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    apply(next);
    moved.current = { at: j, d };
  };
  const dropOn = (to: number) => {
    if (drag !== null && drag !== to) {
      const next = items.slice();
      const [it] = next.splice(drag, 1);
      next.splice(to, 0, it);
      apply(next);
    }
    setDrag(null); setOver(null);
  };
  return (
    <div className="pz-tool">
      <Steps items={[
        "Riordina i passi con le frecce ▲▼ (o trascinandoli) dal primo all'ultimo.",
        "Il numero a sinistra è la posizione: 1 = si fa per primo.",
        "Premi Invia.",
      ]} />
      <div className="pz-use">
        <ol ref={listRef} className="pz-seq" aria-label="Passi da ordinare">
          {items.map((it, i) => (
            <li key={it.id} tabIndex={-1} draggable={!disabled}
              className={`${drag === i ? "pz-drag" : ""} ${over === i && drag !== i ? "pz-over" : ""}`}
              onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", it.id); }}
              onDragOver={(e) => { if (drag !== null) { e.preventDefault(); setOver(i); } }}
              onDrop={(e) => { e.preventDefault(); dropOn(i); }}
              onDragEnd={() => { setDrag(null); setOver(null); }}>
              <span className="pz-pos" aria-label={`Posizione ${i + 1}`}>{i + 1}</span>
              <span className="pz-txt">{it.text}</span>
              <button type="button" className="gm-btn gm-small" disabled={disabled || i === 0}
                aria-label={`Sposta su: ${it.text}`} onClick={() => move(i, -1)}>▲</button>
              <button type="button" className="gm-btn gm-small" disabled={disabled || i === items.length - 1}
                aria-label={`Sposta giù: ${it.text}`} onClick={() => move(i, 1)}>▼</button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** Con punto o virgola la lettura può sorprendere (1.300 = 1300): il candidato vede il valore prima di inviare. */
export function ReadValue({ raw, unit }: { raw: string; unit?: string }) {
  const n = parseNumber(raw);
  return (
    <p className="pz-hint-text" aria-live="polite" style={{ minHeight: "1.4em" }}>
      {n !== null && /[.,]/.test(raw) && <>Valore che invii: <strong>{plainNumber(n)}{unit ? ` ${unit}` : ""}</strong></>}
      {n === null && raw.trim() !== "" && "Non è un numero: usa solo cifre, con la virgola per i decimali."}
    </p>
  );
}

export function NumericInput({ data, disabled, onAnswer, onPaste, work }: TypeProps<NumericData>) {
  const [raw, setRaw] = useState(work?.text ?? "");
  const change = (v: string) => {
    setRaw(v);
    const n = parseNumber(v);
    onAnswer(n === null ? null : { value: n }, true, { text: v });
  };
  return (
    <div className="pz-tool">
      <Steps items={[
        "Calcola il valore (leggi il codice, se c'è, riga per riga).",
        "Scrivilo qui sotto: solo il numero" + (data.unit ? `, senza "${data.unit}"` : "") + ".",
        "Premi Invia (o Invio sulla tastiera).",
      ]} />
      <div className="pz-use">
        {data.code && <CodeBlock code={data.code} language={languageOf(data)} />}
        <label className="pz-inline">
          Risposta
          <input type="text" inputMode="decimal" value={raw} disabled={disabled} autoComplete="off"
            placeholder="es. 42" style={{ width: 160, flex: "none" }}
            onChange={(e) => change(e.target.value)}
            onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
          {data.unit && <span>{data.unit}</span>}
        </label>
        <ReadValue raw={raw} unit={data.unit} />
      </div>
    </div>
  );
}

/** ledger: le righe diventano quelle di una pagina di registro. */
export function MatchInput({ data, disabled, onAnswer, work, ledger = false }: TypeProps<MatchData> & { ledger?: boolean }) {
  const [map, setMap] = useState<Record<string, string>>(work?.pairs ?? {});
  const change = (l: string, r: string) => {
    const next = { ...map };
    if (r) next[l] = r; else delete next[l];
    setMap(next);
    const complete = data.left.every((x) => next[x.id]);
    onAnswer(complete ? { pairs: data.left.map((x) => [x.id, next[x.id]] as [string, string]) } : null, true, { pairs: next });
  };
  const used = new Set(Object.values(map));
  const textOf = (id: string | undefined) => data.right.find((r) => r.id === id)?.text;
  const done = Object.keys(map).length;
  return (
    <div className="pz-tool">
      <Steps items={[
        "Per ogni elemento a sinistra scegli quello corrispondente a destra (menu a tendina).",
        "Ogni elemento di destra si usa una sola volta: quelli già usati non si possono più scegliere.",
        "Quando tutti sono abbinati, premi Invia.",
      ]} />
      <div className="pz-use">
        <div className={`pz-match${ledger ? " pz-ledger" : ""}`}>
          {ledger && <div className="pz-ledger-head" aria-hidden="true"><span>N.</span><span>Voce</span><span>Registrazione</span></div>}
          {data.left.map((l) => (
            <div key={l.id} className="pz-match-row">
              <span className="pz-left">{l.text}</span>
              {/* il testo scelto va a capo intero, il menu vero sta sopra trasparente: un select chiuso taglierebbe le frasi lunghe */}
              <div className="pz-match-pair">
                <span className="pz-chosen" aria-hidden="true">{textOf(map[l.id]) ?? "- scegli -"}</span>
                <select aria-label={`Abbinamento per: ${l.text}`} value={map[l.id] ?? ""} disabled={disabled}
                  onChange={(e) => change(l.id, e.target.value)}>
                  <option value="">- scegli -</option>
                  {data.right.map((r) => (
                    <option key={r.id} value={r.id} disabled={used.has(r.id) && map[l.id] !== r.id}>{r.text}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
        <p className="pz-hint-text" aria-live="polite">Abbinati: {done} di {data.left.length}.</p>
      </div>
    </div>
  );
}
