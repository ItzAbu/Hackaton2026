// Statistiche per l'amministrazione: SOLO aggregati e anagrafica delle aziende.
// Mai nome, email o risultati dei singoli candidati (docs/dati.md, "Dati del sito").
// Le query sono poche e mirate: nessuna query per singolo candidato.
import type { Prisma } from "@prisma/client";
import { isClosed } from "../auth/password.js";
import { config } from "../config.js";
import { containsText, prisma } from "../db/client.js";
import { ROLES, getRoom, puzzleMeta, roleRoomIds } from "../rooms/catalog.js";
import { isLegacySession } from "../services/game.js";
import { planView, usageOf } from "../services/plans.js";
import { endedEarlyWhere, gameResult } from "../services/results.js";

const DAY = 24 * 60 * 60 * 1000;
// Il punteggio medio si calcola al massimo sulle ultime 2000 sessioni concluse (costo limitato).
export const SCORE_SAMPLE_LIMIT = 2000;
const MAX_COMPANIES = 500;
// Enigmi da rivedere: sotto le 5 partite la media non dice nulla e può far riconoscere qualcuno
const MIN_PUZZLE_PLAYS = 5;
const PUZZLES_TO_REVIEW = 15;

export interface SeriesPoint {
  date: string;
  companies: number;
  invites: number;
  started: number;
  completed: number;
}
export interface RoomStat {
  roomId: string;
  title: string;
  started: number;
  completed: number;
  avgScorePct: number | null;
}

const r2 = (n: number): number => Math.round(n * 100) / 100;
const ratio = (a: number, b: number): number => (b > 0 ? r2(a / b) : 0);
export const dayKey = (d: Date): string => d.toISOString().slice(0, 10);

/** Un elemento per ogni giorno UTC degli ultimi `days` giorni (oggi incluso), anche a zero. */
export function emptySeries(days: number, now = new Date()): SeriesPoint[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const out: SeriesPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    out.push({ date: dayKey(new Date(today - i * DAY)), companies: 0, invites: 0, started: 0, completed: 0 });
  }
  return out;
}

export function periodStart(days: number, now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - (days - 1) * DAY);
}

/** Mette le date nel giorno giusto della serie; le date fuori periodo si ignorano. */
export function fillSeries(
  series: SeriesPoint[],
  field: "companies" | "invites" | "started" | "completed",
  dates: (Date | null)[],
): void {
  const byDate = new Map(series.map((p) => [p.date, p]));
  for (const d of dates) {
    if (!d) continue;
    const p = byDate.get(dayKey(d));
    if (p) p[field]++;
  }
}

type Scope = { candidate?: Prisma.CandidateWhereInput };
const closedWhere = (scope: Scope): Prisma.SessionWhereInput => ({
  ...scope,
  startedAt: { not: null },
  finishedAt: { not: null },
  endReason: "finished",
});
// Le partite interrotte contano nelle medie ma non tra le completate
const completedWhere = (scope: Scope): Prisma.SessionWhereInput => ({ ...closedWhere(scope), NOT: endedEarlyWhere });

async function seriesFor(days: number, scope: Scope, withCompanies: boolean): Promise<SeriesPoint[]> {
  const from = periodStart(days);
  const series = emptySeries(days);
  const candidateScope = scope.candidate ?? {};
  const [companies, invites, started, completed] = await Promise.all([
    withCompanies ? prisma.company.findMany({ where: { email: notDemo(), createdAt: { gte: from } }, select: { createdAt: true } }) : [],
    prisma.candidate.findMany({ where: { ...candidateScope, createdAt: { gte: from } }, select: { createdAt: true } }),
    prisma.session.findMany({ where: { ...scope, startedAt: { gte: from } }, select: { startedAt: true } }),
    prisma.session.findMany({
      where: { ...completedWhere(scope), finishedAt: { gte: from } },
      select: { finishedAt: true },
    }),
  ]);
  fillSeries(series, "companies", companies.map((c) => c.createdAt));
  fillSeries(series, "invites", invites.map((c) => c.createdAt));
  fillSeries(series, "started", started.map((s) => s.startedAt));
  fillSeries(series, "completed", completed.map((s) => s.finishedAt));
  return series;
}

/** Durata media (s) e punteggio medio (punti/massimo) sulle ultime sessioni concluse; per stanza e totale. */
async function completedAverages(scope: Scope) {
  const sessions = await prisma.session.findMany({
    where: closedWhere(scope),
    orderBy: { finishedAt: "desc" },
    take: SCORE_SAMPLE_LIMIT,
    select: {
      roomId: true,
      language: true,
      endReason: true,
      startedAt: true,
      finishedAt: true,
      puzzles: { select: { puzzleId: true, wrongAttempts: true, hintsUsed: true, solvedAt: true } },
      rooms: true,
    },
  });
  let durSum = 0;
  let durN = 0;
  const pcts: number[] = [];
  const perRoom = new Map<string, number[]>();
  for (const s of sessions) {
    if (s.startedAt && s.finishedAt) {
      durSum += (s.finishedAt.getTime() - s.startedAt.getTime()) / 1000;
      durN++;
    }
    if (isLegacySession(s) && !getRoom(s.roomId)) continue;
    // Punteggio sugli enigmi estratti; per le partite v2 anche quello di ogni stanza aperta
    const res = gameResult(s, s.rooms, s.puzzles);
    if (res.max <= 0) continue;
    pcts.push(res.total / res.max);
    if (isLegacySession(s)) {
      perRoom.set(s.roomId, [...(perRoom.get(s.roomId) ?? []), res.total / res.max]);
    } else {
      for (const r of res.rooms) {
        if (r.maxScore > 0) perRoom.set(r.id, [...(perRoom.get(r.id) ?? []), r.score / r.maxScore]);
      }
    }
  }
  const avg = (xs: number[]) => (xs.length > 0 ? r2(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  return {
    avgDurationSec: durN > 0 ? Math.round(durSum / durN) : null,
    avgScorePct: avg(pcts),
    roomScore: (roomId: string) => avg(perRoom.get(roomId) ?? []),
  };
}

async function roomsFor(scope: Scope, roomScore: (id: string) => number | null): Promise<RoomStat[]> {
  // Partite vecchie: una stanza per sessione. Partite v2: una riga per stanza del ruolo
  // (avviata = aperta almeno una volta, completata = risolta).
  // ":" = gioco composto da un'azienda: conta per stanza come gli altri giochi v2
  const legacy = { roomId: { notIn: Object.keys(ROLES), not: { contains: ":" } } };
  const [legacyStarted, legacyCompleted, roleStarted, roleCompleted] = await Promise.all([
    prisma.session.groupBy({ by: ["roomId"], where: { ...scope, ...legacy, startedAt: { not: null } }, _count: { _all: true } }),
    prisma.session.groupBy({ by: ["roomId"], where: { ...completedWhere(scope), ...legacy }, _count: { _all: true } }),
    prisma.roomState.groupBy({ by: ["roomId"], where: { session: scope, startedAt: { not: null } }, _count: { _all: true } }),
    prisma.roomState.groupBy({ by: ["roomId"], where: { session: scope, status: "solved" }, _count: { _all: true } }),
  ]);
  const started = [...legacyStarted, ...roleStarted];
  const completed = [...legacyCompleted, ...roleCompleted];
  const ids = new Set([...started.map((s) => s.roomId), ...completed.map((s) => s.roomId)]);
  const allIds = Object.keys(ROLES).flatMap(roleRoomIds);
  const order = (id: string) => (allIds.includes(id) ? allIds.indexOf(id) : allIds.length);
  return [...ids].sort((a, b) => order(a) - order(b) || a.localeCompare(b)).map((roomId) => ({
    roomId,
    title: getRoom(roomId)?.title ?? roomId,
    started: started.find((s) => s.roomId === roomId)?._count._all ?? 0,
    completed: completed.find((s) => s.roomId === roomId)?._count._all ?? 0,
    avgScorePct: roomScore(roomId),
  }));
}

/** Dispositivi dalle sole sessioni avviate nel periodo, usando l'ultimo evento session_meta di ciascuna. */
async function deviceCounts(days: number, scope: Scope) {
  const events = await prisma.event.findMany({
    where: { type: "session_meta", session: { ...scope, startedAt: { gte: periodStart(days) } } },
    orderBy: { t: "asc" },
    select: { sessionId: true, data: true },
  });
  const last = new Map<string, string>();
  for (const e of events) {
    let device = "";
    try {
      const d = JSON.parse(e.data);
      if (d && typeof d.device === "string") device = d.device;
    } catch {
      // dati illeggibili: dispositivo sconosciuto
    }
    last.set(e.sessionId, device);
  }
  const startedCount = await prisma.session.count({ where: { ...scope, startedAt: { gte: periodStart(days) } } });
  const out = { desktop: 0, mobile: 0, tablet: 0, unknown: 0 };
  for (const d of last.values()) {
    if (d === "desktop" || d === "mobile" || d === "tablet") out[d]++;
    else out.unknown++;
  }
  out.unknown += Math.max(0, startedCount - last.size);
  return out;
}

/** Medie del questionario finale: sotto le 5 risposte non si mostra nulla, nemmeno quante sono (docs/dati.md). */
const MIN_FEEDBACK = 5;
async function feedbackAverages(scope: Scope) {
  const { _count, _avg } = await prisma.feedback.aggregate({ where: { session: scope }, _count: { _all: true }, _avg: { clarity: true, difficulty: true, controls: true } });
  if (_count._all < MIN_FEEDBACK) return null;
  return { count: _count._all, clarity: r2(_avg.clarity!), difficulty: r2(_avg.difficulty!), controls: r2(_avg.controls!) };
}

/**
 * Enigmi meno risolti, su tutte le partite chiuse: solo medie, senza candidati né aziende.
 * Le stanze scritte dalle aziende restano fuori: i titoli sono loro.
 */
async function puzzlesToReview(scope: Scope) {
  const groups = await prisma.puzzleState.groupBy({
    by: ["puzzleId"],
    where: { session: { ...scope, finishedAt: { not: null } } },
    _count: { _all: true, solvedAt: true },
    _avg: { wrongAttempts: true, hintsUsed: true },
  });
  return groups
    .flatMap((g) => {
      const meta = puzzleMeta(g.puzzleId);
      const room = meta && getRoom(meta.roomId);
      if (!meta || !room || room.companyId || g._count._all < MIN_PUZZLE_PLAYS) return [];
      return [{
        puzzleId: g.puzzleId,
        title: meta.title,
        room: room.title,
        seen: g._count._all,
        solvedRate: ratio(g._count.solvedAt, g._count._all),
        avgWrong: r2(g._avg.wrongAttempts ?? 0),
        avgHints: r2(g._avg.hintsUsed ?? 0),
      }];
    })
    .sort((a, b) => a.solvedRate - b.solvedRate || b.seen - a.seen)
    .slice(0, PUZZLES_TO_REVIEW);
}

// Filtro per email: vale anche quando l'azienda della demo non esiste ancora
const notDemo = () => ({ not: config.demoCompanyEmail });

export async function getOverview(days: number) {
  const scope: Scope = { candidate: { company: { email: notDemo() } } };
  const demoScope: Scope = { candidate: { company: { email: config.demoCompanyEmail } } };
  const [companies, accounts, invites, started, completed, interrupted, demoStarted, reviewGroups, pendingCompanyRequests] = await Promise.all([
    prisma.company.count({ where: { email: notDemo() } }),
    prisma.candidateAccount.count(),
    prisma.candidate.count({ where: scope.candidate }),
    prisma.session.count({ where: { ...scope, startedAt: { not: null } } }),
    prisma.session.count({ where: completedWhere(scope) }),
    prisma.session.count({ where: { ...closedWhere(scope), ...endedEarlyWhere } }),
    // La pulizia della demo cancella le partite vecchie: ha senso solo il conto delle ultime 24 ore
    prisma.session.count({ where: { ...demoScope, startedAt: { gte: new Date(Date.now() - DAY) } } }),
    prisma.review.groupBy({ by: ["authorType"], _count: { _all: true }, _avg: { rating: true } }),
    prisma.companyRequest.count({ where: { status: "pending" } }),
  ]);
  const [series, averages, devices, feedback, puzzles] = await Promise.all([
    seriesFor(days, scope, true),
    completedAverages(scope),
    deviceCounts(days, scope),
    feedbackAverages(scope),
    puzzlesToReview(scope),
  ]);
  const rooms = await roomsFor(scope, averages.roomScore);
  const rating = (type: string) => {
    const g = reviewGroups.find((x) => x.authorType === type);
    return { count: g?._count._all ?? 0, avg: g?._avg.rating != null ? r2(g._avg.rating) : null };
  };
  return {
    totals: { companies, candidateAccounts: accounts, invites, started, completed, interrupted, reviews: reviewGroups.reduce((s, g) => s + g._count._all, 0), pendingCompanyRequests },
    rates: { startRate: ratio(started, invites), completionRate: ratio(completed, started) },
    avgDurationSec: averages.avgDurationSec,
    avgScorePct: averages.avgScorePct,
    series,
    devices,
    rooms,
    ratings: { company: rating("company"), candidate: rating("candidate") },
    feedback,
    demo: { started24h: demoStarted },
    puzzlesToReview: puzzles,
  };
}

export type CompanyRow = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  invites: number;
  started: number;
  completed: number;
  lastActivityAt: string | null;
  rating: number | null;
  closed: boolean;
  /** Ospita la demo pubblica: non si può chiudere */
  demo: boolean;
} & ReturnType<typeof planView>;

async function loadCompanies(where: Prisma.CompanyWhereInput): Promise<CompanyRow[]> {
  const companies = await prisma.company.findMany({
    where,
    take: MAX_COMPANIES,
    orderBy: { createdAt: "desc" },
    include: { review: { select: { rating: true } } },
  });
  if (companies.length === 0) return [];
  const ids = companies.map((c) => c.id);
  // Una sola query: solo date e contatori di stato, nessun dato personale dei candidati.
  const candidates = await prisma.candidate.findMany({
    where: { companyId: { in: ids } },
    select: { companyId: true, createdAt: true, session: { select: { startedAt: true, finishedAt: true } } },
  });
  const completed = await prisma.candidate.groupBy({
    by: ["companyId"],
    where: { companyId: { in: ids }, session: { is: completedWhere({}) } },
    _count: { _all: true },
  });
  const usage = await usageOf(prisma, companies);
  const acc = new Map<string, { invites: number; started: number; last: number }>();
  for (const c of candidates) {
    const a = acc.get(c.companyId) ?? { invites: 0, started: 0, last: 0 };
    a.invites++;
    a.last = Math.max(a.last, c.createdAt.getTime());
    const s = c.session;
    if (s?.startedAt) {
      a.started++;
      a.last = Math.max(a.last, s.startedAt.getTime());
    }
    if (s?.finishedAt) a.last = Math.max(a.last, s.finishedAt.getTime());
    acc.set(c.companyId, a);
  }
  return companies.map((c) => {
    const a = acc.get(c.id);
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      createdAt: c.createdAt.toISOString(),
      invites: a?.invites ?? 0,
      started: a?.started ?? 0,
      completed: completed.find((x) => x.companyId === c.id)?._count._all ?? 0,
      lastActivityAt: a && a.last > 0 ? new Date(a.last).toISOString() : null,
      rating: c.review?.rating ?? null,
      closed: isClosed(c),
      demo: c.email === config.demoCompanyEmail,
      ...planView(c, usage.get(c.id)!),
    };
  });
}

export type CompanySort = "createdAt" | "invites" | "lastActivity";

export async function listCompanies(q: string | undefined, sort: CompanySort): Promise<CompanyRow[]> {
  const where: Prisma.CompanyWhereInput = q ? { OR: [{ name: containsText(q) }, { email: containsText(q) }] } : {};
  const rows = await loadCompanies(where);
  if (sort === "invites") rows.sort((a, b) => b.invites - a.invites);
  else if (sort === "lastActivity") rows.sort((a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""));
  else rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return rows;
}

export async function getCompanyDetail(id: string) {
  const [company] = await loadCompanies({ id });
  if (!company) return null;
  const scope: Scope = { candidate: { companyId: id } };
  const [series, averages] = await Promise.all([seriesFor(30, scope, false), completedAverages(scope)]);
  const rooms = await roomsFor(scope, averages.roomScore);
  return { company, series, rooms };
}

export async function listReviews(author: "company" | "candidate" | "all", rating?: number) {
  const where: Prisma.ReviewWhereInput = {
    ...(author !== "all" ? { authorType: author } : {}),
    ...(rating ? { rating } : {}),
  };
  const rows = await prisma.review.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    take: 1000,
    // Del candidato non si legge nulla (niente account): per le aziende solo il nome.
    select: {
      id: true, authorType: true, rating: true, comment: true, createdAt: true, updatedAt: true,
      company: { select: { name: true } },
    },
  });
  const distribution: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let sum = 0;
  for (const r of rows) {
    distribution[String(r.rating)] = (distribution[String(r.rating)] ?? 0) + 1;
    sum += r.rating;
  }
  return {
    reviews: rows.map((r) => ({
      id: r.id,
      authorType: r.authorType,
      authorLabel: r.authorType === "company" ? (r.company?.name ?? "Azienda") : "Candidato",
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
    summary: { count: rows.length, avg: rows.length > 0 ? r2(sum / rows.length) : null, distribution },
  };
}
