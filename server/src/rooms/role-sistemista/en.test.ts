import { describe, expect, it, vi } from "vitest";
import { ROLES, toPublicRoom } from "../catalog.js";
import { isTranslated, toEnglish } from "../demo/en.js";
import { EN } from "./en.js";
import { ROLE_SISTEMISTA_ROOMS, SYSADMIN_NETWORK_PUZZLES } from "./rooms.js";

// Accese qui: le reti da costruire si traducono anche se nelle partite sono spente.
vi.hoisted(() => { process.env.NETWORK_ENABLED = "1"; });

// Uguali nelle due lingue: indirizzi, sigle, record DNS, apparati con il nome inglese.
const NEUTRAL = /^([\d./ ]+|A|AAAA|MX|CNAME|WAN|LAN \d|Router|Switch|Access point|Firewall|Server|Gateway|Computer \d)$/;

/** Tutti i testi che il candidato legge. */
function texts(value: unknown, key = ""): string[] {
  if (typeof value === "string") return ["title", "prompt", "text", "label", "unit"].includes(key) ? [value] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => texts(v, Array.isArray(value) ? key : k));
}
const puzzles = ROLE_SISTEMISTA_ROOMS.flatMap((r) => r.puzzles);
const shown = new Set([
  ROLES.sistemista.title,
  ...ROLE_SISTEMISTA_ROOMS.flatMap((r) =>
    texts(toPublicRoom(r, { puzzleIds: r.puzzles.map((p) => p.id), states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 }))),
]);
const hints = new Set(puzzles.flatMap((p) => p.hints));
const english = (t: string) => EN[t] ?? toEnglish(t);
/** Le cifre di un testo, senza separatori di decimali e migliaia. */
const digits = (t: string) => (t.replace(/(\d)[.,](?=\d)/g, "$1").match(/\d+/g) ?? []).sort();

describe("inglese del sistemista", () => {
  it("ogni testo e ogni aiuto ha la traduzione, reti da costruire comprese", () => {
    expect(puzzles.filter((p) => p.type === "network")).toHaveLength(SYSADMIN_NETWORK_PUZZLES.length);
    expect([...shown, ...hints].filter((t) => !Object.hasOwn(EN, t) && !isTranslated(t) && !NEUTRAL.test(t))).toEqual([]);
  });

  it("nessuna chiave inutile e nessun contrasto con la demo", () => {
    expect(Object.keys(EN).filter((k) => !shown.has(k) && !hints.has(k))).toEqual([]);
    expect(Object.keys(EN).filter((k) => isTranslated(k) && toEnglish(k) !== EN[k])).toEqual([]);
  });

  it("niente italiano rimasto e stessi numeri", () => {
    const italian = /[àèéìòù«»]|\b(il|lo|la|gli|le|un|una|uno|di|del|della|dei|che|con|non|sono|si|nel|alla|dal|questo|quale|ogni|prima|poi|rete|porta|cavo|filo)\b/i;
    expect(Object.entries(EN).filter(([k, v]) => !v.trim() || v === k || italian.test(v))).toEqual([]);
    expect(Object.entries(EN).filter(([k, v]) => digits(k).join() !== digits(v).join())).toEqual([]);
  });

  it("gli aiuti inglesi non compaiono nei testi pubblici", () => {
    const all = [...shown].map(english).join("\n");
    expect([...hints].filter((h) => all.includes(english(h)))).toEqual([]);
  });
});
