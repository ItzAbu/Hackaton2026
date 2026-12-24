// Dalla risposta del modello a bozze che il server accetta. Il testo non è fidato: si tengono solo i campi noti, come testo semplice.
import { parseNumber } from "../../game/puzzles/number";
import { SKILL_LABEL } from "../format";
import { KINDS, MAX_ACTIVITIES, MAX_HINTS, METER_UNITS, TEXT, toKind } from "../room-editor/draft";
import type { Activity, ActivityKind, RoomDraft, RoomEnvironment, RoomItem } from "../room-editor/types";

/** Perché la risposta è giusta, secondo il modello. Lo vede solo l'azienda: non entra nella bozza. */
export interface Check {
  text: string;
  /** in un calcolo: il risultato scritto qui non è quello segnato come giusto */
  differs: boolean;
}

export const DIFFERS = "il risultato nella spiegazione dell'IA non è quello segnato come giusto. Rifai il conto.";

export const HALF_ROOM = "La risposta si è fermata prima della fine di questa stanza.";

/** Una stanza chiesta al modello. draft null: non se n'è salvato niente. */
export interface AiRoom {
  draft: RoomDraft | null;
  /** per punto dell'arredo */
  checks?: Record<string, Check>;
  /** Cose corrette dal codice, da rileggere */
  fixed: string[];
  /** Cose scartate: sono anche i problemi da rimandare al modello */
  lost: string[];
}

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/* ---------- JSON ---------- */

const MAX_TEXT = 200_000;
const MAX_DEPTH = 20; // una stanza ne usa 7
const MAX_FIELD = 5_000; // ben oltre ogni campo ammesso
const MAX_CHECK = 300;

/** Primo valore JSON da `from`, anche con virgole in più, a capo nelle stringhe o fermo a metà: in quel caso si chiude dopo l'ultima parte intera. */
function readJson(text: string, from: number): { value: unknown; half: boolean } | undefined {
  let out = "", inString = false, safe = { end: 0, tail: "" };
  const open: string[] = [];
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") {
        const next = text[++i] ?? "";
        out += '"\\/bfnrtu'.includes(next) ? c + next : next;
      } else {
        if (c === '"') inString = false;
        out += c < " " ? " " : c;
      }
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{" || c === "[") {
      if (open.push(c === "{" ? "}" : "]") > MAX_DEPTH) return undefined;
    }
    else if (c === "}" || c === "]") {
      if (open.pop() !== c) return undefined;
      out = out.trimEnd();
      if (out.endsWith(",")) out = out.slice(0, -1);
      safe = { end: out.length + 1, tail: [...open].reverse().join("") };
    }
    out += c;
    if (!open.length) break;
  }
  try {
    return { value: JSON.parse(out.slice(0, safe.end) + safe.tail), half: open.length > 0 };
  } catch {
    return undefined;
  }
}

/** Il primo JSON della risposta che ha la forma cercata, saltando il testo intorno. */
function findJson<T>(text: string, pick: (value: unknown, half: boolean) => T | undefined): T | undefined {
  const clean = text.slice(0, MAX_TEXT).replace(/<think>[\s\S]*?<\/think>/g, "");
  for (const { index } of [...clean.matchAll(/[{[]/g)].slice(0, 20)) {
    const read = readJson(clean, index);
    const found = read && pick(read.value, read.half);
    if (found !== undefined) return found;
  }
  return undefined;
}

/* ---------- Testi ---------- */

const TAGS = /<\/?(?:a|b|i|u|p|em|strong|br|div|span|ul|ol|li|code|pre|h[1-6]|img|script|style|table|tr|td|th|sub|sup|small|iframe|svg|input|button|form)\b[^<>]*>/gi;

/** Testo semplice come lo vuole il server: senza tag, a capo, caratteri invisibili né < e >. */
function clean(v: unknown): string {
  if (typeof v !== "string" && typeof v !== "number") return "";
  return String(v).slice(0, MAX_FIELD).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<(?:br|\/p|\/li|\/div)\b[^<>]*>/gi, " ").replace(TAGS, "")
    .replaceAll("<=", "≤").replaceAll(">=", "≥").replaceAll("->", "→").replaceAll("=>", "⇒").replaceAll("<", "‹").replaceAll(">", "›")
    .replace(/[\p{Cc}\u2028\u2029]/gu, " ").replace(/\p{Cf}/gu, "").normalize("NFC").replace(/\s+/g, " ").trim();
}
const cut = (s: string, max: number): string => (s.length <= max ? s : s.slice(0, max + 1).replace(/\s*\S*$/, "") || s.slice(0, max));
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
const unique = (rows: string[]): string[] => rows.filter((r, i) => rows.findIndex((x) => same(x, r)) === i);

/* ---------- Risposta giusta ---------- */

/** Scartare l'attività: il motivo si mostra e si rimanda al modello. */
class Lost extends Error {}

function rowsOf(kind: ActivityKind, rows: string[]): void {
  const { min, chars } = KINDS[kind];
  if (rows.length < min) throw new Lost(`servono almeno ${min} voci diverse`);
  if (rows.some((r) => r.length > chars)) throw new Lost(`una voce supera ${chars} caratteri`);
}

/** Posizione della voce giusta: il suo testo oppure l'indice. Se le due letture non concordano non si tira a indovinare. */
function correctOf(options: string[], raw: unknown): string {
  const text = options.find((o) => same(o, clean(raw)));
  const index = typeof raw === "number" || /^\d+$/.test(String(raw)) ? options[Number(raw)] : undefined;
  if (typeof raw === "number" && text && index && text !== index) throw new Lost("non si capisce quale sia la risposta giusta");
  const correct = typeof raw === "number" ? index ?? text : text ?? index;
  if (!correct) throw new Lost("la risposta giusta non è tra le voci");
  return correct;
}

function numberOf(raw: unknown): number {
  const written = typeof raw === "number" ? String(raw) : /^\s*([-+−]?\d[\d.,]*)\s*[^\d]*$/.exec(String(raw ?? ""))?.[1] ?? "";
  const n = typeof raw === "number" ? raw : parseNumber(written);
  const value = n === null ? NaN : Number(n.toPrecision(12)); // toglie gli scarti binari, 0.30000000000000004
  if (!/^-?\d+(\.\d+)?$/.test(String(value)) || String(value).replace(/\D/g, "").length > 12) throw new Lost("il risultato non è un numero");
  return value;
}

const UNITS: Record<string, string> = { volt: "V", millivolt: "mV", ampere: "A", milliampere: "mA", ohm: "Ω", "ω": "Ω", kohm: "kΩ", "kω": "kΩ" };

function withAnswer(base: Activity, raw: Raw, fixed: (what: string) => void): Activity {
  const { max } = KINDS[base.kind];
  const trim = <T,>(rows: T[]): T[] => {
    if (rows.length > max) fixed(`le voci erano ${rows.length}: tenute le prime ${max}`);
    return rows.slice(0, max);
  };
  if ("pairs" in base) {
    const all = list(raw.pairs).map((p) => (Array.isArray(p) ? { left: clean(p[0]), right: clean(p[1]) } : isRaw(p) ? { left: clean(p.left), right: clean(p.right) } : { left: "", right: "" }));
    const pairs = trim(all.filter((p, i) => p.left && p.right && !all.slice(0, i).some((x) => same(x.left, p.left) || same(x.right, p.right))));
    rowsOf(base.kind, pairs.map((p) => p.left));
    rowsOf(base.kind, pairs.map((p) => p.right));
    return { ...base, pairs };
  }
  if ("options" in base) {
    const all = list(raw.options).map(clean);
    const right = correctOf(all, raw.correct);
    let options = unique(all.filter(Boolean));
    if (options.length > max) {
      fixed(`le voci erano ${options.length}: tenute ${max}, con quella giusta`);
      const at = options.findIndex((o) => same(o, right));
      options = options.filter((_, i) => i === at || i < (at < max ? max : max - 1));
    }
    rowsOf(base.kind, options);
    return { ...base, options, correct: options.findIndex((o) => same(o, right)) };
  }
  if ("steps" in base) {
    const all = list(raw.steps).map(clean).filter(Boolean);
    if (unique(all).length < all.length) throw new Lost("ci sono due passaggi uguali");
    const steps = trim(all);
    rowsOf(base.kind, steps);
    return { ...base, steps };
  }
  if ("value" in base) {
    const value = numberOf(raw.value);
    const wide = Math.abs(Number(raw.tolerance) || 0);
    let unit = clean(raw.unit);
    if (base.kind === "multimeter") {
      unit = UNITS[unit.toLowerCase()] ?? unit;
      if (!METER_UNITS.includes(unit)) throw new Lost("il multimetro misura solo V, A e Ω");
    } else if (unit.length > TEXT.unit[1]) {
      fixed("l'unità era troppo lunga: tolta");
      unit = "";
    }
    return { ...base, value, tolerance: value !== 0 && wide >= Math.abs(value) ? 0 : wide, unit };
  }
  throw new Lost("tipo di attività non ammesso");
}

/* ---------- Attività ---------- */

/** Chi non trova un arredo adatto passa al tipo con la stessa forma di risposta. */
const FALLBACK: Partial<Record<ActivityKind, ActivityKind>> = { wiring: "ledger", panel: "choice", documents: "choice", multimeter: "calculator" };

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
function skillOf(raw: unknown): string | undefined {
  const s = plain(clean(raw));
  return Object.entries(SKILL_LABEL).find(([id, label]) => id === s || plain(label) === s)?.[0];
}

const hintsOf = (raw: unknown): string[] =>
  unique(list(raw).map(clean).filter((h) => h && h.length <= TEXT.hint[1])).slice(0, MAX_HINTS);

function toActivity(raw: Raw, kind: ActivityKind, level: number, fixed: (what: string) => void): Activity {
  const prompt = clean(raw.prompt);
  if (prompt.length < TEXT.prompt[0]) throw new Lost("manca il testo per il candidato");
  if (prompt.length > TEXT.prompt[1]) throw new Lost(`il testo per il candidato supera ${TEXT.prompt[1]} caratteri`);
  let title = clean(raw.title);
  if (title.length > TEXT.title[1]) {
    title = cut(title, TEXT.title[1]);
    fixed("titolo accorciato");
  }
  let skill = skillOf(raw.skill);
  if (!skill) {
    skill = "comprensione";
    fixed(`la competenza non era in elenco: messa "${SKILL_LABEL[skill]}"`);
  }
  const hints = hintsOf(raw.hints);
  if (hints.length < Math.min(list(raw.hints).length, MAX_HINTS)) fixed("tolto un aiuto vuoto, ripetuto o troppo lungo");
  const asked = Math.round(Number(raw.level));
  return withAnswer({
    ...toKind(kind), title: title.length < TEXT.title[0] ? KINDS[kind].name : title, prompt, skill, hints,
    level: asked ? Math.min(5, Math.max(1, asked)) : level,
  }, raw, fixed);
}

const kindOf = (raw: Raw): ActivityKind => {
  const kind = clean(raw.kind).toLowerCase() as ActivityKind;
  if (!Object.hasOwn(KINDS, kind) || kind === "network") throw new Lost("tipo di attività non ammesso");
  return kind;
};

const reason = (e: unknown): string => {
  if (e instanceof Lost) return e.message;
  throw e;
};

const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= Math.max(tolerance, 1e-9);

function checkOf(raw: Raw, a: Activity): Check | undefined {
  const text = clean(raw.check);
  if (!text) return undefined;
  const { value, tolerance } = "value" in a ? a : { value: null, tolerance: 0 };
  // Il risultato sta dopo l'ultimo "="; senza "=" basta che il numero ci sia
  const numbers = [...text.slice(text.lastIndexOf("=") + 1).matchAll(/[-+−]?\d(?:[\d.,]*\d)?/g)].map((m) => parseNumber(m[0]) ?? NaN);
  const results = text.includes("=") ? numbers.slice(0, 1) : numbers;
  return { text: cut(text, MAX_CHECK), differs: value !== null && !results.some((n) => near(n, value, tolerance)) };
}

/** Attività riscritta dal modello, dello stesso tipo. Stringa: perché non si può usare. */
export function parseActivity(text: string, from: Activity): { activity: Activity; check?: Check } | string {
  const raw = findJson(text, (v) => (isRaw(v) && isRaw(v.activity) ? v.activity : isRaw(v) && "prompt" in v ? v : undefined));
  if (!raw) return "la risposta non è nel formato richiesto";
  try {
    const activity = toActivity(raw, from.kind, from.level, () => {});
    return { activity, check: checkOf(raw, activity) };
  } catch (e) {
    return reason(e);
  }
}

export const parseHints = (text: string): string[] =>
  findJson(text, (v) => { const found = hintsOf(isRaw(v) ? v.hints : v); return found.length ? found : undefined; }) ?? [];

/* ---------- Stanze ---------- */

interface Place { point: string; prop: string; kind: ActivityKind }

/** Un posto per ogni attività. Prima i tipi con meno punti adatti, e per ognuno il punto che serve meno agli altri: così ci stanno tutte. */
function placesFor(env: RoomEnvironment, kinds: ActivityKind[]): (Place | undefined)[] {
  const offers = env.points.map(({ id, props }) => ({ id, props, variety: new Set(props.flatMap((x) => x.kinds)).size }));
  const pointsFor = (kind: ActivityKind) => offers.filter((p) => p.props.some((x) => x.kinds.includes(kind)));
  const points = new Set<string>(), props = new Set<string>();
  const free = (kind: ActivityKind | undefined): Place | undefined => {
    if (!kind) return undefined;
    const point = pointsFor(kind).filter((p) => !points.has(p.id)).sort((a, b) => a.variety - b.variety)[0];
    // Tra gli arredi del punto: uno non ancora usato, poi quello più adatto al tipo (è tra i primi del suo elenco)
    const prop = point?.props.filter((x) => x.kinds.includes(kind))
      .sort((a, b) => Number(props.has(a.type)) - Number(props.has(b.type)) || a.kinds.indexOf(kind) - b.kinds.indexOf(kind))[0];
    return prop && { point: point.id, prop: prop.type, kind };
  };
  const places: (Place | undefined)[] = [];
  for (const i of kinds.map((_, at) => at).sort((a, b) => pointsFor(kinds[a]).length - pointsFor(kinds[b]).length)) {
    const place = (places[i] = free(kinds[i]) ?? free(FALLBACK[kinds[i]]));
    if (place) { points.add(place.point); props.add(place.prop); }
  }
  return places;
}

function environmentFor(raw: Raw, activities: Raw[], environments: RoomEnvironment[]): RoomEnvironment {
  const asked = clean(raw.environment);
  // quante attività hanno un posto adatto: serve solo se l'ambiente chiesto non esiste
  const fits = (e: RoomEnvironment) => activities.filter((a) => e.points.some((p) => p.props.some((x) => (x.kinds as unknown[]).includes(a.kind)))).length;
  return environments.find((e) => same(e.id, asked) || same(e.name, asked)) ?? [...environments].sort((a, b) => fits(b) - fits(a))[0];
}

export interface ParseContext { environments: RoomEnvironment[]; minutes: number; level: number }

function toRoom(raw: Raw, n: number, { environments, minutes, level }: ParseContext): AiRoom {
  const fixed: string[] = [], lost: string[] = [];
  const all = list(raw.activities ?? raw.items).filter(isRaw).map((a) => (isRaw(a.activity) ? { ...a, ...a.activity } : a));
  const env = environmentFor(raw, all, environments);
  if (!same(clean(raw.environment), env.id)) fixed.push(`Ambiente cambiato in "${env.name}".`);
  const title = cut(clean(raw.title), TEXT.room[1]);
  if (title !== clean(raw.title)) fixed.push("Nome della stanza accorciato.");
  if (all.length > MAX_ACTIVITIES) fixed.push(`Le attività erano ${all.length}: tenute le prime ${MAX_ACTIVITIES}.`);

  const good = all.slice(0, MAX_ACTIVITIES).flatMap((a, i) => {
    const name = `Attività ${i + 1}${clean(a.title) ? `, "${cut(clean(a.title), TEXT.title[1])}"` : ""}`;
    const notes: string[] = [];
    try {
      const activity = toActivity(a, kindOf(a), level, (what) => notes.push(what));
      return [{ name, notes, activity, check: checkOf(a, activity) }];
    } catch (e) {
      lost.push(`${name}: ${reason(e)}.`);
      return [];
    }
  });
  const places = placesFor(env, good.map((g) => g.activity.kind));
  const items: RoomItem[] = [], checks: Record<string, Check> = {};
  good.forEach(({ name, notes, activity, check }, i) => {
    const place = places[i];
    if (!place) return lost.push(`${name}: nell'ambiente "${env.name}" non c'è un arredo libero per "${KINDS[activity.kind].name}".`);
    if (place.kind !== activity.kind) notes.push(`tipo cambiato in "${KINDS[place.kind].name}"`);
    items.push({ point: place.point, prop: place.prop, activity: place.kind === activity.kind ? activity : toKind(place.kind, activity) });
    if (check) checks[place.point] = check;
    if (notes.length) fixed.push(`${name}: ${notes.join("; ")}.`);
  });
  if (!items.length) return { draft: null, fixed: [], lost: lost.length ? lost : ["Nessuna attività."] };
  return { draft: { title: title.length < TEXT.room[0] ? `Stanza ${n}` : title, environment: env.id, timeLimitMin: minutes, items }, checks, fixed, lost };
}

/** La stanza numero n scritta in questa risposta. Senza schema può arrivare anche dentro un elenco. */
export function parseRoom(text: string, n: number, context: ParseContext): AiRoom {
  const found = findJson(text, (v, half) => {
    const rooms = Array.isArray(v) ? v : isRaw(v) && Array.isArray(v.rooms) ? v.rooms : [v];
    const raw = rooms.filter(isRaw).find((r) => Array.isArray(r.activities) || Array.isArray(r.items));
    return raw && { raw, half };
  });
  if (!found) return { draft: null, fixed: [], lost: ["La risposta non è nel formato richiesto."] };
  const room = toRoom(found.raw, n, context);
  return found.half ? { ...room, lost: [...room.lost, HALF_ROOM] } : room;
}
