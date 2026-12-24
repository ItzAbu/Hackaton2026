import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Answer, ApiError as ApiErrorT, Puzzle, Room } from "../../../types/api";
import type { GameApi } from "../../gameApi";
import type { mockSecrets as SecretsT } from "../mockCatalog";
import type { elettricistaCatalog as CatalogT } from "./catalog";

const T = "demo-elettricista";
const VERSION = "2026-12-17";

let api: GameApi;
let ApiError: typeof ApiErrorT;
let catalog: typeof CatalogT;
let secrets: typeof SecretsT;
let pick: (typeof import("../mockApi"))["pickPuzzles"];
beforeEach(async () => {
  vi.spyOn(console, "debug").mockImplementation(() => {});
  vi.resetModules();
  const m = await import("../mockApi");
  api = m.mockApi;
  pick = m.pickPuzzles;
  ApiError = (await import("../../../types/api")).ApiError;
  catalog = (await import("./catalog")).elettricistaCatalog;
  secrets = (await import("../mockCatalog")).mockSecrets;
});

const isPractical = (p: { data: unknown }) => !!(p.data as { view?: string }).view;
const isNetwork = (p: { type: string }) => p.type === "network";

/** una risposta sbagliata sicuramente per il tipo di enigma */
function wrongFor(p: Puzzle): Answer {
  const sol = secrets[p.id].solutionFor();
  if ("optionId" in sol) {
    const other = (p.data as { options: { id: string }[] }).options.find((o) => o.id !== sol.optionId)!;
    return { optionId: other.id };
  }
  if ("value" in sol) return { value: sol.value + 1 };
  if ("order" in sol) return { order: [...sol.order].reverse() };
  if ("pairs" in sol) return { pairs: sol.pairs.map(([l], i, a) => [l, a[(i + 1) % a.length][1]] as [string, string]) };
  if ("links" in sol) return { ...sol, links: sol.links.slice(1) };
  throw new Error("tipo non gestito");
}

describe("catalogo elettricista", () => {
  it("5 stanze come in tabella, pool grandi, tutti senza codice, 2 aiuti", () => {
    expect(catalog.map((r) => [r.id, r.title, r.layout, r.timeLimitSec, r.pick])).toEqual([
      ["el-apprendista", "Apprendista", "cantiere-ingresso", 360, 3],
      ["el-aiuto", "Aiuto elettricista", "cantiere-openspace", 480, 3],
      ["el-qualificato", "Elettricista qualificato", "cantiere-riunioni", 600, 4],
      ["el-specializzato", "Elettricista specializzato", "cantiere-locale-tecnico", 720, 4],
      ["el-responsabile", "Responsabile tecnico", "cantiere-direzione", 840, 4],
    ]);
    const ids = catalog.flatMap((r) => r.pool.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of catalog) {
      expect(r.pool.length).toBeGreaterThanOrEqual(2 * r.pick);
      expect(r.role).toBe("elettricista");
      expect(r.props.filter((p) => p.slot).length).toBe(r.pick);
      expect(r.props.filter((p) => p.type === "door")).toHaveLength(1);
      for (const p of r.pool) {
        expect(p.level).toBe(r.level);
        expect(p.hintsAvailable).toBe(2);
        expect(secrets[p.id].hints).toHaveLength(2);
        expect("code" in p.data).toBe(false);
        expect(p.variants).toBeUndefined();
      }
    }
  });

  it("per stanza: almeno 3 pratiche, 3 teoriche, 1 di logica; view coerente con il tipo", () => {
    const view = { wiring: "match", panel: "choice", multimeter: "numeric", procedure: "sequence" } as const;
    for (const r of catalog) {
      const practical = r.pool.filter(isPractical);
      expect(practical.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.pool.length - practical.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.pool.some((p) => p.skill === "logica"), r.id).toBe(true);
      for (const p of practical) expect(p.type, p.id).toBe(view[(p.data as { view: keyof typeof view }).view]);
    }
    console.log(catalog.map((r) => `${r.id}: pratiche ${r.pool.filter(isPractical).length}, teoriche ${r.pool.filter((p) => !isPractical(p)).length}`).join(" | "));
  });

  it("ogni soluzione passa il check, le risposte sbagliate no", () => {
    for (const r of catalog) {
      for (const p of r.pool) {
        expect(secrets[p.id].check(secrets[p.id].solutionFor()), p.id).toBe(true);
        expect(secrets[p.id].check(wrongFor(p)), p.id).toBe(false);
      }
    }
  });

  it("estrazione: in 200 partite per stanza almeno 1 pratica e 1 teorica, senza doppioni", () => {
    for (const r of catalog) {
      for (let i = 0; i < 200; i++) {
        const picked = pick(r);
        expect(picked).toHaveLength(r.pick);
        expect(picked.some(isPractical), r.id).toBe(true);
        expect(picked.some((p) => !isPractical(p)), r.id).toBe(true);
        expect(new Set(picked.map((p) => p.id)).size).toBe(r.pick);
      }
    }
  });
});

describe("impianto (network)", () => {
  type Solved = { links: { from: string; to: string; material: string }[]; mounted: Record<string, string> };
  const solved = () => secrets["el-1-20"].solutionFor() as Solved, right = () => solved().links;
  const check = (links: Solved["links"], mounted = solved().mounted) => secrets["el-1-20"].check({ links, mounted });

  it("contano i gruppi: interruttore girato e verso dei cavi vanno bene, colori e cavi in più no", () => {
    const turn: Record<string, string> = { "banco.1": "banco.2", "banco.2": "banco.1" };
    expect(check(right().map((l) => ({ from: turn[l.to] ?? l.to, to: turn[l.from] ?? l.from, material: l.material })))).toBe(true);
    expect(check(right().map((l) => ({ ...l, material: "blu" })))).toBe(false);
    expect(check([...right(), { from: "parete.L", to: "soffitto.L", material: "marrone" }])).toBe(false);
    // il pulsante ha gli stessi morsetti ma è il pezzo sbagliato; un pezzo in più è un errore
    expect(check(right(), { ...solved().mounted, banco: "pulsante" })).toBe(false);
    expect(check(right(), { ...solved().mounted, basso: "presa" })).toBe(false);
    expect(check([])).toBe(false);
  });

  it("la prima stanza ha sempre l'impianto, sulla parete di montaggio; collegamenti e pezzi inventati: 400", async () => {
    for (let i = 0; i < 20; i++) expect(pick(catalog[0]).filter(isNetwork)).toHaveLength(1);
    await api.consent(T, VERSION);
    await api.start(T);
    const room = await api.getRoom(T, "el-apprendista");
    const wall = room.scene.props.find((p) => p.type === "install-wall")!;
    expect(["el-1-20", "el-1-22"]).toContain(wall.puzzleId);
    expect(new Set(room.scene.props.flatMap((p) => p.puzzleId ?? [])).size).toBe(3);
    const links = [{ from: "q.L", to: "x.1", material: "blu" }];
    const bad: Answer[] = [{ links, mounted: {} }, { links: [] }, { links: [], mounted: { tetto: "quadro" } }, { links: [], mounted: { basso: "router" } }];
    for (const answer of bad) {
      const err = await api.answer(T, room.id, wall.puzzleId!, answer).then(() => null, (e: unknown) => e);
      expect((err as ApiErrorT).status, JSON.stringify(answer)).toBe(400);
    }
  });
});

describe("mockApi con token demo-elettricista", () => {
  it("getPlay: ruolo elettricista, nessun linguaggio, 5 stanze", async () => {
    const play = await api.getPlay(T);
    expect(play.role).toEqual({ id: "elettricista", title: "Elettricista", usesLanguages: false });
    expect(play.languages).toEqual([]);
    expect(play.rooms.map((r) => r.id)).toEqual(catalog.map((r) => r.id));
    expect(play.rooms.map((r) => r.status)).toEqual(["available", "locked", "locked", "locked", "locked"]);
  });

  it("sviluppatore invariato con altri token", async () => {
    const play = await api.getPlay("demo");
    expect(play.role).toEqual({ id: "sviluppatore", title: "Sviluppatore", usesLanguages: true });
    expect(play.languages).toHaveLength(15);
    expect(play.rooms[0].id).toBe("stagista");
  });

  it("start senza language va bene e la stanza porta role e view", async () => {
    await api.consent(T, VERSION);
    const s = await api.start(T);
    expect(s.currentRoomId).toBe("el-apprendista");
    const room: Room = await api.getRoom(T, "el-apprendista");
    expect(room.role).toBe("elettricista");
    expect(room.scene.layout).toBe("cantiere-ingresso");
    expect(room.puzzles).toHaveLength(3);
    expect(JSON.stringify(room)).not.toContain("solution");
    expect((await api.getPlay(T)).session).toMatchObject({ sessionId: "mock-session" });
  });

  it("devSolve e risposte: tutte le 5 stanze si sbloccano in sequenza", async () => {
    await api.consent(T, VERSION);
    await api.start(T);
    for (const [i, c] of catalog.entries()) {
      const room = await api.getRoom(T, c.id);
      const p0 = room.puzzles[0];
      const bad = await api.answer(T, c.id, p0.id, wrongFor(p0));
      expect(bad.correct).toBe(false);
      await api.devSolve!(T, c.id, p0.id);
      let last;
      for (const p of room.puzzles.slice(1)) last = await api.answer(T, c.id, p.id, secrets[p.id].solutionFor());
      expect(last).toMatchObject({ roomSolved: true, nextRoomId: catalog[i + 1]?.id ?? null });
    }
    const done = await api.finish(T);
    expect(done).toMatchObject({ roomsSolved: 5, roomsTotal: 5, totalPuzzles: 18 });
  }, 60000);

  it("gli aiuti sono 2, il terzo → 409", async () => {
    await api.consent(T, VERSION);
    await api.start(T);
    const room = await api.getRoom(T, "el-apprendista");
    const id = room.puzzles[0].id;
    await api.hint(T, room.id, id);
    await api.hint(T, room.id, id);
    const err = await api.hint(T, room.id, id).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiErrorT).status).toBe(409);
  });
});
