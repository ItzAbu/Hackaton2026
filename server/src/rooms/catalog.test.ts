import { describe, expect, it } from "vitest";
import {
  LANGUAGES, ROLES, ROLE_ROOM_IDS, checkAnswer, getHints, getRoom, isLanguage, isRoleId, pickPuzzleIds, puzzleMeta, roleOfRoom, roleRoomIds,
  roomSummaryBase, toPublicRoom,
} from "./catalog.js";
import { solvedAnswer } from "./network/check.js";
import { ALL_ROOMS, PUZZLES_BY_ID } from "./registry.js";
import type { LanguageId, Puzzle, Solution } from "./types.js";

// generatore con seme (mulberry32) per test ripetibili
function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const langs = LANGUAGES.map((l) => l.id);
const solutionOf = (p: Puzzle, lang: LanguageId): Solution => p.variants?.[lang].solution ?? p.solution;
const answerOf = (p: Puzzle, lang: LanguageId): unknown => {
  const s = solutionOf(p, lang) as any;
  if ("tolerance" in s) return { value: s.value };
  if ("nets" in s) return solvedAnswer(s);
  if ("example" in s) return s.example;
  if ("text" in s || "line" in s) return { line: s.line, text: s.text };
  return s;
};
const wrongOf = (p: Puzzle, lang: LanguageId): unknown => {
  const s = solutionOf(p, lang) as any;
  if ("nets" in s) return { ...solvedAnswer(s), links: solvedAnswer(s).links.slice(1) };
  if ("example" in s) return { ...s.example, links: s.example.links.slice(1) };
  if ("optionId" in s) return { optionId: s.optionId === "a" ? "b" : "a" };
  if ("code" in s) return { code: [...p.variants![lang].data.code as string[]] }; // codice originale, non corretto
  if ("order" in s) return { order: [...s.order].reverse() };
  if ("value" in s) return { value: s.value + 1 };
  if ("pairs" in s) return { pairs: s.pairs.map(([l]: string[]) => [l, s.pairs[0][1]]) };
  return { line: 9999 };
};

describe("catalogo", () => {
  it("5 stanze del ruolo in ordine di livello, dev-1 solo legacy", () => {
    expect(ROLE_ROOM_IDS).toEqual(["stagista", "junior-dev", "mid-dev", "senior-dev", "tech-lead"]);
    expect(getRoom("dev-1")?.legacy).toBe(true);
    expect(ROLE_ROOM_IDS).not.toContain("dev-1");
    expect(getRoom("nope")).toBeUndefined();
    expect(roomSummaryBase(getRoom("mid-dev")!)).toMatchObject({ id: "mid-dev", level: 3, layout: "sala-riunioni", puzzleCount: 4 });
  });

  it("id degli enigmi unici in tutto il catalogo", () => {
    const ids = ALL_ROOMS.flatMap((r) => r.puzzles.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(PUZZLES_BY_ID.size).toBe(ids.length);
  });

  it("isLanguage e 15 linguaggi", () => {
    expect(LANGUAGES).toHaveLength(15);
    expect(isLanguage("python")).toBe(true);
    expect(isLanguage("cobol")).toBe(false);
    expect(isLanguage(3)).toBe(false);
  });

  it("pool abbastanza grandi per i pick", () => {
    for (const id of ROLE_ROOM_IDS) {
      const r = getRoom(id)!;
      expect(r.puzzles.length).toBeGreaterThan(r.pick!);
    }
  });
});

describe("checkAnswer", () => {
  for (const p of PUZZLES_BY_ID.values()) {
    const ls = p.variants ? langs : (["python"] as LanguageId[]);
    it(`${p.id}: soluzione giusta passa, sbagliata no`, () => {
      for (const l of ls) {
        expect(checkAnswer(p.id, answerOf(p, l), l), `${p.id}/${l} giusta`).toBe(true);
        expect(checkAnswer(p.id, wrongOf(p, l), l), `${p.id}/${l} sbagliata`).toBe(false);
      }
    });
  }

  it("formato non valido o enigma sconosciuto", () => {
    expect(checkAnswer("st-01", { value: 1 }, "python")).toBe(false);
    expect(checkAnswer("st-01", { optionId: "b", extra: 1 }, "python")).toBe(false);
    expect(checkAnswer("st-02", { value: "18" }, "python")).toBe(false);
    expect(checkAnswer("nope", { optionId: "a" })).toBe(false);
    expect(checkAnswer("st-04", { code: "x" }, "python")).toBe(false);
  });

  it("codice: limiti di righe e dimensione", () => {
    const good = (PUZZLES_BY_ID.get("st-04")!.variants!.python.solution as any).code as string[];
    expect(checkAnswer("st-04", { code: good }, "python")).toBe(true);
    expect(checkAnswer("st-04", { code: [...good, ...Array(200).fill("x")] }, "python")).toBe(false);
    expect(checkAnswer("st-04", { code: ["x".repeat(11 * 1024)] }, "python")).toBe(false);
  });

  it("vecchio formato { line, text } per il code-fix", () => {
    const v = PUZZLES_BY_ID.get("st-04")!.variants!.python;
    const line = v.lineCheck!.line;
    expect(checkAnswer("st-04", { line, text: "print(totale - sconto)" }, "python")).toBe(true);
    expect(checkAnswer("st-04", { line, text: "print(totale + sconto)" }, "python")).toBe(false);
    expect(checkAnswer("st-04", { line: line + 1, text: "print(totale - sconto)" }, "python")).toBe(false);
    expect(checkAnswer("st-04", { line }, "python")).toBe(false);
  });

  it("Python: indentazione sbagliata rifiutata, 2 spazi invece di 4 accettati", () => {
    for (const id of ["jd-03", "md-04", "sd-03", "tl-02", "st-04"]) {
      const v = PUZZLES_BY_ID.get(id)!.variants!.python;
      const good = v.accepted![0];
      expect(checkAnswer(id, { code: good }, "python")).toBe(true);
      const indented = good.findIndex((l) => /^\s+\S/.test(l));
      if (indented >= 0) {
        // tolgo il rientro a una riga rientrata
        const bad = good.map((l, i) => (i === indented ? l.trimStart() : l));
        expect(checkAnswer(id, { code: bad }, "python"), `${id} senza rientro`).toBe(false);
        // riga di livello 0 che segue un blocco rientrata per sbaglio (entra nel blocco): rifiutata
        const out = good.findIndex((l, i) => i > 0 && /^\S/.test(l) && /^\s+\S/.test(good[i - 1]));
        if (out >= 0) {
          const bad2 = good.map((l, i) => (i === out ? "    " + l : l));
          expect(checkAnswer(id, { code: bad2 }, "python"), `${id} rientro in più`).toBe(false);
        }
        // rientro a 2 spazi coerente: accettato
        const two = good.map((l) => l.replace(/^( {4})+/, (m) => " ".repeat(m.length / 2)));
        expect(checkAnswer(id, { code: two }, "python"), `${id} 2 spazi`).toBe(true);
      }
    }
  });

  it("altri linguaggi: l'indentazione non conta, spazi e punto e virgola sì tolleranti", () => {
    const v = PUZZLES_BY_ID.get("md-04")!.variants!.javascript;
    const flat = v.accepted![0].map((l) => l.trimStart());
    expect(checkAnswer("md-04", { code: flat }, "javascript")).toBe(true);
  });
});

describe("pickPuzzleIds", () => {
  it("rispetta pick, pool, unicità e le regole (metà con codice, almeno uno di logica)", () => {
    for (const roomId of ROLE_ROOM_IDS) {
      const room = getRoom(roomId)!;
      const poolIds = new Set(room.puzzles.map((p) => p.id));
      for (let seed = 1; seed <= 200; seed++) {
        const ids = pickPuzzleIds(roomId, seeded(seed));
        expect(ids).toHaveLength(room.pick!);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(poolIds.has(id)).toBe(true);
        const ps = ids.map((i) => PUZZLES_BY_ID.get(i)!);
        expect(ps.filter((p) => Array.isArray(p.data.code)).length).toBeGreaterThanOrEqual(Math.ceil(room.pick! / 2));
        expect(ps.some((p) => p.skill === "logica")).toBe(true);
      }
    }
  });

  it("stesso seme = stessa estrazione; semi diversi variano", () => {
    expect(pickPuzzleIds("junior-dev", seeded(7))).toEqual(pickPuzzleIds("junior-dev", seeded(7)));
    const all = new Set(Array.from({ length: 30 }, (_, i) => pickPuzzleIds("junior-dev", seeded(i)).join()));
    expect(all.size).toBeGreaterThan(5);
  });

  it("dev-1: tutti gli enigmi; stanza sconosciuta: errore", () => {
    expect(pickPuzzleIds("dev-1", Math.random)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(() => pickPuzzleIds("nope", Math.random)).toThrow();
  });
});

describe("toPublicRoom", () => {
  const opts = (ids: string[], language: string, solved: string[] = []) => ({
    puzzleIds: ids, language, remainingSec: 100, paused: false, pauseLeftSec: 300,
    states: ids.map((id) => ({ puzzleId: id, attempts: solved.includes(id) ? 1 : 0, hintsUsed: 0, solvedAt: solved.includes(id) ? new Date() : null })),
  });

  it("mai solution/accepted/hints/lineCheck nel JSON, per ogni stanza e linguaggio", () => {
    for (const roomId of ROLE_ROOM_IDS) {
      for (const l of langs) {
        const room = getRoom(roomId)!;
        const json = JSON.stringify(toPublicRoom(room, opts(pickPuzzleIds(roomId, seeded(3)), l)));
        for (const key of ["solution", "accepted", "hints\"", "lineCheck", "variants", "expectedSec", "points", "slot"]) {
          expect(json, `${roomId}/${l} contiene ${key}`).not.toContain(`"${key.replace('"', "")}"`);
        }
      }
    }
    const legacy = JSON.stringify(toPublicRoom(getRoom("dev-1")!, opts(["p1", "p2", "p3", "p4", "p5"], "python")));
    expect(legacy).not.toContain("solution");
  });

  it("solo gli enigmi scelti, variante del linguaggio, slot assegnati in modo deterministico", () => {
    const room = getRoom("mid-dev")!;
    const ids = pickPuzzleIds("mid-dev", seeded(11));
    const a = toPublicRoom(room, opts(ids, "go"));
    const b = toPublicRoom(room, opts(ids, "go"));
    expect(a).toEqual(b);
    expect(a.puzzles.map((p) => p.id)).toEqual(ids);
    expect(a.level).toBe(3);
    expect(a.scene.layout).toBe("sala-riunioni");
    const slots = a.scene.props.filter((p) => "puzzleId" in p).map((p) => (p as any).puzzleId);
    expect(slots).toEqual(ids);
    for (const p of a.puzzles) {
      const lang = (p.data as any).language;
      if (lang) expect(lang).toBe("go");
    }
    const py = toPublicRoom(room, opts(ids, "python"));
    const withCode = a.puzzles.findIndex((p) => (p.data as any).language);
    if (withCode >= 0) expect(JSON.stringify(a.puzzles[withCode].data)).not.toEqual(JSON.stringify(py.puzzles[withCode].data));
    // linguaggio sconosciuto -> python
    expect(toPublicRoom(room, opts(ids, "cobol")).puzzles).toEqual(py.puzzles);
  });

  it("prop con soli campi pubblici e porta bloccata finché non sono risolti tutti", () => {
    const room = getRoom("stagista")!;
    const ids = pickPuzzleIds("stagista", seeded(5));
    const allowed = new Set(["id", "type", "position", "rotationY", "label", "puzzleId", "locked"]);
    const door = (r: ReturnType<typeof toPublicRoom>) => r.scene.props.find((p) => p.type === "door")!;
    const partial = toPublicRoom(room, opts(ids, "python", ids.slice(1)));
    expect(door(partial).locked).toBe(true);
    const done = toPublicRoom(room, opts(ids, "python", ids));
    expect(door(done).locked).toBe(false);
    for (const p of done.scene.props) for (const k of Object.keys(p)) expect(allowed.has(k)).toBe(true);
    expect(done.puzzles.every((p) => p.solved)).toBe(true);
    expect(done).toMatchObject({ paused: false, pauseLeftSec: 300, remainingSec: 100 });
  });
});

describe("hint e meta", () => {
  it("getHints e puzzleMeta", () => {
    expect(getHints("st-01")).toHaveLength(2);
    expect(getHints("nope")).toEqual([]);
    expect(puzzleMeta("md-07")).toMatchObject({ roomId: "mid-dev", level: 3, skill: "git", type: "match", title: "I comandi git" });
    expect(puzzleMeta("nope")).toBeUndefined();
  });
});

describe("ruolo elettricista", () => {
  const EL = roleRoomIds("elettricista");

  it("ruoli, 5 stanze in ordine di livello, roleOfRoom", () => {
    expect(ROLES.elettricista).toEqual({ id: "elettricista", title: "Elettricista", usesLanguages: false });
    expect(ROLES.sviluppatore.usesLanguages).toBe(true);
    expect(isRoleId("elettricista")).toBe(true);
    expect(isRoleId("cuoco")).toBe(false);
    expect(EL).toEqual(["el-apprendista", "el-aiuto", "el-qualificato", "el-specializzato", "el-responsabile"]);
    expect(roleRoomIds("sviluppatore")).toEqual(ROLE_ROOM_IDS);
    expect(roleRoomIds("cuoco")).toEqual([]);
    expect(roleOfRoom("el-aiuto")).toBe("elettricista");
    expect(roleOfRoom("dev-1")).toBe("sviluppatore");
    expect(roleOfRoom("nope")).toBeUndefined();
    for (const id of EL) expect(getRoom(id)!.scene.layout).toMatch(/^cantiere-/);
  });

  it("estrazione: almeno 1 pratica e 1 teorica, pick rispettato", () => {
    for (const roomId of EL) {
      const room = getRoom(roomId)!;
      for (let seed = 1; seed <= 200; seed++) {
        const ids = pickPuzzleIds(roomId, seeded(seed));
        expect(ids).toHaveLength(room.pick!);
        expect(new Set(ids).size).toBe(ids.length);
        const ps = ids.map((i) => PUZZLES_BY_ID.get(i)!);
        expect(ps.some((p) => p.data.view !== undefined)).toBe(true);
        expect(ps.some((p) => p.data.view === undefined)).toBe(true);
      }
    }
  });

  it("stanza pubblica: view presente, nessuna soluzione o aiuto", () => {
    for (const roomId of EL) {
      const room = getRoom(roomId)!;
      const pub = toPublicRoom(room, {
        puzzleIds: pickPuzzleIds(roomId, seeded(5)), language: null, remainingSec: 100, paused: false, pauseLeftSec: 0, states: [],
      });
      const json = JSON.stringify(pub);
      for (const key of ["solution", "accepted", "hints", "variants", "expectedSec", "points", "slot", "tolerance"]) {
        expect(json, `${roomId} contiene ${key}`).not.toContain(`"${key}"`);
      }
      expect(pub.puzzles.some((p) => (p.data as any).view)).toBe(true);
      expect(pub.role).toBe("elettricista");
      for (const p of room.puzzles) expect(getHints(p.id)).toHaveLength(2);
    }
  });
});

describe("id e ordine mostrato non rivelano la soluzione", () => {
  const roleRooms = ALL_ROOMS.filter((r) => !r.legacy);
  const all = roleRooms.flatMap((r) => r.puzzles);
  /** quello che riceve il client, passando da toPublicRoom */
  const publicData = (p: Puzzle): any => {
    const room = roleRooms.find((r) => r.puzzles.includes(p))!;
    const pub = toPublicRoom(room, { puzzleIds: [p.id], language: null, remainingSec: 1, paused: false, pauseLeftSec: 0, states: [] });
    for (const key of ["solution", "accepted", "lineCheck", "variants"]) expect(JSON.stringify(pub)).not.toContain(`"${key}"`);
    return pub.puzzles[0].data;
  };
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

  for (const p of all.filter((x) => x.type === "sequence")) {
    it(`${p.id}: né l'ordine mostrato né gli id danno la sequenza`, () => {
      const shown = ids(publicData(p).items);
      expect(checkAnswer(p.id, { order: shown })).toBe(false);
      expect(checkAnswer(p.id, { order: [...shown].sort() })).toBe(false);
      expect(checkAnswer(p.id, p.solution)).toBe(true);
    });
  }

  for (const p of all.filter((x) => x.type === "match")) {
    it(`${p.id}: né le righe affiancate né gli id danno le coppie`, () => {
      const { left, right } = publicData(p);
      const zip = (l: string[], r: string[]) => ({ pairs: l.map((id, i) => [id, r[i]]) });
      expect(checkAnswer(p.id, zip(ids(left), ids(right)))).toBe(false);
      expect(checkAnswer(p.id, zip(ids(left).sort(), ids(right).sort()))).toBe(false);
      expect(checkAnswer(p.id, p.solution)).toBe(true);
    });
  }

  it("la soluzione segue i testi giusti dopo il mescolamento", () => {
    const text = (xs: any, id: string) => xs.find((x: any) => x.id === id).text;
    const get = (id: string) => PUZZLES_BY_ID.get(id)! as any;
    const texts = (id: string) => get(id).solution.order.map((x: string) => text(get(id).data.items, x));
    const pairs = (id: string) => Object.fromEntries(get(id).solution.pairs.map(([l, r]: string[]) => [text(get(id).data.left, l), text(get(id).data.right, r)]));
    const right = (id: string) => text(get(id).data.options, get(id).solution.optionId);
    expect(texts("lg-1-3")).toEqual(["Anna", "Bruno", "Carla", "Dario"]);
    expect(texts("el-1-04")[0]).toBe("Togli tensione dall'interruttore del quadro");
    expect(pairs("lg-3-1")).toEqual({ Anna: "Python", Bruno: "Java", Carla: "Go" });
    expect(pairs("el-1-01")).toEqual({ "Filo blu": "Neutro (N)", "Filo giallo-verde": "Protezione di terra (PE)", "Filo marrone": "Fase (L)" });
    expect(right("st-01")).toBe("14");
    expect(right("md-05")).toBe("O(log n)");
    expect(right("el-1-02")).toBe("Magnetotermico 10 A - Luci corridoio");
  });

  it("choice: nessuna posizione è quella giusta in più di metà degli enigmi di un ruolo", () => {
    for (const role of Object.keys(ROLES)) {
      const choices = roleRooms.filter((r) => r.role === role).flatMap((r) => r.puzzles).filter((p) => p.type === "choice");
      const count = [0, 0, 0, 0];
      for (const p of choices) count[(p.data.options as any[]).findIndex((o) => o.id === (p.solution as any).optionId)]++;
      expect(Math.max(...count), `${role}: ${count}`).toBeLessThanOrEqual(choices.length / 2);
    }
  });
});
