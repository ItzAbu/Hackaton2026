// Bozza di una stanza scritta dall'azienda. Lo schema accetta anche bozze incomplete (si possono salvare);
// checkDraft dice cosa manca per pubblicarla.
import { z } from "zod";
import { expectedSec } from "../build.js";
import { findEnvironment, type ActivityKind } from "./environments.js";

// Limiti larghi, contro richieste enormi: quelli veri, con un messaggio per campo, sono in checkDraft.
const text = z.string().max(200);
const list = z.array(text).max(8);
const base = {
  title: text, prompt: z.string().max(600), skill: z.string().max(40),
  level: z.number().int().min(1).max(5), hints: z.array(text).max(2),
};
const pairs = z.array(z.object({ left: text, right: text }).strict()).max(8);
const options = { options: list, correct: z.number().int().min(-1).max(7) }; // -1 = non ancora scelta
// value null e tolerance -1 = non ancora scritti
const amount = { value: z.number().finite().nullable(), tolerance: z.number().finite(), unit: z.string().max(40) };

export const activitySchema = z.discriminatedUnion("kind", [
  z.object({ ...base, kind: z.enum(["wiring", "ledger"]), pairs }).strict(),
  z.object({ ...base, kind: z.enum(["panel", "documents", "choice"]), ...options }).strict(),
  z.object({ ...base, kind: z.enum(["multimeter", "calculator"]), ...amount }).strict(),
  z.object({ ...base, kind: z.literal("procedure"), steps: list }).strict(),
]);
export const roomDraftSchema = z.object({
  title: text,
  environment: z.string().max(40),
  timeLimitMin: z.number().finite().min(0).max(1000),
  items: z.array(z.object({ point: z.string().max(40), prop: z.string().max(40), activity: activitySchema.optional() }).strict()).max(12),
}).strict();

export type Activity = z.infer<typeof activitySchema>;
export type RoomDraft = z.infer<typeof roomDraftSchema>;
export interface DraftProblem { path: string; message: string; level: "error" | "warning" }

/** Competenze ammesse: le stesse di SKILL_LABEL in web/src/company/format.ts (lo controlla il test). */
export const SKILLS = [
  "lettura-codice", "debug", "logica", "sicurezza", "circuiti", "normativa", "diagnosi", "calcolo", "complessita",
  "strutture-dati", "algoritmi", "ricorsione", "git", "asincrono", "sql", "http", "concorrenza", "architettura",
  "incidenti", "precisione", "controllo", "priorita", "comprensione",
];

export const MAX_ACTIVITIES = 6;
/** [minimo voci, massimo voci, caratteri per voce] */
const LISTS: Partial<Record<ActivityKind, [number, number, number]>> = {
  wiring: [3, 5, 40], ledger: [3, 5, 65], panel: [3, 6, 40], documents: [3, 4, 85], choice: [3, 6, 85], procedure: [3, 6, 80],
};

/** Testo come arriva al candidato: spazi doppi tolti, simboli uguali scritti in un modo solo (Ω). */
export const tidy = (s: string): string => s.normalize("NFC").replace(/\s+/g, " ").trim();

const FORBIDDEN = /[<>\p{Cc}\p{Cf}\u2028\u2029]/u; // Cf: caratteri invisibili, renderebbero diversi due testi uguali
const WIRE_COLOR = /marrone|grigio|nero|blu|azzurro|rosso|verde|giallo|bianco|arancio/i; // come wireLook nel web

// Parole intere o inizi di parola (senza accenti). Solo un avviso: "malattia" è lecita in una prova sulle buste paga.
const SENSITIVE: [string, RegExp][] = [
  ["dati personali", /\b(codice fiscale|(data|luogo) di nascita|stato civile|cognome|quanti anni|la tua eta|numero di telefono|indirizzo di casa|(carta|documento) d.identita|dati personali)\b/],
  ["salute", /\b(salute\b|malatti|malat[oaie]\b|disabil|invalidit|handicap|patologi|depress|gravidanz|incinta\b|terapi|farmac)/],
  ["famiglia", /\b(famigli|figli[oae]?\b|marito\b|mogli[e]?\b|maternita\b|paternita\b|sposat|coniug|convivent|fidanzat)/],
  ["religione", /\b(religio|cattolic|cristian|musulman|islam|ebre[oiae]\b|ebraic|buddis|chiesa\b|moschea\b|preghier|ramadan\b)/],
  ["opinioni politiche", /\b((opinion[ei]|ide[ae]|orientament[oi]|partit[oi]|convinzion[ei]|tessera) politic|elezioni politiche|ideologi|per chi (voti|hai votato)\b)/],
  ["sindacato", /\b(sindaca|scioper|cgil\b|cisl\b|uil\b)/],
  ["origine", /\b(nazionalita\b|cittadinanz|etni[aec]|razz[ae]\b|razzial|immigrat|stranier|permesso di soggiorno|paese d.origine)/],
  ["orientamento sessuale", /\b(orientamento sessuale|omosessual|eterosessual|gay\b|lesbic|transgender)/],
];
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ");

/** Errori (impediscono la pubblicazione) e avvisi della bozza. `path` come "items.2.activity.options.1". */
export function checkDraft(draft: RoomDraft): DraftProblem[] {
  const problems: DraftProblem[] = [];
  const error = (path: string, message: string) => problems.push({ path, message, level: "error" });
  const warn = (path: string, message: string) => problems.push({ path, message, level: "warning" });

  const checkText = (path: string, raw: string, min: number, max: number) => {
    const { length } = tidy(raw);
    if (length === 0) error(path, "Manca il testo.");
    else if (length < min) error(path, `Servono almeno ${min} caratteri.`);
    else if (length > max) error(path, `Al massimo ${max} caratteri (ora sono ${length}).`);
    if (FORBIDDEN.test(raw)) error(path, "Togli i simboli < e >, gli a capo e i caratteri invisibili.");
    const topics = SENSITIVE.filter(([, re]) => re.test(plain(raw))).map(([topic]) => topic);
    if (topics.length) warn(path, `Il testo sembra parlare di: ${topics.join(", ")}. Non chiedere al candidato informazioni su di sé.`);
  };

  /** `paths[i]` è il campo della voce i. */
  const checkList = (path: string, texts: string[], paths: string[], [min, max, chars]: [number, number, number]) => {
    if (texts.length < min) error(path, `Servono almeno ${min} voci.`);
    if (texts.length > max) error(path, `Al massimo ${max} voci.`);
    const seen = new Set<string>();
    texts.forEach((t, i) => {
      checkText(paths[i], t, 1, chars);
      const key = tidy(t).toLowerCase();
      if (key && seen.has(key)) error(paths[i], "Questo testo c'è già: le voci devono essere tutte diverse.");
      seen.add(key);
    });
  };

  const checkActivity = (path: string, a: Activity) => {
    checkText(`${path}.title`, a.title, 3, 40);
    checkText(`${path}.prompt`, a.prompt, 10, 330);
    if (!SKILLS.includes(a.skill)) error(`${path}.skill`, "Scegli una competenza dall'elenco.");
    a.hints.forEach((h, i) => checkText(`${path}.hints.${i}`, h, 1, 120));
    switch (a.kind) {
      case "wiring":
      case "ledger": {
        const [min, max, chars] = LISTS[a.kind]!;
        checkList(`${path}.pairs`, a.pairs.map((p) => p.left), a.pairs.map((_, i) => `${path}.pairs.${i}.left`), [min, max, chars]);
        // il numero di coppie è già controllato sulla prima colonna
        checkList(`${path}.pairs`, a.pairs.map((p) => p.right), a.pairs.map((_, i) => `${path}.pairs.${i}.right`), [0, Infinity, chars]);
        if (a.kind === "wiring") a.pairs.forEach((p, i) => {
          if (tidy(p.left) && !WIRE_COLOR.test(p.left)) warn(`${path}.pairs.${i}.left`, "Senza un colore nel testo il filo si vede grigio.");
        });
        break;
      }
      case "panel":
      case "documents":
      case "choice":
        checkList(`${path}.options`, a.options, a.options.map((_, i) => `${path}.options.${i}`), LISTS[a.kind]!);
        if (!Number.isInteger(a.correct) || a.correct < 0 || a.correct >= a.options.length) error(`${path}.correct`, "Indica la risposta giusta.");
        break;
      case "procedure":
        checkList(`${path}.steps`, a.steps, a.steps.map((_, i) => `${path}.steps.${i}`), LISTS.procedure!);
        break;
      default: {
        // String() dà la notazione 1e-7 o 1e+21 per i numeri che il tastierino non può scrivere
        const written = String(a.value);
        if (a.value === null) error(`${path}.value`, "Scrivi il risultato.");
        else if (!/^-?\d+(\.\d+)?$/.test(written) || written.replace(/\D/g, "").length > 12) error(`${path}.value`, "Scrivi un numero di al massimo 12 cifre.");
        if (!(a.tolerance >= 0 && Number.isFinite(a.tolerance))) error(`${path}.tolerance`, "La tolleranza va da 0 in su.");
        else if (a.value && a.tolerance >= Math.abs(a.value)) error(`${path}.tolerance`, "La tolleranza deve essere più piccola del risultato.");
        const unit = tidy(a.unit);
        if (a.kind === "multimeter") {
          if (!/^[µμmkM]?[VAΩ]$/.test(unit)) error(`${path}.unit`, "Il multimetro misura solo V, A e Ω (anche mV, mA, kΩ).");
        } else if (unit) checkText(`${path}.unit`, a.unit, 1, 12);
      }
    }
  };

  checkText("title", draft.title, 3, 40);
  if (!(draft.timeLimitMin >= 3 && draft.timeLimitMin <= 20)) error("timeLimitMin", "Il tempo va da 3 a 20 minuti.");
  else if (!Number.isInteger(draft.timeLimitMin)) error("timeLimitMin", "Scrivi i minuti senza decimali.");
  const environment = findEnvironment(draft.environment);
  if (!environment) error("environment", "Scegli un ambiente dall'elenco.");

  const used = new Set<string>();
  draft.items.forEach((item, i) => {
    const path = `items.${i}`;
    if (used.has(item.point)) error(`${path}.point`, "In questo punto c'è già un arredo.");
    used.add(item.point);
    if (environment) {
      const point = environment.points.find((p) => p.id === item.point);
      const prop = point?.props.find((p) => p.type === item.prop);
      if (!point) error(`${path}.point`, "Questo punto non esiste nell'ambiente scelto.");
      else if (!prop) error(`${path}.prop`, "Questo arredo non si può mettere in questo punto.");
      else if (item.activity && !prop.kinds.includes(item.activity.kind)) error(`${path}.activity.kind`, `Questa attività non è adatta a: ${prop.name}.`);
    }
    if (item.activity) checkActivity(`${path}.activity`, item.activity);
  });

  const activities = draft.items.flatMap((it) => it.activity ?? []);
  if (activities.length === 0) error("items", "Aggiungi almeno un'attività.");
  else if (activities.length > MAX_ACTIVITIES) error("items", `Al massimo ${MAX_ACTIVITIES} attività.`);
  else if (activities.length < 3) warn("items", "Con meno di 3 attività il risultato dice poco sul candidato.");
  const needed = activities.reduce((sum, a) => sum + expectedSec(a.level), 0);
  if (needed > draft.timeLimitMin * 60) warn("timeLimitMin", `Le attività richiedono circa ${Math.ceil(needed / 60)} minuti: più del tempo della stanza.`);
  return problems;
}
