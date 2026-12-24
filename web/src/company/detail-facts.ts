// Fatti sullo svolgimento della prova, in parole semplici. Solo descrizioni, nessun giudizio.
import { describeEvent, mmss, mmssMs } from "./format";
import { ROOM_STATUS_LABEL, languageName } from "./rooms";
import type { CandidateDetail, PlayMode, RoomStatus, TimelineEntry } from "./types";

const NA = "non disponibile";
const MODE_LABEL: Record<PlayMode, string> = { desktop: "computer", mobile: "telefono o tablet", vr: "visore VR" };
const times = (n: number) => `${n} ${n === 1 ? "volta" : "volte"}`;
const seconds = (ms: number) => `${Math.round(ms / 1000)} s`;

export function eventText(e: TimelineEntry): string {
  if (e.type === "focus_lost" && e.durationMs == null) return "Finestra lasciata (durata non disponibile)";
  if (e.type === "paste" && !e.puzzleId) return `Incollati ${e.chars ?? 0} caratteri`;
  return describeEvent(e);
}

/** Partita chiusa dal candidato con stanze ancora aperte: il server la segna "finished" come le altre. */
export function earlyExit(d: CandidateDetail): string | null {
  const rooms = d.rooms ?? [];
  if (!d.session?.finishedAt || d.session.endReason === "timeout" || rooms.every((r) => r.status === "solved" || r.status === "timeout")) return null;
  const solved = rooms.filter((r) => r.status === "solved").length;
  return `Conclusa prima della fine, ${solved} ${solved === 1 ? "stanza" : "stanze"} su ${rooms.length}`;
}

/** Enigmi di tutta la partita, anche delle stanze mai aperte. */
export const totalPuzzles = (d: CandidateDetail): number =>
  d.rooms?.length ? d.rooms.reduce((n, r) => n + r.totalPuzzles, 0) : (d.puzzles?.length ?? 0);

export function roomStatusText(status: RoomStatus, finished: boolean): string {
  if (status === "locked") return "non raggiunta";
  return status === "playing" && finished ? "interrotta" : ROOM_STATUS_LABEL[status];
}

export interface Fact {
  label: string;
  value: string;
  details: string[];
}

export function buildFacts(d: CandidateDetail): Fact[] {
  const dev = d.session?.device;
  const device = dev
    ? [dev.class, dev.screenBand && `larghezza schermo ${dev.screenBand} px`, dev.avgFps > 0 && `${Math.round(dev.avgFps)} fps medi`]
        .filter(Boolean)
        .join(", ")
    : "";

  const a = d.metrics?.anomalies;
  const timeline = d.timeline ?? [];
  const exits = timeline.filter((e) => e.type === "focus_lost");
  const unknown = exits.filter((e) => e.durationMs == null).length;

  let exitValue = NA;
  if (a) {
    exitValue = times(a.focusLostCount);
    if (a.focusLostCount > 0) {
      if (unknown === 0) exitValue += `, ${seconds(a.focusLostMs)} in totale`;
      else if (unknown >= a.focusLostCount) exitValue += `, durata ${NA}`;
      else exitValue += `, almeno ${seconds(a.focusLostMs)} in totale (durata ${NA} per ${unknown})`;
    }
  }

  const mode = d.session?.mode;
  const others = (d.session?.modesUsed ?? []).filter((m) => m !== mode);
  const p = d.metrics?.process;
  const tech = d.metrics?.techIssues;
  const fs = a?.fullscreenExitCount;
  const optional = (n: number | null | undefined, text: (n: number) => string) => (n == null ? NA : text(n));

  const title = (id?: string) => d.puzzles?.find((p) => p.puzzleId === id)?.title;

  return [
    { label: "Modalità di gioco", value: mode ? MODE_LABEL[mode] + (others.length ? `, usata anche: ${others.map((m) => MODE_LABEL[m]).join(", ")}` : "") : NA, details: [] },
    { label: "Dispositivo", value: device || NA, details: [] },
    {
      label: "Linguaggio scelto",
      value: languageName(d.language) ?? ((d.candidate.role ?? "sviluppatore") !== "sviluppatore" ? "non previsto per questo gioco" : NA),
      details: [],
    },
    {
      label: "Pause",
      value: !d.pauses ? NA : d.pauses.count === 0 ? times(0) : `${times(d.pauses.count)}, ${mmss(d.pauses.totalSec)} in totale`,
      details: [],
    },
    {
      label: "Uscite dalla finestra",
      value: exitValue,
      details: exits.map((e) => `al minuto ${mmssMs(e.t)}: ${e.durationMs == null ? `durata ${NA}` : seconds(e.durationMs)}`),
    },
    {
      label: "Uscite dallo schermo intero",
      value: optional(fs, (n) => (n === 0 ? times(0) : `${times(n)}, ${a?.fullscreenAwayMs == null ? `durata ${NA}` : `${seconds(a.fullscreenAwayMs)} in totale`}`)),
      details: [],
    },
    {
      label: "Testi incollati",
      value: !a ? NA : a.pasteCount === 0 ? times(0) : `${times(a.pasteCount)}, ${a.pasteChars} caratteri in totale`,
      details: timeline
        .filter((e) => e.type === "paste")
        .map((e) => {
          const t = title(e.puzzleId);
          return `al minuto ${mmssMs(e.t)}: ${e.chars ?? 0} caratteri${t ? ` in «${t}»` : ""}`;
        }),
    },
    { label: "Tempo medio prima della prima azione", value: optional(p?.avgFirstActionMs, seconds), details: [] },
    { label: "Enigmi riaperti", value: optional(p?.reopenedPuzzles, String), details: [] },
    { label: "Tempo medio tra un errore e il tentativo dopo", value: optional(p?.avgRecoveryMs, seconds), details: [] },
    { label: "Enigmi risolti dopo un aiuto", value: optional(p?.solvedAfterHint, String), details: [] },
    {
      label: "Problemi tecnici segnalati",
      value: tech ? `grafica lenta ${times(tech.lowFps)}, rete ${times(tech.network)}, uscita dalla VR ${times(tech.xrExit)}` : NA,
      details: [],
    },
  ];
}
