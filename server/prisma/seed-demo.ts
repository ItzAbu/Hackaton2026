// Dati demo per la presentazione: da server/ esegui `npx tsx prisma/seed-demo.ts` (idempotente, serve prima seed.ts).
// ATTENZIONE: persone e partite sono INVENTATE (azienda "Demo Srl", email @demo.escape-hiring.test).
// Solo per il database locale di sviluppo: non usarle come dati reali e non caricarle in produzione.
// Le tre aziende "... Demo", i loro candidati, gli account candidato e le recensioni aggiunti in fondo
// (seedMoreDemo) sono TUTTI INVENTATI: domini .test, password casuali mai stampate, nessuno puo' accedervi.
// Partite nel formato v2 (5 stanze del ruolo, enigmi estratti, linguaggio, pause); una partita vecchia dev-1
// resta per mostrare come appaiono le partite fatte prima della v2.
import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { ROLE_ROOM_IDS, getRoom, pickPuzzleIds } from "../src/rooms/catalog.js";
import { CONSENT_VERSION } from "../src/services/consent.js";
import { GAME_MAX_SEC, ROLE_SESSION_ID } from "../src/services/game.js";

const prisma = new PrismaClient();
const DEMO_DOMAIN = "@demo.escape-hiring.test";
const DAY = 24 * 60 * 60 * 1000;

// Generatore pseudo-casuale con seme fisso (mulberry32).
function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Profile = {
  name: string;
  daysAgo: number; // createdAt del candidato
  startHoursAfter?: number; // ore tra invito e avvio
  status: "finished" | "timeout" | "playing" | "invited" | "legacy";
  language?: string;
  roomsSolved?: number; // stanze risolte in ordine
  // cosa succede nella stanza dopo l'ultima risolta: tempo scaduto, uscita con "finish", ancora in corso
  last?: "timeout" | "exit" | "playing";
  quality?: number; // 0-1: più alto = meno errori e aiuti, più veloce
  pauseSec?: number; // una pausa nella seconda stanza aperta
  paste?: boolean;
  screenBand?: string;
  focusLosses?: number;
  fps?: number;
};

const PROFILES: Profile[] = [
  { name: "Giulia Ferrante", daysAgo: 9, startHoursAfter: 5, status: "finished", language: "python", roomsSolved: 5, quality: 0.92, screenBand: ">=1920", fps: 59 },
  { name: "Luca Moretti", daysAgo: 8, startHoursAfter: 22, status: "finished", language: "javascript", roomsSolved: 3, last: "exit", quality: 0.6, pauseSec: 95, paste: true, screenBand: "1280-1919", fps: 52, focusLosses: 2 },
  { name: "Sara Colombo", daysAgo: 7, startHoursAfter: 3, status: "finished", language: "java", roomsSolved: 2, last: "timeout", quality: 0.5, screenBand: "1280-1919", fps: 47, focusLosses: 1 },
  { name: "Andrea Greco", daysAgo: 6, startHoursAfter: 30, status: "finished", language: "typescript", roomsSolved: 5, quality: 0.75, pauseSec: 180, screenBand: ">=1920", fps: 58, focusLosses: 1 },
  { name: "Chiara Fontana", daysAgo: 5, startHoursAfter: 8, status: "finished", language: "csharp", roomsSolved: 1, last: "exit", quality: 0.35, screenBand: "1280-1919", fps: 45, focusLosses: 2 },
  { name: "Davide Rinaldi", daysAgo: 4, startHoursAfter: 6, status: "timeout", language: "go", roomsSolved: 2, last: "timeout", quality: 0.55, screenBand: ">=1920", fps: 50, focusLosses: 2 },
  { name: "Elena Marchetti", daysAgo: 1, status: "playing", language: "kotlin", roomsSolved: 1, last: "playing", quality: 0.8, screenBand: "1280-1919", fps: 55 },
  { name: "Paolo Vitale", daysAgo: 2, status: "invited" },
  { name: "Roberto Sala", daysAgo: 12, startHoursAfter: 4, status: "legacy" },
];

function emailFor(name: string): string {
  const [first, last] = name.toLowerCase().split(" ");
  return `${first}.${last}${DEMO_DOMAIN}`;
}

type Rng = () => number;
const rintOf = (rng: Rng) => (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

interface Built {
  rooms: { roomId: string; status: string; puzzleIds: string[]; startedAt: Date | null; finishedAt: Date | null; pauseAtStartSec: number }[];
  states: { puzzleId: string; attempts: number; wrongAttempts: number; hintsUsed: number; solvedAt: Date | null; lastAnswerAt: Date | null }[];
  answers: { puzzleId: string; attempt: number; correct: boolean; createdAt: Date }[];
  hints: { puzzleId: string; hintNumber: number; createdAt: Date }[];
  events: { t: number; type: string; roomId?: string; puzzleId?: string; data: Record<string, unknown> }[];
  endMs: number; // fine partita in ms dall'avvio
  endReason: "finished" | "timeout" | null;
  pauseUsedSec: number;
  pauseCount: number;
}

/**
 * Costruisce una partita v2 inventata: stanze in ordine, enigmi estratti con il generatore a seme,
 * tempi dentro il limite di ogni stanza, risposte, aiuti ed eventi coerenti.
 * `nowMs` = ms dall'avvio a "adesso" (serve solo per la partita in corso).
 */
function buildGame(prof: Profile, rng: Rng, startedAt: Date, nowMs: number, withEvents: boolean): Built {
  const rint = rintOf(rng);
  const q = prof.quality ?? 0.6;
  const at = (t: number) => new Date(startedAt.getTime() + t);
  const out: Built = { rooms: [], states: [], answers: [], hints: [], events: [], endMs: 0, endReason: null, pauseUsedSec: 0, pauseCount: 0 };
  const ev = (t: number, type: string, data: Record<string, unknown> = {}, roomId?: string, puzzleId?: string) => {
    if (withEvents) out.events.push({ t: Math.round(t), type, roomId, puzzleId, data });
  };
  ev(300, "session_meta", { device: "desktop", screenBand: prof.screenBand ?? "1280-1919", avgFps: prof.fps ?? 55 });

  const solvedRooms = prof.roomsSolved ?? 0;
  let cursor = rint(5, 12) * 1000; // lettura della prima schermata
  let opened = 0;
  for (let i = 0; i < ROLE_ROOM_IDS.length; i++) {
    const roomId = ROLE_ROOM_IDS[i]!;
    const room = getRoom(roomId)!;
    const isSolved = i < solvedRooms;
    const isLast = i === solvedRooms && prof.last !== undefined;
    if (!isSolved && !isLast) {
      // dopo l'ultima stanza giocata: la successiva è sbloccata (disponibile), le altre bloccate
      const status = i === solvedRooms ? "available" : "locked";
      out.rooms.push({ roomId, status, puzzleIds: [], startedAt: null, finishedAt: null, pauseAtStartSec: out.pauseUsedSec });
      continue;
    }
    opened++;
    const puzzleIds = pickPuzzleIds(roomId, rng);
    const roomStart = cursor;
    const pauseAtStartSec = out.pauseUsedSec;
    const limitMs = room.timeLimitSec * 1000;
    ev(roomStart, "room_enter", {}, roomId);

    // Tempo per enigma: previsto x fattore (più bravo = più veloce), poi riportato dentro il limite
    const plan = puzzleIds.map((id) => {
      const p = room.puzzles.find((x) => x.id === id)!;
      return Math.round(p.expectedSec * (1.6 - q) * (0.7 + rng() * 0.6) * 1000);
    });
    const walkTotal = puzzleIds.length * 12_000;
    const budget = limitMs * 0.92 - walkTotal;
    const sum = plan.reduce((a, b) => a + b, 0);
    if (sum > budget) for (let k = 0; k < plan.length; k++) plan[k] = Math.round((plan[k]! * budget) / sum);
    // Nella stanza non conclusa si risolvono solo alcuni enigmi
    const solvedInLast = isLast ? rint(0, puzzleIds.length - 1) : puzzleIds.length;
    let t = roomStart;
    let pauseDone = false;
    for (let k = 0; k < puzzleIds.length; k++) {
      const id = puzzleIds[k]!;
      const p = room.puzzles.find((x) => x.id === id)!;
      const walk = rint(6, 14) * 1000;
      if (isLast && prof.last === "playing" && t + walk > nowMs - 20_000) {
        // partita in corso: gli enigmi successivi non sono ancora stati toccati
        out.states.push({ puzzleId: id, attempts: 0, wrongAttempts: 0, hintsUsed: 0, solvedAt: null, lastAnswerAt: null });
        continue;
      }
      // interazione con un oggetto della stanza durante lo spostamento
      const prop = room.scene.props[rint(0, room.scene.props.length - 1)]!;
      ev(t + walk / 2, "object_interact", { objectId: prop.id, durationMs: rint(800, 4000) }, roomId);
      t += walk;
      // pausa (una sola) nella seconda stanza aperta, dopo il primo enigma
      if (prof.pauseSec && opened === 2 && k === 1 && !pauseDone) {
        t += prof.pauseSec * 1000;
        out.pauseUsedSec = prof.pauseSec;
        out.pauseCount = 1;
        pauseDone = true;
      }
      const solved = k < solvedInLast;
      const start = t;
      let span = plan[k]!;
      if (isLast && prof.last === "playing") span = Math.min(span, Math.max(10_000, nowMs - start - 5_000));
      const end = start + span;
      const wrong = solved ? (rng() < 1 - q ? rint(1, 3) : 0) : rint(1, 4);
      const hintsUsed = Math.min(p.hints.length, rng() < 1 - q ? rint(1, 2) : 0);
      const attempts = wrong + (solved ? 1 : 0);
      ev(start, "puzzle_open", {}, roomId, id);
      let lastAnswer = 0;
      for (let a = 0; a < attempts; a++) {
        const tAns = Math.round(start + 2000 + ((span - 3000) * (a + 1)) / attempts);
        const correct = solved && a === attempts - 1;
        ev(tAns - 1500, "answer_change", { changes: rint(1, 6) }, roomId, id);
        ev(tAns, "answer_submit", { attempt: a + 1, msSinceOpen: tAns - start, correct }, roomId, id);
        out.answers.push({ puzzleId: id, attempt: a + 1, correct, createdAt: at(tAns) });
        lastAnswer = tAns;
      }
      for (let h = 1; h <= hintsUsed; h++) {
        const tHint = Math.round(start + 1500 + ((span - 3000) * h) / (hintsUsed + 2));
        ev(tHint, "hint_request", { hintNumber: h }, roomId, id);
        out.hints.push({ puzzleId: id, hintNumber: h, createdAt: at(tHint) });
      }
      if (prof.paste && k === 0 && opened === 2) ev(start + 4000, "paste", { field: `${p.type}-text`, chars: rint(8, 40) }, roomId, id);
      ev(end - 300, "puzzle_close", {}, roomId, id);
      out.states.push({
        puzzleId: id, attempts, wrongAttempts: wrong, hintsUsed,
        solvedAt: solved ? at(lastAnswer) : null, lastAnswerAt: attempts > 0 ? at(lastAnswer) : null,
      });
      t = end;
    }
    // Campioni di posizione (ogni 2 s) per un tratto della stanza, dentro l'area delle prop
    const xs = room.scene.props.map((p) => p.position[0]);
    const zs = room.scene.props.map((p) => p.position[2]);
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    let x = (minX + maxX) / 2;
    let z = (minZ + maxZ) / 2;
    const samples = Math.min(Math.floor((t - roomStart) / 2000) - 1, rint(20, 60));
    for (let s = 0; s < samples; s++) {
      x = Math.max(minX, Math.min(maxX, x + (rng() - 0.5) * 1.6));
      z = Math.max(minZ, Math.min(maxZ, z + (rng() - 0.5) * 1.6));
      ev(roomStart + 2000 * (s + 1), "position_sample", { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }, roomId);
    }

    const pauseInRoom = (out.pauseUsedSec - pauseAtStartSec) * 1000;
    let status: string;
    let finishedAt: Date | null;
    if (isSolved) {
      status = "solved";
      finishedAt = at(t);
      ev(t + 200, "room_exit", { reason: "solved" }, roomId);
      cursor = t + rint(4, 9) * 1000;
    } else if (prof.last === "timeout") {
      status = "timeout";
      const expiry = roomStart + limitMs + pauseInRoom;
      finishedAt = at(expiry);
      ev(expiry, "room_exit", { reason: "timeout" }, roomId);
      cursor = expiry;
    } else {
      // "exit" (finish premuto) o partita in corso: la stanza resta aperta
      status = "playing";
      finishedAt = null;
      if (prof.last === "exit") ev(t + 2000, "room_exit", { reason: "exit" }, roomId);
      cursor = t + 2000;
    }
    out.rooms.push({ roomId, status, puzzleIds, startedAt: at(roomStart), finishedAt, pauseAtStartSec });
    // stanza successiva sbloccata dopo una chiusa
    if (status === "timeout" && i + 1 < ROLE_ROOM_IDS.length) {
      out.rooms.push({ roomId: ROLE_ROOM_IDS[i + 1]!, status: "available", puzzleIds: [], startedAt: null, finishedAt: null, pauseAtStartSec: out.pauseUsedSec });
      for (let j = i + 2; j < ROLE_ROOM_IDS.length; j++) {
        out.rooms.push({ roomId: ROLE_ROOM_IDS[j]!, status: "locked", puzzleIds: [], startedAt: null, finishedAt: null, pauseAtStartSec: out.pauseUsedSec });
      }
      break;
    }
  }

  // Perdite di focus
  for (let f = 0; f < (prof.focusLosses ?? 0); f++) {
    const msAway = rint(3000, 20000);
    const tLost = rint(Math.round(cursor * 0.1), Math.round(cursor * 0.8) - msAway);
    ev(tLost, "focus_lost");
    ev(tLost + msAway, "focus_gained", { msAway });
  }

  if (prof.status === "timeout") {
    // il candidato non è tornato: la partita si chiude allo scadere del tempo massimo (stanze + pausa)
    out.endMs = GAME_MAX_SEC * 1000;
    out.endReason = "timeout";
  } else if (prof.status === "playing") {
    out.endMs = nowMs;
  } else {
    out.endMs = cursor + rint(15, 40) * 1000;
    out.endReason = "finished";
  }
  return out;
}

async function saveGame(candidateId: string, startedAt: Date, built: Built, prof: Profile, consentedAgoSec: number, finished: boolean) {
  const at = (t: number) => new Date(startedAt.getTime() + t);
  const session = await prisma.session.create({
    data: {
      candidateId,
      roomId: ROLE_SESSION_ID,
      consentVersion: CONSENT_VERSION,
      consentedAt: new Date(startedAt.getTime() - consentedAgoSec * 1000),
      startedAt,
      finishedAt: finished ? at(built.endMs) : null,
      endReason: finished ? built.endReason : null,
      language: prof.language ?? "python",
      pauseUsedSec: built.pauseUsedSec,
      pauseCount: built.pauseCount,
    },
  });
  const sid = session.id;
  await prisma.roomState.createMany({
    data: built.rooms.map((r) => ({ ...r, puzzleIds: JSON.stringify(r.puzzleIds), sessionId: sid })),
  });
  await prisma.puzzleState.createMany({ data: built.states.map((s) => ({ ...s, sessionId: sid })) });
  await prisma.answer.createMany({ data: built.answers.map((a) => ({ ...a, sessionId: sid })) });
  await prisma.hintUse.createMany({ data: built.hints.map((h) => ({ ...h, sessionId: sid })) });
  const events = [...built.events].sort((a, b) => a.t - b.t);
  if (events.length > 0) {
    await prisma.event.createMany({
      data: events.map((e) => ({
        sessionId: sid,
        eventId: crypto.randomUUID(),
        t: e.t,
        type: e.type,
        roomId: e.roomId ?? null,
        puzzleId: e.puzzleId ?? null,
        data: JSON.stringify(e.data),
        receivedAt: at(e.t),
      })),
    });
  }
  return { sid, events: events.length };
}

/** Partita vecchia (stanza singola dev-1), per mostrare la compatibilità del dettaglio. */
async function saveLegacy(candidateId: string, startedAt: Date, rng: Rng) {
  const rint = rintOf(rng);
  const durationMs = rint(700, 1100) * 1000;
  const session = await prisma.session.create({
    data: {
      candidateId, roomId: "dev-1", consentVersion: CONSENT_VERSION,
      consentedAt: new Date(startedAt.getTime() - 40_000), startedAt,
      finishedAt: new Date(startedAt.getTime() + durationMs), endReason: "finished",
    },
  });
  const ids = getRoom("dev-1")!.puzzles.map((p) => p.id);
  await prisma.puzzleState.createMany({
    data: ids.map((puzzleId, k) => {
      const solved = k < 4;
      const solvedAt = new Date(startedAt.getTime() + ((k + 1) * durationMs) / (ids.length + 1));
      const wrong = rint(0, 2);
      return {
        sessionId: session.id, puzzleId, attempts: wrong + (solved ? 1 : 0), wrongAttempts: wrong,
        hintsUsed: rint(0, 1), solvedAt: solved ? solvedAt : null, lastAnswerAt: solvedAt,
      };
    }),
  });
}

// Dati inventati per la pagina di amministrazione: aziende, candidati, sessioni e recensioni.
const DEMO_COMPANIES = [
  { name: "Nordtech Demo", slug: "nordtech", candidates: 12, daysSpan: 30 },
  { name: "Studio Alfa Demo", slug: "studio-alfa", candidates: 6, daysSpan: 20 },
  { name: "Logistica Beta Demo", slug: "logistica-beta", candidates: 9, daysSpan: 28 },
];
const FIRST = ["Anna", "Marco", "Irene", "Tommaso", "Beatrice", "Nicola", "Valentina", "Simone", "Marta", "Fabio", "Laura", "Matteo"];
const LAST = ["Riva", "Sala", "Ferri", "Gatti", "Bruno", "Conti", "Neri", "Villa", "Longo", "Parisi", "Testa", "Monti"];
const DEVICES = ["desktop", "desktop", "desktop", "mobile", "tablet"];
const LANGS = ["python", "javascript", "java", "typescript", "csharp", "go", "cpp", "php"];
const COMPANY_REVIEWS: [number, string][] = [
  [5, "Ci ha fatto risparmiare tempo nella prima selezione, i report sono chiari."],
  [4, "Utile per confrontare i candidati, le cinque stanze danno un quadro completo."],
  [3, "Funziona, ma qualche metrica andrebbe spiegata meglio."],
];
const CANDIDATE_REVIEWS: [number, string][] = [
  [5, "Esperienza piacevole, molto meglio di un test a crocette."],
  [4, "Enigmi interessanti, il tempo era giusto."],
  [4, "Chiaro cosa viene raccolto prima di iniziare."],
  [3, "Divertente ma i comandi mi hanno confuso all'inizio."],
  [5, "Mi è piaciuto poter scegliere il linguaggio."],
  [3, "Un po' lungo, per il resto ok."],
];

async function seedMoreDemo(rng: Rng) {
  const rint = rintOf(rng);
  const randomHash = () => bcrypt.hash(crypto.randomBytes(24).toString("base64url"), 10);

  // Idempotenza: toglie solo le aziende "Demo" con dominio .test (candidati, sessioni e recensioni a cascata)
  // e gli account candidato demo.
  await prisma.company.deleteMany({ where: { email: { endsWith: DEMO_DOMAIN }, name: { endsWith: " Demo" } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { endsWith: DEMO_DOMAIN } } });

  const now = Date.now();
  const companies = [];
  for (const spec of DEMO_COMPANIES) {
    const company = await prisma.company.create({
      data: {
        name: spec.name,
        email: `${spec.slug}${DEMO_DOMAIN}`,
        passwordHash: await randomHash(),
        createdAt: new Date(now - (spec.daysSpan + 2) * DAY),
      },
    });
    companies.push(company);
    for (let i = 0; i < spec.candidates; i++) {
      const createdAt = new Date(now - rng() * spec.daysSpan * DAY);
      const name = `${FIRST[rint(0, FIRST.length - 1)]} ${LAST[rint(0, LAST.length - 1)]}`;
      const candidate = await prisma.candidate.create({
        data: {
          companyId: company.id,
          name,
          email: `${spec.slug}.c${i + 1}${DEMO_DOMAIN}`,
          inviteToken: crypto.randomBytes(24).toString("base64url"),
          inviteExpiresAt: new Date(createdAt.getTime() + 7 * DAY),
          createdAt,
        },
      });
      const roll = rng();
      if (roll < 0.15) continue; // solo invitato
      const startedAt = new Date(createdAt.getTime() + rint(1, 30) * 3600 * 1000);
      if (startedAt.getTime() > now - 3 * 3600 * 1000) continue; // troppo recente per essere concluso
      const timeout = roll > 0.8;
      const roomsSolved = timeout ? rint(0, 2) : rint(1, 5);
      const prof: Profile = {
        name, daysAgo: 0, status: timeout ? "timeout" : "finished", language: LANGS[rint(0, LANGS.length - 1)],
        roomsSolved, last: roomsSolved < 5 ? (timeout ? "timeout" : rng() < 0.5 ? "timeout" : "exit") : undefined,
        quality: 0.3 + rng() * 0.65, pauseSec: rng() < 0.3 ? rint(30, 200) : undefined,
      };
      const built = buildGame(prof, rng, startedAt, 0, false);
      const { sid } = await saveGame(candidate.id, startedAt, built, prof, rint(20, 90), true);
      await prisma.event.create({
        data: {
          sessionId: sid,
          eventId: crypto.randomUUID(),
          t: 300,
          type: "session_meta",
          data: JSON.stringify({ device: DEVICES[rint(0, DEVICES.length - 1)], screenBand: "1280-1919", avgFps: rint(40, 60) }),
          receivedAt: startedAt,
        },
      });
    }
    console.log(`${spec.name}: ${spec.candidates} candidati inventati`);
  }

  // Recensioni delle aziende (una per azienda)
  for (let i = 0; i < companies.length; i++) {
    const [rating, comment] = COMPANY_REVIEWS[i];
    await prisma.review.create({ data: { authorType: "company", companyId: companies[i].id, rating, comment } });
  }
  // Recensioni dei candidati: ogni account demo ha email verificata e password casuale
  for (let i = 0; i < CANDIDATE_REVIEWS.length; i++) {
    const [rating, comment] = CANDIDATE_REVIEWS[i];
    const account = await prisma.candidateAccount.create({
      data: {
        name: `Candidato Demo ${i + 1}`,
        email: `candidato${i + 1}${DEMO_DOMAIN}`,
        passwordHash: await randomHash(),
        emailVerifiedAt: new Date(now - rint(1, 20) * DAY),
      },
    });
    await prisma.review.create({
      data: {
        authorType: "candidate",
        candidateAccountId: account.id,
        rating,
        comment,
        createdAt: new Date(now - rint(0, 15) * DAY),
      },
    });
  }
}

async function main() {
  const company = await prisma.company.findUnique({ where: { email: "demo@example.com" } });
  if (!company) throw new Error("Azienda demo non trovata: esegui prima prisma/seed.ts");

  // Idempotenza: cancella i candidati demo precedenti (le sessioni vanno a cascata).
  const removed = await prisma.candidate.deleteMany({
    where: { companyId: company.id, email: { endsWith: DEMO_DOMAIN } },
  });
  console.log(`Candidati demo rimossi: ${removed.count}`);

  const now = Date.now();
  const rng = makeRng(20261217);
  const rint = rintOf(rng);

  for (const prof of PROFILES) {
    const createdAt = new Date(now - prof.daysAgo * DAY);
    const candidate = await prisma.candidate.create({
      data: {
        companyId: company.id,
        name: prof.name,
        email: emailFor(prof.name),
        inviteToken: crypto.randomBytes(24).toString("base64url"),
        inviteExpiresAt: new Date(createdAt.getTime() + 7 * DAY),
        createdAt,
      },
    });
    if (prof.status === "invited") {
      console.log(`${prof.name}: invitato`);
      continue;
    }
    const wanted = createdAt.getTime() + (prof.startHoursAfter ?? 4) * 3600 * 1000;
    if (prof.status === "legacy") {
      await saveLegacy(candidate.id, new Date(Math.min(wanted, now - 3 * 3600 * 1000)), rng);
      console.log(`${prof.name}: partita vecchia (dev-1)`);
      continue;
    }
    // Partita in corso: avviata da poco (prima stanza risolta, seconda aperta da qualche minuto)
    const playingSinceMs = 9 * 60 * 1000;
    const startedAt = prof.status === "playing"
      ? new Date(now - playingSinceMs)
      : new Date(Math.min(wanted, now - (GAME_MAX_SEC + 2 * 3600) * 1000));
    const built = buildGame(prof, rng, startedAt, playingSinceMs, true);
    const { events } = await saveGame(candidate.id, startedAt, built, prof, rint(20, 90), prof.status !== "playing");
    const solved = built.states.filter((s) => s.solvedAt).length;
    const roomsSolved = built.rooms.filter((r) => r.status === "solved").length;
    console.log(`${prof.name}: ${prof.status}, ${prof.language}, stanze ${roomsSolved}/5, enigmi ${solved}/${built.states.length}, ${events} eventi`);
  }

  await seedMoreDemo(rng);
}

main().finally(() => prisma.$disconnect());
