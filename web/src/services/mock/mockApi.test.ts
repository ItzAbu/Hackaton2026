import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError as ApiErrorT, LanguageId, Room } from "../../types/api";
import type { GameApi } from "../gameApi";
import type { mockCatalog as CatalogT, mockSecrets as SecretsT } from "./mockCatalog";

const T = "demo";
const VERSION = "2026-12-17";

// mockApi ha uno stato in memoria condiviso: ogni test carica un modulo nuovo.
let api: GameApi;
let ApiError: typeof ApiErrorT;
let catalog: typeof CatalogT;
let secrets: typeof SecretsT;
let languages: LanguageId[];
async function load() {
  vi.resetModules();
  api = (await import("./mockApi")).mockApi;
  ApiError = (await import("../../types/api")).ApiError;
  const c = await import("./mockCatalog");
  catalog = c.mockCatalog;
  secrets = c.mockSecrets;
  languages = c.LANGUAGES.map((l) => l.id);
}
beforeEach(async () => {
  vi.spyOn(console, "debug").mockImplementation(() => {});
  await load();
});

async function expectApiError(p: Promise<unknown>, status: number, code?: string) {
  const err = await p.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiErrorT).status).toBe(status);
  if (code) expect((err as ApiErrorT).code).toBe(code);
}

async function started(language: LanguageId = "python") {
  await api.consent(T, VERSION);
  return api.start(T, language);
}

async function solveAll(room: Room, language: LanguageId = "python") {
  let last;
  for (const p of room.puzzles) last = await api.answer(T, room.id, p.id, secrets[p.id].solutionFor(language));
  return last!;
}

describe("catalogo", () => {
  it("5 stanze con pool grandi e del livello giusto, id unici", () => {
    expect(catalog.map((r) => r.id)).toEqual(["stagista", "junior-dev", "mid-dev", "senior-dev", "tech-lead"]);
    expect(catalog.map((r) => r.pool.length)).toEqual([9, 9, 11, 11, 12]);
    const ids = catalog.flatMap((r) => r.pool.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of catalog) {
      expect(r.pool.every((p) => p.level === r.level)).toBe(true);
      expect(r.props.filter((p) => p.slot).length).toBe(r.pick);
    }
    for (const id of ids) {
      for (const l of languages) expect(secrets[id].check(secrets[id].solutionFor(l), l)).toBe(true);
    }
  });

  it("15 linguaggi", () => expect(languages).toHaveLength(15));

  it("gli enigmi con varianti le hanno per tutti i 15 linguaggi, con codice e linguaggio giusti", () => {
    const withVariants = catalog.flatMap((r) => r.pool).filter((p) => p.variants);
    expect(withVariants.length).toBeGreaterThanOrEqual(15);
    for (const p of withVariants) {
      expect(Object.keys(p.variants!).sort()).toEqual([...languages].sort());
      for (const l of languages) {
        const v = p.variants![l];
        expect((v.data as { language?: string }).language).toBe(l);
        const code = (v.data as { code?: string[] }).code;
        expect(code?.length, `${p.id}/${l}`).toBeGreaterThan(0);
        expect(secrets[p.id].check(v.solution, l), `${p.id}/${l}`).toBe(true);
        if (p.type === "code-fix") {
          expect((v.data as { expects: string }).expects).toBe("code");
          expect(v.accepted?.length, `${p.id}/${l}`).toBeGreaterThanOrEqual(1);
          expect(secrets[p.id].check({ code: v.accepted![0] }, l), `${p.id}/${l} accepted`).toBe(true);
          expect(secrets[p.id].check({ code: code! }, l), `${p.id}/${l} originale`).toBe(false);
          for (const a of v.accepted!) expect(secrets[p.id].check({ code: a }, l), `${p.id}/${l}`).toBe(true);
        }
      }
    }
  });

  it("ogni stanza ha un pool di almeno 2 volte pick e abbastanza enigmi con codice", () => {
    for (const r of catalog) {
      expect(r.pool.length).toBeGreaterThanOrEqual(2 * r.pick);
      expect(r.pool.filter((p) => "code" in p.data && p.data.code).length).toBeGreaterThanOrEqual(Math.ceil(r.pick / 2));
    }
  });
});

describe("mockApi", () => {
  it("start senza consenso → 403 consent_required", async () => {
    await expectApiError(api.start(T, "python"), 403, "consent_required");
  });

  it("start senza language o con uno sconosciuto → 400 validation_error", async () => {
    await api.consent(T, VERSION);
    await expectApiError(api.start(T, undefined as unknown as LanguageId), 400, "validation_error");
    await expectApiError(api.start(T, "cobol" as LanguageId), 400, "validation_error");
    expect((await api.getPlay(T)).status).toBe("consented");
  });

  it("getPlay elenca i 15 linguaggi e, dopo start, quello scelto", async () => {
    const before = await api.getPlay(T);
    expect(before.languages).toHaveLength(15);
    expect(before.languages[0]).toEqual({ id: "python", name: "Python" });
    expect(before.session).toBeUndefined();
    await started("rust");
    expect((await api.getPlay(T)).session).toMatchObject({ sessionId: "mock-session", language: "rust" });
  });

  it("due partite con linguaggi diversi ricevono il codice nel linguaggio giusto", async () => {
    const codeOf = async (language: LanguageId) => {
      await load();
      await started(language);
      const room = await api.getRoom(T, "stagista");
      expect(JSON.stringify(room)).not.toContain("solution");
      return room.puzzles.map((p) => {
        const d = p.data as { code?: string[]; language?: string };
        return { id: p.id, language: d.language, code: d.code?.join("\n") ?? "" };
      });
    };
    const py = await codeOf("python");
    const rs = await codeOf("rust");
    for (const p of py.filter((x) => x.code)) expect(p.language).toBe("python");
    for (const p of rs.filter((x) => x.code)) expect(p.language).toBe("rust");
    expect(py.some((p) => p.code.includes("print("))).toBe(true);
    expect(rs.some((p) => p.code.includes("fn main()"))).toBe(true);
    expect(rs.every((p) => !p.code.includes("print("))).toBe(true);
  });

  it("la risposta giusta dipende dal linguaggio scelto (code-fix)", async () => {
    await started("go");
    const room = await api.getRoom(T, "stagista");
    const p = room.puzzles.find((x) => x.type === "code-fix");
    if (p) {
      const sol = secrets[p.id].solutionFor("go");
      expect((await api.answer(T, room.id, p.id, sol)).correct).toBe(true);
    }
  });

  it("almeno metà degli enigmi estratti ha del codice", async () => {
    for (let i = 0; i < 10; i++) {
      await load();
      await started("java");
      const room = await api.getRoom(T, "stagista");
      expect(room.puzzles.filter((p) => "code" in p.data && p.data.code).length).toBeGreaterThanOrEqual(2);
    }
  }, 20000);

  it("start restituisce la stanza corrente", async () => {
    expect(await started()).toMatchObject({ sessionId: "mock-session", currentRoomId: "stagista" });
  });

  it("la stanza 2 è locked finché la 1 non è risolta", async () => {
    await started();
    await expectApiError(api.getRoom(T, "junior-dev"), 409, "room_locked");
    const room = await api.getRoom(T, "stagista");
    const res = await solveAll(room);
    expect(res).toMatchObject({ roomSolved: true, nextRoomId: "junior-dev" });
    expect((await api.getPlay(T)).rooms.map((r) => r.status)).toEqual(["solved", "available", "locked", "locked", "locked"]);
    expect((await api.getRoom(T, "junior-dev")).level).toBe(2);
    await expectApiError(api.getRoom(T, "stagista"), 410, "room_closed");
  });

  it("due getRoom della stessa stanza danno gli stessi enigmi, assegnati alle prop", async () => {
    await started();
    const a = await api.getRoom(T, "stagista");
    const b = await api.getRoom(T, "stagista");
    expect(b.puzzles.map((p) => p.id)).toEqual(a.puzzles.map((p) => p.id));
    expect(a.puzzles).toHaveLength(3);
    const assigned = a.scene.props.filter((p) => p.puzzleId).map((p) => p.puzzleId);
    expect(assigned).toEqual(a.puzzles.map((p) => p.id));
    expect(a.scene.props.filter((p) => p.type === "door")).toHaveLength(1);
    expect(JSON.stringify(a)).not.toContain("solution");
  });

  it("due partite pescano dal pool della stanza", async () => {
    for (let i = 0; i < 2; i++) {
      await load();
      await started();
      const room = await api.getRoom(T, "stagista");
      const pool = catalog[0].pool.map((p) => p.id);
      expect(room.puzzles.every((p) => pool.includes(p.id))).toBe(true);
    }
  });

  it("risposta giusta, poi di nuovo → 409", async () => {
    await started();
    const room = await api.getRoom(T, "stagista");
    const id = room.puzzles[0].id;
    const r = await api.answer(T, "stagista", id, secrets[id].solutionFor("python"));
    expect(r).toMatchObject({ correct: true, attempts: 1, roomSolved: false, nextRoomId: null });
    await expectApiError(api.answer(T, "stagista", id, secrets[id].solutionFor("python")), 409, "conflict");
  });

  it("due aiuti, il terzo → 409", async () => {
    await started();
    const id = (await api.getRoom(T, "stagista")).puzzles[0].id;
    expect((await api.hint(T, "stagista", id)).hintNumber).toBe(1);
    expect((await api.hint(T, "stagista", id)).hintsLeft).toBe(0);
    await expectApiError(api.hint(T, "stagista", id), 409, "conflict");
  });

  it("tempo scaduto → timeout, successiva sbloccata, 410 room_closed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await started();
      await api.getRoom(T, "stagista");
      vi.setSystemTime(Date.now() + 361_000);
      await expectApiError(api.getRoom(T, "stagista"), 410, "room_closed");
      expect((await api.getPlay(T)).rooms.map((r) => r.status).slice(0, 2)).toEqual(["timeout", "available"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("eventi con lo stesso id → duplicates", async () => {
    const { sessionId } = await started();
    const ev = { id: "6f1c2a1e-6a43-4a5e-9b52-0d6f8e1b7a10", t: 0, type: "room_enter" as const, roomId: "stagista" };
    expect(await api.sendEvents(T, sessionId, [ev])).toMatchObject({ accepted: 1, duplicates: 0 });
    expect(await api.sendEvents(T, sessionId, [ev])).toMatchObject({ accepted: 0, duplicates: 1 });
  });

  it("finish chiude tutto e riassume", async () => {
    await started();
    await solveAll(await api.getRoom(T, "stagista"));
    const f = await api.finish(T);
    expect(f).toMatchObject({ roomsSolved: 1, roomsTotal: 5, solvedCount: 3, totalPuzzles: 18 });
    await expectApiError(api.getRoom(T, "junior-dev"), 410, "session_closed");
  });
});

describe("devSolve (solo sviluppo)", () => {
  it("risolve l'enigma contando un tentativo", async () => {
    await started();
    const room = await api.getRoom(T, "stagista");
    const id = room.puzzles[0].id;
    const r = await api.devSolve!(T, "stagista", id);
    expect(r).toMatchObject({ correct: true, attempts: 1, puzzleSolved: true, solvedCount: 1, roomSolved: false, nextRoomId: null });
    await expectApiError(api.devSolve!(T, "stagista", id), 409, "conflict");
  });

  it("con tutti risolti la stanza è risolta e la successiva sbloccata", async () => {
    await started();
    const room = await api.getRoom(T, "stagista");
    let last;
    for (const p of room.puzzles) last = await api.devSolve!(T, "stagista", p.id);
    expect(last).toMatchObject({ roomSolved: true, nextRoomId: "junior-dev" });
    expect((await api.getPlay(T)).rooms.map((x) => x.status).slice(0, 2)).toEqual(["solved", "available"]);
  });

  it("stanza bloccata → 409 room_locked", async () => {
    await started();
    await expectApiError(api.devSolve!(T, "junior-dev", "jd-01"), 409, "room_locked");
  });

  it("httpApi non espone devSolve", async () => {
    const { httpApi } = await import("../httpApi");
    expect(httpApi.devSolve).toBeUndefined();
  });
});

describe("pausa", () => {
  const withDate = async (f: () => Promise<void>) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try { await f(); } finally { vi.useRealTimers(); }
  };

  it("in pausa il cronometro è fermo e riprende dopo resume", () => withDate(async () => {
    await started();
    const r0 = await api.getRoom(T, "stagista");
    expect(r0).toMatchObject({ paused: false, pauseLeftSec: 300 });
    vi.setSystemTime(Date.now() + 10_000);
    const p = await api.pause(T, "stagista");
    expect(p.remainingSec).toBe(r0.timeLimitSec - 10);
    vi.setSystemTime(Date.now() + 100_000);
    const paused = await api.getRoom(T, "stagista");
    expect(paused).toMatchObject({ paused: true, remainingSec: r0.timeLimitSec - 10, pauseLeftSec: 200 });
    expect(await api.resume(T, "stagista")).toEqual({ remainingSec: r0.timeLimitSec - 10, pauseLeftSec: 200 });
    vi.setSystemTime(Date.now() + 5_000);
    expect(await api.getRoom(T, "stagista")).toMatchObject({ paused: false, remainingSec: r0.timeLimitSec - 15 });
  }));

  it("answers e hint in pausa → 409 conflict", async () => {
    await started();
    const id = (await api.getRoom(T, "stagista")).puzzles[0].id;
    await api.pause(T, "stagista");
    await expectApiError(api.answer(T, "stagista", id, secrets[id].solutionFor("python")), 409, "conflict");
    await expectApiError(api.hint(T, "stagista", id), 409, "conflict");
    await api.resume(T, "stagista");
    expect((await api.answer(T, "stagista", id, secrets[id].solutionFor("python"))).correct).toBe(true);
  });

  it("resume senza pausa → 409; doppia pausa → 409", async () => {
    await started();
    await api.getRoom(T, "stagista");
    await expectApiError(api.resume(T, "stagista"), 409, "conflict");
    await api.pause(T, "stagista");
    await expectApiError(api.pause(T, "stagista"), 409, "conflict");
  });

  it("budget di 300 s esaurito: ripresa da sola, il tempo di pausa conta solo fino al budget, pause → 409", () => withDate(async () => {
    await started();
    const r0 = await api.getRoom(T, "stagista");
    await api.pause(T, "stagista");
    vi.setSystemTime(Date.now() + 400_000);
    const r = await api.getRoom(T, "stagista");
    expect(r).toMatchObject({ paused: false, pauseLeftSec: 0, remainingSec: r0.timeLimitSec - 100 });
    await expectApiError(api.pause(T, "stagista"), 409, "conflict");
    await expectApiError(api.resume(T, "stagista"), 409, "conflict");
  }));

  it("pause su stanza bloccata → 409 room_locked", async () => {
    await started();
    await expectApiError(api.pause(T, "junior-dev"), 409, "room_locked");
  });
});

describe("codice libero (code-fix)", () => {
  /** apre la stanza stagista finché contiene st-04 (estrazione casuale) */
  async function withFix() {
    for (let i = 0; i < 40; i++) {
      await load();
      await started("python");
      const room = await api.getRoom(T, "stagista");
      const p = room.puzzles.find((x) => x.id === "st-04");
      if (p) return { room, code: (p.data as { code: string[] }).code };
    }
    throw new Error("st-04 mai estratto");
  }
  const fixed = (code: string[]) => code.map((l) => l.replace("totale + sconto", "totale - sconto"));

  it("data.expects è code e la soluzione è accettata", async () => {
    const { room, code } = await withFix();
    expect((room.puzzles.find((x) => x.id === "st-04")!.data as { expects: string }).expects).toBe("code");
    expect((await api.answer(T, "stagista", "st-04", { code: fixed(code) })).correct).toBe(true);
  }, 30000);

  it("codice originale non modificato → sbagliato", async () => {
    const { code } = await withFix();
    expect(await api.answer(T, "stagista", "st-04", { code })).toMatchObject({ correct: false, attempts: 1 });
  }, 30000);

  it("spazi, righe vuote e ; diversi → corretto", async () => {
    const { code } = await withFix();
    const messy = ["", ...fixed(code).map((l) => `   ${l.replace("totale - sconto", "totale  -   sconto")};  `), ""];
    expect((await api.answer(T, "stagista", "st-04", { code: messy })).correct).toBe(true);
  }, 30000);

  it("il vecchio formato {line, text} resta accettato", async () => {
    await withFix();
    expect((await api.answer(T, "stagista", "st-04", { line: 3, text: "print(totale - sconto)" })).correct).toBe(true);
  }, 30000);

  it("varianti equivalenti (i++ / i += 1 / i = i + 1, < / <= n - 1) → corretto", () => {
    const v = catalog[1].pool.find((p) => p.id === "jd-03")!.variants!.javascript;
    expect(v.accepted!.length).toBeGreaterThanOrEqual(4);
    const orig = (v.data as { code: string[] }).code;
    for (const alt of ["for (let i = 0; i < nums.length; i += 1) {", "for (let i = 0; i < nums.length; i = i + 1) {", "for (let i = 0; i <= nums.length - 1; i++) {"]) {
      const code = orig.map((l) => (l.trim().startsWith("for (let i") ? alt : l));
      expect(secrets["jd-03"].check({ code }, "javascript"), alt).toBe(true);
    }
    expect(secrets["jd-03"].check({ code: orig }, "javascript")).toBe(false);
  });

  it("oltre 200 righe o 10 KB → 400 validation_error, senza contare il tentativo", async () => {
    const { code } = await withFix();
    await expectApiError(api.answer(T, "stagista", "st-04", { code: Array(201).fill("x") }), 400, "validation_error");
    await expectApiError(api.answer(T, "stagista", "st-04", { code: ["x".repeat(10 * 1024 + 1)] }), 400, "validation_error");
    await expectApiError(api.answer(T, "stagista", "st-04", { code: "no" as unknown as string[] }), 400, "validation_error");
    expect((await api.answer(T, "stagista", "st-04", { code })).attempts).toBe(1);
  }, 30000);
});

describe("enigmi di logica", () => {
  const logic = (r: { pool: { skill: string; id: string }[] }) => r.pool.filter((p) => p.skill === "logica" && p.id.startsWith("lg-"));

  it("ogni stanza ha almeno 3 enigmi di logica senza codice del suo livello", () => {
    for (const r of catalog) {
      const l = logic(r);
      expect(l.length, r.id).toBeGreaterThanOrEqual(3);
      for (const p of r.pool.filter((x) => x.id.startsWith("lg-"))) {
        expect(p.level).toBe(r.level);
        expect(p.variants).toBeUndefined();
        expect("code" in p.data && p.data.code).toBeFalsy();
        expect(secrets[p.id].hints).toHaveLength(2);
      }
    }
  });

  it("la soluzione passa il check e una risposta sbagliata no; dati coerenti con la soluzione", () => {
    for (const r of catalog) {
      for (const p of r.pool.filter((x) => x.id.startsWith("lg-"))) {
        const sol = secrets[p.id].solutionFor();
        expect(secrets[p.id].check(sol), p.id).toBe(true);
        const d = p.data as { options?: { id: string }[]; items?: { id: string }[]; left?: { id: string }[]; right?: { id: string }[] };
        if (p.type === "choice") {
          const ids = d.options!.map((o) => o.id);
          expect(new Set(ids).size).toBe(ids.length);
          expect(ids).toContain((sol as { optionId: string }).optionId);
          const wrong = ids.filter((id) => id !== (sol as { optionId: string }).optionId);
          for (const w of wrong) expect(secrets[p.id].check({ optionId: w }), `${p.id}/${w}`).toBe(false);
        } else if (p.type === "numeric") {
          expect(secrets[p.id].check({ value: (sol as { value: number }).value + 1 }), p.id).toBe(false);
        } else if (p.type === "sequence") {
          const order = (sol as { order: string[] }).order;
          expect([...order].sort()).toEqual(d.items!.map((i) => i.id).sort());
          expect(secrets[p.id].check({ order: [...order].reverse() }), p.id).toBe(false);
          expect(d.items!.map((i) => i.id)).not.toEqual(order);
        } else if (p.type === "match") {
          const pairs = (sol as { pairs: [string, string][] }).pairs;
          expect(pairs.map(([l]) => l).sort()).toEqual(d.left!.map((i) => i.id).sort());
          expect(pairs.map(([, rr]) => rr).sort()).toEqual(d.right!.map((i) => i.id).sort());
          const swapped = pairs.map(([l], i) => [l, pairs[(i + 1) % pairs.length][1]] as [string, string]);
          expect(secrets[p.id].check({ pairs: swapped }), p.id).toBe(false);
        }
      }
    }
  });

  it("200 estrazioni per stanza: almeno un enigma di logica e almeno metà con codice", async () => {
    const { pickPuzzles } = await import("./mockApi");
    for (const r of catalog) {
      const seen = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const got = pickPuzzles(r, languages[i % languages.length]);
        expect(got).toHaveLength(r.pick);
        expect(new Set(got.map((p) => p.id)).size).toBe(r.pick);
        expect(got.some((p) => p.skill === "logica"), r.id).toBe(true);
        expect(got.filter((p) => "code" in p.data && p.data.code).length, r.id).toBeGreaterThanOrEqual(Math.ceil(r.pick / 2));
        got.forEach((p) => seen.add(p.id));
      }
      expect(seen.size, r.id).toBeGreaterThan(r.pick + 2);
    }
  });
});

describe("richieste del candidato", () => {
  it("servono consenso e, per la revisione, la prova conclusa; una sola aperta per tipo", async () => {
    await expectApiError(api.request(T, "deletion"), 403, "consent_required");
    await started();
    await expectApiError(api.request(T, "review"), 409, "conflict");
    await api.finish(T);
    const { request } = await api.request(T, "review");
    expect(request).toMatchObject({ kind: "review", status: "open", closedAt: null });
    expect(await api.request(T, "review")).toEqual({ request });
    expect((await api.requests(T)).requests).toEqual([request]);
  });
});

describe("report di fine demo", () => {
  const D = "demo-elettricista-pubblica";
  it("solo per la demo del sito, a partita conclusa, con conti che tornano", async () => {
    await api.consent(D, VERSION);
    await api.start(D);
    const room = await api.getRoom(D, (await api.getPlay(D)).rooms[0].id);
    await api.hint(D, room.id, room.puzzles[0].id);
    for (const p of room.puzzles) await api.devSolve!(D, room.id, p.id);
    await expectApiError(api.report(D), 404, "not_found");
    await api.finish(D);
    const r = await api.report(D);
    expect(r.rooms.map((x) => x.status)).toEqual(["solved", "available", "locked", "locked", "locked"]);
    expect(r.score.total).toBe(room.puzzles.length * 100 - 20);
    expect(r.score.bySkill.reduce((n, s) => n + s.score, 0)).toBe(r.score.total);
    expect(r.puzzles.every((p) => p.solvedAt && p.roomId === room.id)).toBe(true);
    await expectApiError(api.report("demo-elettricista"), 404, "not_found");
  });
});
