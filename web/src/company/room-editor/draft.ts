// Operazioni sulla bozza, senza React. Il giudizio finale sui contenuti è del server: qui solo la forma.
import type { Activity, ActivityKind, DraftProblem, RoomDraft, RoomEnvironment, RoomItem } from "./types";

interface KindInfo {
  name: string;
  help: string;
  /** nome di una riga del modulo; per le coppie anche della seconda colonna */
  row?: string;
  row2?: string;
  /** righe minime e massime, caratteri massimi per riga */
  min: number;
  max: number;
  chars: number;
}

export const KINDS: Record<ActivityKind, KindInfo> = {
  wiring: { name: "Collega i fili", row: "Filo", row2: "Morsetto giusto", min: 3, max: 5, chars: 40, help: "Scrivi ogni filo accanto al suo morsetto: nel gioco i morsetti arrivano mescolati. Metti il colore nel nome del filo, per esempio \"Blu, neutro\", e il filo si vede di quel colore." },
  ledger: { name: "Registro", row: "Voce", row2: "Registrazione giusta", min: 3, max: 5, chars: 65, help: "Scrivi ogni voce accanto alla sua registrazione. Nel gioco la seconda colonna arriva mescolata." },
  panel: { name: "Quadro elettrico", row: "Interruttore", min: 3, max: 6, chars: 40, help: "Scrivi gli interruttori del quadro e indica quello giusto." },
  documents: { name: "Documenti", row: "Foglio", min: 3, max: 4, chars: 85, help: "Scrivi i fogli da confrontare e indica quello giusto." },
  choice: { name: "Domanda a scelta", row: "Risposta", min: 3, max: 6, chars: 85, help: "Scrivi le risposte possibili e indica quella giusta." },
  multimeter: { name: "Multimetro", min: 0, max: 0, chars: 0, help: "Il candidato legge i dati nel testo e scrive il valore che lo strumento deve segnare." },
  calculator: { name: "Calcolatrice", min: 0, max: 0, chars: 0, help: "Il candidato fa il conto con la calcolatrice e invia il risultato." },
  procedure: { name: "Procedura", row: "Passaggio", min: 3, max: 6, chars: 80, help: "Scrivi i passaggi nell'ordine giusto. Nel gioco arrivano mescolati." },
};
export const TEXT = { room: [3, 40], title: [3, 40], prompt: [10, 330], hint: [1, 120], unit: [0, 12] } as const;
/** La tolleranza è sempre un numero: -1 finché il campo è vuoto, così la bozza si salva e non si pubblica. */
export const NO_TOLERANCE = -1;
export const METER_UNITS = ["V", "mV", "A", "mA", "Ω", "kΩ"];
export const MAX_HINTS = 2;
export const MAX_ACTIVITIES = 6;

/* ---------- Ambiente e arredi ---------- */

const propAt = (env: RoomEnvironment | undefined, point: string, prop: string) =>
  env?.points.find((p) => p.id === point)?.props.find((p) => p.type === prop);

export const kindsOf = (env: RoomEnvironment | undefined, item: RoomItem): ActivityKind[] => propAt(env, item.point, item.prop)?.kinds ?? [];
export const propName = (env: RoomEnvironment | undefined, item: RoomItem): string => propAt(env, item.point, item.prop)?.name ?? item.prop;
export const countActivities = (d: RoomDraft): number => d.items.filter((i) => i.activity).length;

function fitItem(env: RoomEnvironment, item: RoomItem): RoomItem {
  if (!item.activity || kindsOf(env, item).includes(item.activity.kind)) return item;
  return { point: item.point, prop: item.prop };
}

/** Restano gli arredi che esistono nello stesso punto del nuovo ambiente, con la loro attività se è ancora adatta. */
export function setEnvironment(d: RoomDraft, env: RoomEnvironment): RoomDraft {
  return { ...d, environment: env.id, items: d.items.filter((i) => propAt(env, i.point, i.prop)).map((i) => fitItem(env, i)) };
}

/** prop vuoto = punto libero. L'attività passa al nuovo arredo solo se è adatta. */
export function setProp(d: RoomDraft, env: RoomEnvironment, point: string, prop: string): RoomDraft {
  if (!prop) return { ...d, items: d.items.filter((i) => i.point !== point) };
  if (!d.items.some((i) => i.point === point)) return { ...d, items: [...d.items, { point, prop }] };
  return { ...d, items: d.items.map((i) => (i.point === point ? fitItem(env, { ...i, prop }) : i)) };
}

export function setActivity(d: RoomDraft, point: string, activity: Activity | undefined): RoomDraft {
  return { ...d, items: d.items.map((i) => (i.point !== point ? i : activity ? { ...i, activity } : { point: i.point, prop: i.prop })) };
}

/* ---------- Attività ---------- */

const EMPTY = { title: "", prompt: "", skill: "", level: 1, hints: [] as string[] };

/** Attività vuota del tipo scelto; da un'altra attività tiene i campi comuni e, se la forma è la stessa, anche la risposta. */
export function toKind(kind: ActivityKind, from?: Activity): Activity {
  const { title, prompt, skill, level, hints } = from ?? EMPTY;
  const base = { title, prompt, skill, level, hints };
  switch (kind) {
    case "wiring": case "ledger":
      return { ...base, kind, pairs: from && "pairs" in from ? from.pairs : [0, 1, 2].map(() => ({ left: "", right: "" })) };
    case "panel": case "documents": case "choice":
      return { ...base, kind, ...(from && "options" in from ? { options: from.options, correct: from.correct } : { options: ["", "", ""], correct: -1 }) };
    case "multimeter": case "calculator": {
      const unit = kind === "multimeter" ? "V" : "";
      if (!from || !("value" in from)) return { ...base, kind, value: null, tolerance: 0, unit };
      return { ...base, kind, value: from.value, tolerance: from.tolerance, unit: kind === "calculator" || METER_UNITS.includes(from.unit) ? from.unit : unit };
    }
    case "procedure":
      return { ...base, kind, steps: from && "steps" in from ? from.steps : ["", "", ""] };
  }
}

/** La risposta già scritta (coppie, voci, valore, passaggi) si perde passando a questo tipo? */
export function losesAnswer(from: Activity, kind: ActivityKind): boolean {
  const kept = toKind(kind, from);
  if ("pairs" in from) return !("pairs" in kept) && from.pairs.some((p) => p.left.trim() || p.right.trim());
  if ("options" in from) return !("options" in kept) && from.options.some((o) => o.trim());
  if ("steps" in from) return !("steps" in kept) && from.steps.some((s) => s.trim());
  return !("value" in kept) && from.value !== null;
}

const without = <T,>(rows: T[], at: number): T[] => rows.filter((_, i) => i !== at);
function swapped<T>(rows: T[], a: number, b: number): T[] {
  const next = [...rows];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function addRow(a: Activity): Activity {
  if ("pairs" in a) return { ...a, pairs: [...a.pairs, { left: "", right: "" }] };
  if ("options" in a) return { ...a, options: [...a.options, ""] };
  if ("steps" in a) return { ...a, steps: [...a.steps, ""] };
  return a;
}

/** Se si toglie proprio la voce giusta, va indicata di nuovo. */
export function removeRow(a: Activity, at: number): Activity {
  if ("pairs" in a) return { ...a, pairs: without(a.pairs, at) };
  if ("options" in a) return { ...a, options: without(a.options, at), correct: a.correct === at ? -1 : a.correct > at ? a.correct - 1 : a.correct };
  if ("steps" in a) return { ...a, steps: without(a.steps, at) };
  return a;
}

/** Scambia due righe; la voce giusta resta la stessa anche se cambia posto. */
export function swapRows(a: Activity, from: number, to: number): Activity {
  if ("pairs" in a) return { ...a, pairs: swapped(a.pairs, from, to) };
  if ("options" in a) return { ...a, options: swapped(a.options, from, to), correct: a.correct === from ? to : a.correct === to ? from : a.correct };
  if ("steps" in a) return { ...a, steps: swapped(a.steps, from, to) };
  return a;
}

/* ---------- Controlli di forma ---------- */

export function activityProblems(a: Activity, path: string): DraftProblem[] {
  const out: DraftProblem[] = [];
  const add = (field: string, message: string) => out.push({ path: `${path}.${field}`, message, level: "error" });
  const text = (field: string, value: string, [min, max]: readonly [number, number]) => {
    const n = value.trim().length;
    if (n === 0 && min > 0) add(field, "Campo vuoto.");
    else if (n < min) add(field, `Servono almeno ${min} caratteri.`);
    else if (n > max) add(field, `Al massimo ${max} caratteri, ora sono ${n}.`);
  };
  const k = KINDS[a.kind];
  const count = (field: string, n: number) => {
    if (n < k.min || n > k.max) add(field, `Servono da ${k.min} a ${k.max} righe, ora sono ${n}.`);
  };
  text("title", a.title, TEXT.title);
  text("prompt", a.prompt, TEXT.prompt);
  if ("pairs" in a) {
    count("pairs", a.pairs.length);
    a.pairs.forEach((p, i) => {
      text(`pairs.${i}.left`, p.left, [1, k.chars]);
      text(`pairs.${i}.right`, p.right, [1, k.chars]);
    });
  } else if ("options" in a) {
    count("options", a.options.length);
    a.options.forEach((o, i) => text(`options.${i}`, o, [1, k.chars]));
    if (!(a.correct in a.options)) add("correct", "Indica qual è la voce giusta.");
  } else if ("steps" in a) {
    count("steps", a.steps.length);
    a.steps.forEach((s, i) => text(`steps.${i}`, s, [1, k.chars]));
  } else {
    if (a.value === null) add("value", "Scrivi il valore giusto, in cifre.");
    if (a.tolerance < 0) add("tolerance", "Scrivi la tolleranza, da 0 in su.");
    text("unit", a.unit, TEXT.unit);
  }
  if (!a.skill) add("skill", "Scegli una competenza.");
  a.hints.forEach((h, i) => text(`hints.${i}`, h, TEXT.hint));
  return out;
}

export function draftProblems(d: RoomDraft): DraftProblem[] {
  const out: DraftProblem[] = [];
  const add = (path: string, message: string) => out.push({ path, message, level: "error" });
  const n = d.title.trim().length;
  if (n < TEXT.room[0] || n > TEXT.room[1]) add("title", `Servono da ${TEXT.room[0]} a ${TEXT.room[1]} caratteri.`);
  if (!d.environment) add("environment", "Scegli un ambiente.");
  const count = countActivities(d);
  if (count === 0) add("items", "Aggiungi almeno un'attività.");
  if (count > MAX_ACTIVITIES) add("items", `Al massimo ${MAX_ACTIVITIES} attività, ora sono ${count}.`);
  d.items.forEach((i, at) => { if (i.activity) out.push(...activityProblems(i.activity, `items.${at}.activity`)); });
  return out;
}

/** Problemi del server più quelli di forma senza un errore del server già sullo stesso campo; prima gli errori. */
export function mergeProblems(server: DraftProblem[], local: DraftProblem[]): DraftProblem[] {
  const seen = new Set(server.filter((p) => p.level === "error").map((p) => p.path));
  const all = [...server, ...local.filter((p) => !seen.has(p.path))];
  return [...all.filter((p) => p.level === "error"), ...all.filter((p) => p.level !== "error")];
}

/** Passo (0-3) e punto della pianta in cui si corregge un problema. */
export function placeOf(path: string, d: RoomDraft): { step: number; point?: string } {
  const [root, index, part] = path.split(".");
  if (root !== "items") return { step: 0 };
  if (index === undefined) return { step: 2 }; // quante attività ci sono
  const item = d.items[Number(index)];
  if (part === "activity") return { step: 2, point: item?.point };
  return { step: 1, point: item?.point };
}

const LABELS: Record<string, string> = {
  title: "Titolo", prompt: "Testo per il candidato", skill: "Competenza", level: "Livello", kind: "Tipo di attività", correct: "Voce giusta",
  value: "Valore giusto", tolerance: "Tolleranza", unit: "Unità", pairs: "Righe", options: "Righe", steps: "Righe", hints: "Aiuti",
};
/** Nome del campo di un problema, es. "Morsetto giusto 2"; vuoto se il messaggio basta da solo. */
export function fieldLabel(path: string, d: RoomDraft): string {
  if (path === "title") return "Nome della stanza";
  if (path === "timeLimitMin") return "Tempo massimo";
  const [, index, part, field, row, side] = path.split(".");
  if (part !== "activity" || !field) return "";
  const kind = d.items[Number(index)]?.activity?.kind;
  if (row === undefined || !kind) return LABELS[field] ?? "";
  const name = field === "hints" ? "Aiuto" : side === "right" ? KINDS[kind].row2 : KINDS[kind].row;
  return `${name} ${Number(row) + 1}`;
}
