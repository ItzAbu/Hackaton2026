// "Che cosa vedrebbe l'azienda", a fine demo: componenti e calcoli dell'area aziende sui dati di GET /play/:token/report.
import "../company/company.css";
import { useEffect, useState } from "react";
import { RoomsPath, SkillBars } from "../company/DetailExtras";
import { AREAS_EN } from "../company/landing/exampleEn";
import type { CandidateDetail, PuzzleResult, RoleId } from "../company/types";
import { isEnglish, tr, trKey } from "../game/text";
import type { GameApi } from "../services";
import type { PlayInfo, PlayReport } from "../types/api";

/** Competenze delle demo che hanno l'inglese, con i nomi dell'area aziende (company/format.ts). */
const SKILLS = [trKey("Circuiti"), trKey("Logica"), trKey("Calcolo"), trKey("Reti"), trKey("Diagnosi"), trKey("Sicurezza")];

/** Quello che il report non dà (testi degli enigmi, statistiche) resta vuoto: i due componenti usati qui non lo leggono. */
const puzzle = (p: Partial<PuzzleResult>): PuzzleResult => ({
  puzzleId: "", title: "", level: 0, type: "", skill: "", solved: false, timeMs: null, activeMs: null, attempts: 0, wrongAttempts: 0,
  answerChanges: 0, hintsUsed: 0, points: 0, maxPoints: 100, ...p,
});

function toDetail(r: PlayReport, info: PlayInfo): CandidateDetail {
  const start = r.rooms.find((x) => x.startedAt)?.startedAt ?? "";
  return {
    candidate: { id: "", name: "", email: "", status: "finished", createdAt: start, role: r.role as RoleId },
    session: { startedAt: start, finishedAt: start, durationSec: r.durationSec, timeLimitSec: r.timeLimitSec, endReason: null, consentVersion: "", device: null },
    // i titoli di `info` sono già nella lingua della partita
    rooms: r.rooms.map((x) => ({ ...x, title: info.rooms.find((i) => i.id === x.id)?.title ?? x.title })),
    puzzles: r.puzzles.map((p, i) => puzzle({ ...p, title: tr("Enigma {0}", i + 1), solved: !!p.solvedAt })),
    timeline: r.puzzles.flatMap((p) => (p.solvedAt ? [{ t: Date.parse(p.solvedAt) - Date.parse(start), type: "answer_submit", puzzleId: p.puzzleId, correct: true }] : [])),
    score: r.score, metrics: null,
  };
}

export function DemoReport({ api, token, info }: { api: GameApi; token: string; info: PlayInfo }) {
  const [report, setReport] = useState<PlayReport | null>(null);
  useEffect(() => {
    let live = true;
    // senza report (404, rete) la schermata resta com'è
    api.report(token).then((r) => { if (live) setReport(r); }, () => {});
    return () => { live = false; };
  }, [api, token]);

  if (!report?.rooms.some((r) => r.startedAt)) return null; // nessuna stanza aperta: niente da mostrare
  const english = isEnglish();
  const detail = toDetail(report, info);
  const { total, max, bySkill } = report.score;
  // Il report non dice la competenza di ogni enigma: il numero si ricava dai punti, 100 per enigma
  const counted = { ...detail, puzzles: bySkill.flatMap((s) => Array.from({ length: Math.round(s.max / 100) }, () => puzzle({ skill: s.skill }))) };
  const names = { ...AREAS_EN, ...Object.fromEntries(SKILLS.map((s) => [s, tr(s)])), ...(report.role !== "elettricista" && { Sicurezza: "Security" }) };
  return (
    <section className="co-app gm-report" aria-labelledby="gm-h-report">
      <h2 id="gm-h-report">{tr("Che cosa vedrebbe l'azienda")}</h2>
      <p>{tr("Questa parte c'è solo nella demo: chi fa una prova vera non vede il punteggio.")}</p>
      <RoomsPath data={detail} lang={english ? "en" : "it"} />
      <h3>{tr("Punteggio")}</h3>
      <p className="co-score-big">{total}<span> / {max}</span></p>
      <p>{tr("Il punteggio è un supporto: decide una persona. Contano enigmi risolti, errori e aiuti. Finire prima non dà punti.")}</p>
      <SkillBars data={counted} english={english ? names : undefined} />
      {bySkill.reduce((n, s) => n + s.max, 0) < max && <p className="co-caption">{tr("Nelle competenze contano solo gli enigmi delle stanze che hai aperto.")}</p>}
    </section>
  );
}
