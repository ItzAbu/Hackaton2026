// Il piano di stanze: letto da plan_assessment o dal link ?plan=, disegnato con la linea del sito (docs/design.md).
// Ogni tratto è lungo quanto i minuti della stanza; le stanze tolte restano nell'elenco, spente.
import { useContext, useId, useState, type CSSProperties, type FormEvent } from "react";
import { getToken } from "../company/api";
import { TEXTS } from "../company/publicTexts";
import { Receipt, type ReceiptEvent } from "./Dialogs";
import { LangContext, TEXT } from "./i18n";
import { ProblemBox, type Problem } from "./Panels";

interface Room { id: string; title: string; titleEn: string; level: number; minutes: number; skills: string[]; skillsEn: string[] }
interface Skill { id: string; en: string }
/** Voce di list_roles */
export interface Role { id: string; title: string; titleEn: string; practiceMinutes: number }

export interface Plan {
  role: string;
  title: string;
  titleEn: string;
  /** Tutte le stanze del ruolo, per livello */
  rooms: Room[];
  /** Id di quelle nel piano */
  chosen: string[];
  /** Competenze chieste, anche quelle che nessuna stanza misura */
  asked: Skill[];
}

const isText = (v: unknown): v is string => typeof v === "string";
const isTexts = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);
const isMinutes = (v: unknown): v is number => Number.isFinite(v) && (v as number) > 0 && (v as number) < 1000;
const isRoom = (r: Room | null) =>
  isText(r?.id) && isText(r.title) && isText(r.titleEn) && Number.isInteger(r.level) && isMinutes(r.minutes) &&
  isTexts(r.skills) && isTexts(r.skillsEn) && r.skills.length === r.skillsEn.length;

function parse<T>(text: string, read: (data: Record<string, unknown>) => T | null): T | null {
  try {
    return read(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Risultato di list_roles */
export const readRoles = (text: string): Role[] =>
  parse(text, (list) => (Array.isArray(list) ? (list as Role[]).filter((r) => isText(r?.id) && isText(r.title) && isText(r.titleEn) && isMinutes(r.practiceMinutes)) : [])) ?? [];

/** Risultato di list_rooms o di plan_assessment; null se manca un dato: non si disegna nulla */
export const readPlan = (text: string): Plan | null =>
  parse(text, ({ role, title, titleEn, rooms, covered = [], coveredEn = [], notCovered = [], notCoveredEn = [] }) => {
    if (!isText(role) || !isText(title) || !isText(titleEn) || !Array.isArray(rooms) || !rooms.every(isRoom)) return null;
    if (![covered, coveredEn, notCovered, notCoveredEn].every(isTexts)) return null;
    const names = [...(coveredEn as string[]), ...(notCoveredEn as string[])];
    const asked = [...(covered as string[]), ...(notCovered as string[])].map((id, i) => ({ id, en: names[i] ?? id }));
    return { role, title, titleEn, rooms, chosen: (rooms as Room[]).map((r) => r.id), asked };
  });

const inPlan = (plan: Plan) => plan.rooms.filter((r) => plan.chosen.includes(r.id));
const minutesOf = (rooms: Room[]) => rooms.reduce((sum, r) => sum + r.minutes, 0);
const missing = (plan: Plan) => plan.asked.filter((s) => !inPlan(plan).some((r) => r.skills.includes(s.id)));

/** L'unica cosa che il modello sa della scheda. L'inizio è quello delle istruzioni di `guide` (server/src/agentic/public.ts) */
export function planLine(plan: Plan): string {
  const rooms = inPlan(plan);
  const gaps = missing(plan).map((s) => s.id).join(", ");
  return `Plan on the page: role ${plan.role}; rooms ${rooms.map((r) => r.id).join(", ") || "none"}; ${minutesOf(rooms)} minutes${gaps && `; asked but not measured: ${gaps}`}.`;
}

/** Stampa solo la scheda: la classe vale per questa stampa, non per quella chiesta dal menu del browser (guide.css) */
function printCard() {
  const page = document.documentElement;
  page.classList.add("gd-print");
  addEventListener("afterprint", () => page.classList.remove("gd-print"), { once: true });
  print();
}

/** Affiancate, la più corta tiene comunque la parola più lunga del suo nome */
const scale = (rooms: Room[]) => ({
  "--rows": rooms.map((r) => `${r.minutes}fr`).join(" "),
  "--cols": rooms.map((r) => `minmax(5.75rem, ${r.minutes}fr)`).join(" "),
}) as CSSProperties;

/** Ruoli che hanno una lezione in /impara (web/src/learn/lessons) */
const LESSONS: Partial<Record<string, "luce" | "rete">> = { elettricista: "luce", sistemista: "rete" };

export type Outcome = { problem?: Problem; receipt?: ReceiptEvent; link?: string };

export function PlanCard({ plan, practiceMinutes, busy, onChange, onPractice, onCreate }: {
  plan: Plan;
  /** Durata delle due stanze di prova; undefined: il server non le offre */
  practiceMinutes?: number;
  busy: boolean;
  onChange(chosen: string[]): void;
  /** null: annullata nella finestra di conferma */
  onPractice(): Promise<Outcome | null>;
  onCreate(name: string, roomIds: string[]): Promise<Outcome | null>;
}) {
  const lang = useContext(LangContext);
  const t = TEXT[lang].plan;
  const heading = useId();
  const [working, setWorking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  // Arrivato senza stanze: i limiti chiesti erano troppo stretti
  const [tooStrict] = useState(plan.chosen.length === 0);
  const lesson = LESSONS[plan.role];
  const rooms = inPlan(plan);
  const minutes = minutesOf(rooms);
  const gaps = missing(plan);
  const name = (x: { title: string; titleEn: string }) => (lang === "en" ? x.titleEn : x.title);
  const skills = new Map(rooms.flatMap((r) => r.skills.map((id, i) => [id, r.skillsEn[i]] as const)));
  const link = `/guida?plan=${[plan.role, ...rooms.map((r) => r.id)].join(".")}`;

  const act = async (run: () => Promise<Outcome | null>) => {
    if (busy || working) return;
    setWorking(true);
    const done = await run();
    setWorking(false);
    if (done) setOutcome(done);
  };
  const copy = () =>
    // Senza HTTPS navigator.clipboard non c'è: anche allora si mostra il link
    Promise.resolve().then(() => navigator.clipboard.writeText(location.origin + link)).then(() => setCopied(true), () => setCopied(false));
  const toggle = (id: string) => {
    setCopied(null);
    onChange(plan.rooms.map((r) => r.id).filter((x) => plan.chosen.includes(x) !== (x === id)));
    // "Gioco creato" parlava delle stanze di prima; le stanze di prova invece restano pronte
    setOutcome((o) => (o?.link ? o : null));
  };

  return (
    <section className="gd-plan" aria-labelledby={heading}>
      <h3 id={heading} tabIndex={-1}>{t.title(name(plan))}</h3>
      <p className="gd-plan-sum" role="status">
        {rooms.length ? t.sum(rooms.length, plan.rooms.length, minutes) : tooStrict ? t.tooShort(Math.min(...plan.rooms.map((r) => r.minutes))) : t.none}
      </p>
      <p className="co-caption">{t.change}</p>
      <ol className="gd-line" style={scale(plan.rooms)}>
        {plan.rooms.map((r) => {
          const on = plan.chosen.includes(r.id);
          return (
            <li key={r.id} className={on ? undefined : "is-off"} style={{ flexGrow: r.minutes }}>
              <label><input type="checkbox" checked={on} onChange={() => toggle(r.id)} /><b>{name(r)}</b></label>
              <span>{t.facts(r.level, r.minutes)}</span>
              <span>{r.skills.map((id, i) => t.skill(id, r.skillsEn[i])).join(", ")}</span>
            </li>
          );
        })}
      </ol>
      <dl className="gd-plan-skills">
        {skills.size > 0 && <div><dt>{t.measures}</dt><dd>{[...skills].map(([id, en]) => t.skill(id, en)).join(", ")}</dd></div>}
        {gaps.length > 0 && <div className="is-gap"><dt>{t.gaps}</dt><dd>{gaps.map((s) => t.skill(s.id, s.en)).join(", ")}</dd></div>}
      </dl>
      {rooms.length > 0 && (
        <div className="gd-plan-share">
          <button type="button" className="co-btn" onClick={() => void copy()}>{t.copy}</button>
          <button type="button" className="co-btn" onClick={printCard}>{t.print}</button>
          <p role="status">{copied !== null && (copied ? t.copied : t.copyFailed)}</p>
          {copied === false && <input readOnly aria-label={t.link} value={location.origin + link} onFocus={(e) => e.target.select()} />}
        </div>
      )}
      <div className="gd-plan-go">
        {practiceMinutes !== undefined && !outcome?.link && (
          <>
            <button type="button" className="co-btn co-btn-primary" aria-disabled={busy || working} onClick={() => void act(onPractice)}>{t.practice}</button>
            <p>{t.practiceInfo(practiceMinutes)} {TEXTS[lang].demo.language}</p>
          </>
        )}
        {lesson && (
          <p>{t.learn} <a href={`/impara/${lesson}`} target="_blank" rel="noopener">{t.lessons[lesson]}<span className="co-sr">{t.newTab}</span></a>. {t.learnInfo}</p>
        )}
        {outcome?.problem && <ProblemBox problem={outcome.problem} />}
        {outcome?.receipt && <Receipt event={outcome.receipt} link={outcome.link} />}
        {getToken() ? (
          rooms.length > 0 && <button type="button" className="co-btn" aria-disabled={busy || working} onClick={() => void act(() => onCreate(t.gameName(name(plan), minutes), rooms.map((r) => r.id)))}>{t.create}</button>
        ) : (
          <p>{t.company} <a href={`/login?next=${encodeURIComponent(link)}`}>{t.signIn}</a></p>
        )}
      </div>
    </section>
  );
}

const MINUTES = [10, 20, 30, 40, 50, 60];

/** Lo stesso piano senza modello: ruolo e minuti, scelti a mano */
export function PlanForm({ roles, busy, onPlan }: { roles: Role[]; busy: boolean; onPlan(role: string, minutes: number): Promise<Problem | null> }) {
  const lang = useContext(LangContext);
  const t = TEXT[lang].plan;
  const [problem, setProblem] = useState<Problem | null>(null);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setProblem(null);
    setProblem(await onPlan(String(data.get("role")), Number(data.get("minutes"))));
  };
  return (
    <form className="gd-plan-form" onSubmit={submit}>
      <p>{t.byHand}</p>
      <label className="co-field"><span>{t.role}</span>
        <select name="role">{roles.map((r) => <option key={r.id} value={r.id}>{lang === "en" ? r.titleEn : r.title}</option>)}</select>
      </label>
      <label className="co-field"><span>{t.time}</span>
        <select name="minutes" defaultValue={30}>{MINUTES.map((n) => <option key={n} value={n}>{t.minutes(n)}</option>)}</select>
      </label>
      <button type="submit" className="co-btn" aria-disabled={busy}>{t.make}</button>
      {problem && <ProblemBox problem={problem} />}
    </form>
  );
}
