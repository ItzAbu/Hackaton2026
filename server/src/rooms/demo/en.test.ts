import { describe, expect, it } from "vitest";
import { CONSENT_TEXT, CONSENT_TEXT_EN } from "../../services/consent.js";
import { LANGUAGES, ROLES, toPublicRoom } from "../catalog.js";
import { ALL_ROOMS } from "../registry.js";
import { englishRoom, hasEnglish, isTranslated, toEnglish } from "./en.js";

// Uguali nelle due lingue: morsetti, sigle, unità, estensioni, formule.
const NEUTRAL = /^(L|N|PE|V|A|Wh|WAN|LAN( \d)?|VPN|\d|\.[a-z]+|Router|Switch|Access point|Gateway|I = P \/ V\.|40 - 15 = 25\.)$/;

/** Tutti i testi che il candidato legge, con il loro posto nei dati. */
function texts(value: unknown, key = ""): string[] {
  if (typeof value === "string") return ["title", "prompt", "text", "label", "unit"].includes(key) ? [value] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => texts(v, Array.isArray(value) ? key : k));
}
/** Stessa forma senza i testi: id, ordine e numero di elementi devono coincidere. */
const shape = (value: unknown) =>
  JSON.stringify(value, (k, v) => (["text", "label", "unit", "code"].includes(k) ? typeof v + (Array.isArray(v) ? v.length : "") : v));

const demo = ALL_ROOMS.filter((r) => hasEnglish(r.game ?? ""));
const view = (room: (typeof demo)[number], language: string) =>
  toPublicRoom(room, { puzzleIds: room.puzzles.map((p) => p.id), language, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 });

describe("inglese delle demo", () => {
  it("ogni testo e ogni aiuto ha la traduzione", () => {
    const rooms = demo.flatMap((r) => [...texts(view(r, "python")), ...r.puzzles.flatMap((p) => p.hints), ROLES[r.role as keyof typeof ROLES].title]);
    expect(rooms.filter((t) => !isTranslated(t) && !NEUTRAL.test(t))).toEqual([]);
  });

  it("stessa forma dei dati in tutti i linguaggi, senza soluzioni e senza cassa nel codice", () => {
    expect(demo.length).toBeGreaterThanOrEqual(4);
    for (const room of demo) {
      for (const { id } of LANGUAGES) {
        const pub = view(room, id);
        const en = englishRoom(pub);
        expect(Object.keys(en.puzzles)).toEqual(pub.puzzles.map((p) => p.id));
        for (const p of pub.puzzles) expect(shape(en.puzzles[p.id]!.data)).toBe(shape(p.data));
        const json = JSON.stringify(en);
        expect(json).not.toContain("cassa");
        for (const key of ["solution", "accepted", "hints", "variants", "tolerance", "points"]) expect(json).not.toContain(`"${key}"`);
        for (const p of room.puzzles) for (const h of p.hints) if (isTranslated(h)) expect(json).not.toContain(toEnglish(h));
      }
    }
  });

  it("il programma di prova usa cash", () => {
    const room = demo.find((r) => r.id === "demo-stagista")!;
    expect(JSON.stringify(englishRoom(view(room, "php")).puzzles["demo-st-1"]!.data)).toContain("$cash -= 15;");
  });

  it("informativa inglese: stessi paragrafi, e fa fede l'italiano", () => {
    expect(CONSENT_TEXT_EN.split("\n\n")).toHaveLength(CONSENT_TEXT.split("\n\n").length + 1);
    expect(CONSENT_TEXT_EN).toContain("the Italian text prevails");
    expect(CONSENT_TEXT_EN.match(/^- /gm)).toHaveLength(CONSENT_TEXT.match(/^- /gm)!.length);
  });
});
