// Dalla risposta del modello a bozze che il server accetta. Il testo non è fidato: si tengono solo i campi noti, come testo semplice.
import { parseNumber } from "../../game/puzzles/number";
import { SKILL_LABEL } from "../format";
import { KINDS, MAX_ACTIVITIES, MAX_HINTS, METER_UNITS, TEXT, setActivity, toKind } from "../room-editor/draft";
import type { Activity, ActivityKind, RoomDraft, RoomEnvironment, RoomItem } from "../room-editor/types";

/** Una stanza chiesta al modello. draft null: non se n'è salvato niente. */
export interface AiRoom {
  draft: RoomDraft | null;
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

/** Attività riscritta dal modello, dello stesso tipo. Stringa: perché non si può usare. */
export function parseActivity(text: string, from: Activity): Activity | string {
  const raw = findJson(text, (v) => (isRaw(v) && isRaw(v.activity) ? v.activity : isRaw(v) && "prompt" in v ? v : undefined));
  if (!raw) return "la risposta non è nel formato richiesto";
  try {
    return toActivity(raw, from.kind, from.level, () => {});
  } catch (e) {
    return reason(e);
  }
}

export const parseHints = (text: string): string[] =>
  findJson(text, (v) => { const found = hintsOf(isRaw(v) ? v.hints : v); return found.length ? found : undefined; }) ?? [];

/* ---------- Stanze ---------- */

/** Posto libero per questo tipo di attività, il più vicino a quello chiesto: stesso arredo, poi stesso punto, poi il primo che va bene. */
function placeFor(env: RoomEnvironment, used: RoomItem[], kind: ActivityKind, point: string, prop: string): RoomItem | undefined {
  const free = env.points.filter((p) => !used.some((u) => u.point === p.id))
    .flatMap((p) => p.props.filter((x) => x.kinds.includes(kind)).map((x) => ({ point: p.id, prop: x.type })));
  return free.find((f) => f.point === point && f.prop === prop) ?? free.find((f) => f.prop === prop) ?? free.find((f) => f.point === point) ?? free[0];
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
  let draft: RoomDraft = { title: title.length < TEXT.room[0] ? `Stanza ${n}` : title, environment: env.id, timeLimitMin: minutes, items: [] };
  if (all.length > MAX_ACTIVITIES) fixed.push(`Le attività erano ${all.length}: tenute le prime ${MAX_ACTIVITIES}.`);
  all.slice(0, MAX_ACTIVITIES).forEach((a, i) => {
    const name = `Attività ${i + 1}${clean(a.title) ? `, "${cut(clean(a.title), TEXT.title[1])}"` : ""}`;
    const notes: string[] = [];
    try {
      let kind = kindOf(a);
      const [point, prop] = [clean(a.point), clean(a.prop)];
      let place = placeFor(env, draft.items, kind, point, prop);
      if (!place && FALLBACK[kind]) {
        kind = FALLBACK[kind]!;
        place = placeFor(env, draft.items, kind, point, prop);
        notes.push(`tipo cambiato in "${KINDS[kind].name}"`);
      }
      if (!place) throw new Lost(`nell'ambiente "${env.name}" non c'è un arredo libero per "${KINDS[kind].name}"`);
      const activity = toActivity(a, kind, level, (what) => notes.push(what));
      if (place.point !== point || place.prop !== prop) {
        notes.push(`arredo messo: ${env.points.find((p) => p.id === place.point)!.props.find((x) => x.type === place.prop)!.name.toLowerCase()}`);
      }
      draft = setActivity({ ...draft, items: [...draft.items, place] }, place.point, activity);
      if (notes.length) fixed.push(`${name}: ${notes.join("; ")}.`);
    } catch (e) {
      lost.push(`${name}: ${reason(e)}.`);
    }
  });
  if (draft.items.length) return { draft, fixed, lost };
  return { draft: null, fixed: [], lost: lost.length ? lost : ["Nessuna attività."] };
}

/** Le stanze `wanted` (numeri da 1), nello stesso ordine. Quelle che mancano hanno draft null e il motivo in `lost`. */
export function parseRooms(text: string, wanted: number[], context: ParseContext): AiRoom[] {
  let last: Raw | undefined;
  const raws = findJson(text, (v, half) => {
    const rooms = Array.isArray(v) ? v : isRaw(v) && Array.isArray(v.rooms) ? v.rooms : [v];
    const found = rooms.filter((r): r is Raw => isRaw(r) && (Array.isArray(r.activities) || Array.isArray(r.items)));
    if (half) last = found.at(-1);
    return found.length ? found : undefined;
  }) ?? [];
  const numbered = raws.some((r) => wanted.includes(Number(r.n)));
  return wanted.map((n, i) => {
    const raw = numbered ? raws.find((r) => Number(r.n) === n) : raws[i];
    if (!raw) return { draft: null, fixed: [], lost: ["La stanza manca nella risposta."] };
    const room = toRoom(raw, n, context);
    return raw === last ? { ...room, lost: [...room.lost, "La risposta si è fermata prima della fine di questa stanza."] } : room;
  });
}
