import type { CandidateStatus, RoleId, ShownStatus, TimelineEntry } from "./types";

export const STATUS_LABEL: Record<ShownStatus, string> = {
  invited: "invitato",
  consented: "consenso dato",
  playing: "in gioco",
  finished: "completato",
  interrupted: "interrotta",
  expired: "tempo scaduto",
};

export const shownStatus = (c: { status: CandidateStatus; endedEarly?: boolean }): ShownStatus => (c.endedEarly ? "interrupted" : c.status);

export function mmss(totalSec: number | null | undefined): string {
  if (totalSec == null) return "-";
  const s = Math.max(0, Math.round(totalSec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export const mmssMs = (ms: number | null | undefined): string => (ms == null ? "-" : mmss(ms / 1000));

export function pct(v: number | null | undefined): string {
  return v == null ? "-" : `${Math.round(v * 100)}%`;
}

export function num(v: number | null | undefined, digits = 2): string {
  return v == null ? "-" : String(Number(v.toFixed(digits)));
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("it-IT");
}

export function describeEvent(e: TimelineEntry): string {
  const p = e.puzzleId ?? "?";
  switch (e.type) {
    case "room_enter":
      return "Entrato nella stanza";
    case "room_exit": {
      const why: Record<string, string> = { solved: "stanza risolta", timeout: "tempo scaduto", exit: "uscita" };
      return `Uscito dalla stanza (${why[e.reason ?? ""] ?? e.reason ?? "uscita"})`;
    }
    case "puzzle_open":
      return `Aperto enigma ${p}`;
    case "puzzle_close":
      return `Chiuso enigma ${p}`;
    case "answer_submit":
      return e.correct
        ? `Risposta corretta a ${p} (tentativo ${e.attempt ?? "?"})`
        : `Risposta errata a ${p} (tentativo ${e.attempt ?? "?"})`;
    case "hint_request":
      return `Chiesto aiuto ${e.hintNumber ?? "?"} su ${p}`;
    case "focus_lost":
      return `Finestra lasciata per ${Math.round((e.durationMs ?? 0) / 1000)} s`;
    case "paste":
      return `Incollati ${e.chars ?? 0} caratteri in ${p}`;
    default:
      return e.type;
  }
}

// Nomi leggibili delle competenze (mappa unica); se manca, resta il nome grezzo.
export const SKILL_LABEL: Record<string, string> = {
  "lettura-codice": "Lettura del codice",
  debug: "Debug",
  logica: "Logica",
  sicurezza: "Sicurezza",
  circuiti: "Circuiti",
  normativa: "Normativa",
  diagnosi: "Diagnosi",
  calcolo: "Calcolo",
  complessita: "Complessità",
  "strutture-dati": "Strutture dati",
  algoritmi: "Algoritmi",
  ricorsione: "Ricorsione",
  git: "Git",
  asincrono: "Codice asincrono",
  sql: "SQL",
  http: "HTTP",
  concorrenza: "Concorrenza",
  architettura: "Architettura",
  incidenti: "Gestione degli incidenti",
  precisione: "Precisione",
  controllo: "Controllo",
  priorita: "Priorità",
  comprensione: "Comprensione della richiesta",
  impianti: "Impianti idraulici",
  reti: "Reti",
};
/** Solo nomi: quali giochi si possono proporre lo dice il server (useGames). */
export const ROLE_LABEL: Record<RoleId, string> = { sviluppatore: "Sviluppatore", elettricista: "Elettricista", contabile: "Contabile", assistenza: "Assistenza clienti", sistemista: "Sistemista di rete", personalizzato: "Un altro mestiere" };
export const roleName = (r?: string | null): string => ROLE_LABEL[(r ?? "sviluppatore") as RoleId] ?? String(r);
export const skillName = (s: string): string => SKILL_LABEL[s] ?? s;

// Data breve completa, es. "17 dic".
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" }).replace(".", "");
}

// Durata in minuti arrotondati, da secondi (es. 3000 -> "50 min").
export const minutesLabel = (sec: number): string => `${Math.round(sec / 60)} min`;
