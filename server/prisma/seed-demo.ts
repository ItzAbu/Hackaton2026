// Dati demo per la presentazione: da server/ esegui `npx tsx prisma/seed-demo.ts` (idempotente, serve prima seed.ts).
// ATTENZIONE: persone e partite sono INVENTATE (azienda "Demo Srl", email @demo.escape-hiring.test).
// Solo per il database locale di sviluppo: non usarle come dati reali e non caricarle in produzione.
// Le tre aziende "... Demo", i loro candidati, gli account candidato e le recensioni aggiunti in fondo
// (seedMoreDemo) sono TUTTI INVENTATI: domini .test, password casuali mai stampate, nessuno puo' accedervi.
import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { CONSENT_VERSION } from "../src/services/consent.js";

const prisma = new PrismaClient();
const DEMO_DOMAIN = "@demo.escape-hiring.test";
const ROOM_ID = "dev-1";
const PUZZLES = ["p1", "p2", "p3", "p4", "p5"];
const OBJECTS = [
  "terminale-1", "terminale-2", "terminale-3", "terminale-4", "terminale-5",
  "rack-1", "rack-2", "rack-3", "rack-4", "scrivania-1", "scrivania-2", "porta",
];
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

type PuzzleSpec = {
  secs: number; // secondi passati sull'enigma
  wrong: number; // risposte sbagliate
  hints: number; // aiuti usati (max 2)
  solved: boolean;
  open?: boolean; // ancora aperto (partita in corso)
};

type Profile = {
  name: string;
  daysAgo: number; // createdAt del candidato
  startHoursAfter?: number; // ore tra invito e avvio
  status: "finished" | "timeout" | "playing" | "invited";
  puzzles?: PuzzleSpec[];
  paste?: boolean;
  screenBand?: string;
  focusLosses?: number;
  fps?: number;
};

const P = (secs: number, wrong: number, hints: number, solved = true, open = false): PuzzleSpec => ({
  secs, wrong, hints, solved, open,
});

const PROFILES: Profile[] = [
  { name: "Giulia Ferrante", daysAgo: 9, startHoursAfter: 5, status: "finished", screenBand: ">=1920", fps: 59, focusLosses: 0,
    puzzles: [P(40, 0, 0), P(75, 0, 0), P(150, 0, 0), P(190, 1, 0), P(120, 0, 0)] },
  { name: "Luca Moretti", daysAgo: 8, startHoursAfter: 22, status: "finished", screenBand: "1280-1919", fps: 52, focusLosses: 2, paste: true,
    puzzles: [P(55, 0, 0), P(160, 1, 1), P(230, 2, 1), P(260, 3, 1), P(180, 2, 0, false)] },
  { name: "Sara Colombo", daysAgo: 7, startHoursAfter: 3, status: "finished", screenBand: "1280-1919", fps: 47, focusLosses: 1,
    puzzles: [P(70, 1, 0), P(190, 2, 1), P(270, 1, 1), P(230, 3, 1, false), P(150, 1, 0, false)] },
  { name: "Andrea Greco", daysAgo: 6, startHoursAfter: 30, status: "finished", screenBand: ">=1920", fps: 58, focusLosses: 1,
    puzzles: [P(110, 0, 0), P(190, 0, 0), P(280, 0, 0), P(300, 0, 0), P(160, 0, 0)] },
  { name: "Chiara Fontana", daysAgo: 5, startHoursAfter: 8, status: "finished", screenBand: "1280-1919", fps: 45, focusLosses: 2,
    puzzles: [P(80, 1, 0), P(200, 1, 0), P(220, 4, 1, false), P(250, 5, 2, false), P(120, 3, 2, false)] },
  { name: "Davide Rinaldi", daysAgo: 4, startHoursAfter: 6, status: "timeout", screenBand: ">=1920", fps: 50, focusLosses: 2,
    puzzles: [P(70, 0, 0), P(120, 1, 1), P(240, 2, 1), P(400, 4, 1, false), P(0, 0, 0, false)] },
  { name: "Elena Marchetti", daysAgo: 1, status: "playing", screenBand: "1280-1919", fps: 55, focusLosses: 0,
    puzzles: [P(140, 0, 0), P(200, 2, 1, false, true), P(0, 0, 0, false), P(0, 0, 0, false), P(0, 0, 0, false)] },
  { name: "Paolo Vitale", daysAgo: 2, status: "invited" },
];

function emailFor(name: string): string {
  const [first, last] = name.toLowerCase().split(" ");
  return `${first}.${last}${DEMO_DOMAIN}`;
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
const COMPANY_REVIEWS: [number, string][] = [
  [5, "Ci ha fatto risparmiare tempo nella prima selezione, i report sono chiari."],
  [4, "Utile per confrontare i candidati, vorremmo più stanze."],
  [3, "Funziona, ma qualche metrica andrebbe spiegata meglio."],
];
const CANDIDATE_REVIEWS: [number, string][] = [
  [5, "Esperienza piacevole, molto meglio di un test a crocette."],
  [4, "Enigmi interessanti, il tempo era giusto."],
  [4, "Chiaro cosa viene raccolto prima di iniziare."],
  [3, "Divertente ma i comandi mi hanno confuso all'inizio."],
  [5, "Mi è piaciuto il formato, si capisce davvero come si ragiona."],
  [3, "Un po' lungo, per il resto ok."],
];

async function seedMoreDemo(rng: () => number) {
  const rint = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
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
      if (startedAt.getTime() > now - 3600 * 1000) continue; // troppo recente per essere avviato
      const timeout = roll > 0.8;
      const solvedCount = timeout ? rint(1, 3) : rint(3, 5);
      const durationMs = timeout ? 1200 * 1000 : rint(480, 1100) * 1000;
      const session = await prisma.session.create({
        data: {
          candidateId: candidate.id,
          roomId: ROOM_ID,
          consentVersion: CONSENT_VERSION,
          consentedAt: new Date(startedAt.getTime() - rint(20, 90) * 1000),
          startedAt,
          finishedAt: new Date(startedAt.getTime() + durationMs),
          endReason: timeout ? "timeout" : "finished",
        },
      });
      await prisma.puzzleState.createMany({
        data: PUZZLES.map((puzzleId, k) => {
          const solved = k < solvedCount;
          const wrong = solved ? rint(0, 2) : rint(0, 3);
          const solvedAt = new Date(startedAt.getTime() + ((k + 1) * durationMs) / (PUZZLES.length + 1));
          return {
            sessionId: session.id,
            puzzleId,
            attempts: wrong + (solved ? 1 : 0),
            wrongAttempts: wrong,
            hintsUsed: rint(0, 1),
            solvedAt: solved ? solvedAt : null,
            lastAnswerAt: solved ? solvedAt : null,
          };
        }),
      });
      await prisma.event.create({
        data: {
          sessionId: session.id,
          eventId: crypto.randomUUID(),
          t: 300,
          type: "session_meta",
          roomId: ROOM_ID,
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
  const rint = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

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
    if (prof.status === "invited" || !prof.puzzles) {
      console.log(`${prof.name}: invitato`);
      continue;
    }

    // Costruzione della timeline: finestre sequenziali per enigma, in ms dall'avvio.
    type Win = { id: string; spec: PuzzleSpec; start: number; end: number };
    const wins: Win[] = [];
    let cursor = 0;
    prof.puzzles.forEach((spec, i) => {
      cursor += rint(8, 15) * 1000; // spostamento verso il terminale
      const start = cursor;
      let end = start + spec.secs * 1000;
      if (prof.status === "playing" && spec.open) end = 6 * 60 * 1000; // adesso
      wins.push({ id: PUZZLES[i], spec, start, end });
      cursor = end;
    });
    let totalMs: number;
    if (prof.status === "timeout") {
      totalMs = 1200 * 1000;
      const last = wins[wins.length - 1];
      last.end = totalMs; // l'ultimo enigma resta aperto fino allo scadere
    } else if (prof.status === "playing") {
      totalMs = 6 * 60 * 1000;
    } else {
      totalMs = cursor + 4000;
    }

    let startedAt: Date;
    if (prof.status === "playing") {
      startedAt = new Date(now - 6 * 60 * 1000);
    } else {
      const wanted = createdAt.getTime() + (prof.startHoursAfter ?? 4) * 3600 * 1000;
      startedAt = new Date(Math.min(wanted, now - totalMs - 2 * 3600 * 1000));
    }
    const at = (t: number) => new Date(startedAt.getTime() + t);
    const finishedAt = prof.status === "playing" ? null : at(totalMs);

    const answers: { puzzleId: string; attempt: number; correct: boolean; createdAt: Date }[] = [];
    const hintUses: { puzzleId: string; hintNumber: number; createdAt: Date }[] = [];
    const states: {
      puzzleId: string; attempts: number; wrongAttempts: number; hintsUsed: number;
      solvedAt: Date | null; lastAnswerAt: Date | null;
    }[] = [];
    const events: { t: number; type: string; puzzleId?: string; data: Record<string, unknown> }[] = [];
    const ev = (t: number, type: string, data: Record<string, unknown> = {}, puzzleId?: string) =>
      events.push({ t: Math.round(t), type, puzzleId, data });

    ev(0, "room_enter");
    ev(300, "session_meta", { device: "desktop", screenBand: prof.screenBand ?? "1280-1919", avgFps: prof.fps ?? 55 });

    let prevEnd = 0;
    for (const w of wins) {
      const { spec } = w;
      const touched = spec.secs > 0 || w.end > w.start;
      const attempts = spec.wrong + (spec.solved ? 1 : 0);
      if (!touched || (spec.secs === 0 && !spec.open && prof.status !== "timeout")) {
        states.push({ puzzleId: w.id, attempts: 0, wrongAttempts: 0, hintsUsed: 0, solvedAt: null, lastAnswerAt: null });
        continue;
      }
      // Interazioni con oggetti durante lo spostamento
      const walk = w.start - prevEnd;
      const nObj = rint(1, 2);
      for (let k = 0; k < nObj && walk > 4000; k++) {
        ev(prevEnd + (walk * (k + 1)) / (nObj + 2), "object_interact",
          { objectId: OBJECTS[rint(0, OBJECTS.length - 1)], durationMs: rint(800, 4500) });
      }
      ev(w.start, "puzzle_open", {}, w.id);
      const span = w.end - w.start;
      let lastAnswerT = 0;
      for (let i = 0; i < attempts; i++) {
        const tAns = w.start + 3000 + ((span - 6000) * (i + 1)) / attempts - rint(0, 800);
        const correct = spec.solved && i === attempts - 1;
        ev(tAns - rint(1200, 2500), "answer_change", { changes: rint(1, 6) }, w.id);
        ev(tAns, "answer_submit", { attempt: i + 1, msSinceOpen: Math.round(tAns - w.start), correct }, w.id);
        answers.push({ puzzleId: w.id, attempt: i + 1, correct, createdAt: at(Math.round(tAns)) });
        lastAnswerT = Math.round(tAns);
      }
      for (let h = 1; h <= spec.hints; h++) {
        const tHint = Math.round(w.start + 2000 + ((span - 6000) * h) / (spec.hints + 2));
        ev(tHint, "hint_request", { hintNumber: h }, w.id);
        hintUses.push({ puzzleId: w.id, hintNumber: h, createdAt: at(tHint) });
      }
      if (spec.solved) {
        states.push({
          puzzleId: w.id, attempts, wrongAttempts: spec.wrong, hintsUsed: spec.hints,
          solvedAt: at(lastAnswerT), lastAnswerAt: at(lastAnswerT),
        });
      } else {
        states.push({
          puzzleId: w.id, attempts, wrongAttempts: spec.wrong, hintsUsed: spec.hints,
          solvedAt: null, lastAnswerAt: attempts > 0 ? at(lastAnswerT) : null,
        });
      }
      if (prof.paste && w.id === "p4") {
        ev(w.start + 8000, "paste", { field: "numeric-text", chars: 2 }, w.id);
      }
      if (!spec.open) ev(w.end - 500, "puzzle_close", {}, w.id);
      prevEnd = w.end;
    }

    // Campioni di posizione ogni 2 s solo per un tratto della partita.
    const maxSamples = Math.max(0, Math.floor(totalMs / 2000) - 2);
    const nSamples = Math.min(maxSamples, rint(60, 150));
    const firstSample = rint(1, Math.max(1, maxSamples - nSamples + 1)) * 2000;
    let x = rng() * 6 - 3;
    let z = rng() * 6 - 3;
    for (let s = 0; s < nSamples; s++) {
      x = Math.max(-5, Math.min(5, x + (rng() - 0.5) * 1.4));
      z = Math.max(-5, Math.min(5, z + (rng() - 0.5) * 1.4));
      ev(firstSample + s * 2000, "position_sample", { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
    }

    // Perdite di focus
    for (let f = 0; f < (prof.focusLosses ?? 0); f++) {
      const msAway = rint(3000, 20000);
      const tLost = rint(Math.round(totalMs * 0.1), Math.round(totalMs * 0.8) - msAway);
      ev(tLost, "focus_lost");
      ev(tLost + msAway, "focus_gained", { msAway });
    }

    if (prof.status !== "playing") {
      const allSolved = prof.puzzles.every((p) => p.solved);
      const reason = prof.status === "timeout" ? "timeout" : allSolved ? "solved" : "exit";
      ev(totalMs, "room_exit", { reason });
    }

    const session = await prisma.session.create({
      data: {
        candidateId: candidate.id,
        roomId: ROOM_ID,
        consentVersion: CONSENT_VERSION,
        consentedAt: new Date(startedAt.getTime() - rint(20, 90) * 1000),
        startedAt,
        finishedAt,
        endReason: prof.status === "playing" ? null : prof.status,
      },
    });
    const sid = session.id;
    await prisma.puzzleState.createMany({ data: states.map((s) => ({ ...s, sessionId: sid })) });
    await prisma.answer.createMany({ data: answers.map((a) => ({ ...a, sessionId: sid })) });
    await prisma.hintUse.createMany({ data: hintUses.map((h) => ({ ...h, sessionId: sid })) });
    events.sort((a, b) => a.t - b.t);
    await prisma.event.createMany({
      data: events.map((e) => ({
        sessionId: sid,
        eventId: crypto.randomUUID(),
        t: e.t,
        type: e.type,
        roomId: ROOM_ID,
        puzzleId: e.puzzleId ?? null,
        data: JSON.stringify(e.data),
        receivedAt: at(e.t),
      })),
    });
    const solvedCount = states.filter((s) => s.solvedAt).length;
    console.log(`${prof.name}: ${prof.status}, ${solvedCount}/5, ${events.length} eventi`);
  }

  await seedMoreDemo(rng);
}

main().finally(() => prisma.$disconnect());
