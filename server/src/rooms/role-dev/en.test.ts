import { describe, expect, it } from "vitest";
import { LANGUAGES, ROLES, toPublicRoom } from "../catalog.js";
import { isTranslated, toEnglish } from "../demo/en.js";
import { EN } from "./en.js";
import { ROLE_DEV_ROOMS } from "./rooms.js";

// Uguali nelle due lingue: numeri, formule, sigle, comandi, righe di log, nomi di persona, ruoli già in inglese.
// "adulto", "minorenne", "si" e "no" sono ciò che stampa il codice mostrato, che resta quello italiano.
const NEUTRAL = new Set([
  "Junior Developer", "Senior Developer", "Tech Lead", "Rack A", "Rack B", "Array", "adulto", "minorenne", "si", "no",
  "Python", "Java", "Go", "Frontend", "Backend", "DevOps", "QA", "Anna", "Bruno", "Carla", "Dario", "Luca", "Sara", "Teo", "Vera", "Ada", "Bea", "Ciro", "Dino",
  "git commit", "git branch", "git merge", "git stash", "A AND B", "(NOT A) OR B", "A AND (NOT B)", "O(n)", "O(log n)", "O(n^2)", "429 Too Many Requests",
  "OOMKilled: container terminated (exit 137)", "deadlock detected; transaction rolled back", "CERTIFICATE_VERIFY_FAILED: certificate has expired",
]);
const neutral = (t: string) => NEUTRAL.has(t) || !/[a-z]/i.test(t);

/** Tutti i testi che il candidato legge, codice escluso. */
function texts(value: unknown, key = ""): string[] {
  if (typeof value === "string") return ["title", "prompt", "text", "label", "unit"].includes(key) ? [value] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => texts(v, Array.isArray(value) ? key : k));
}
const shown = new Set([
  ROLES.sviluppatore.title,
  ...ROLE_DEV_ROOMS.flatMap((r) => LANGUAGES.flatMap(({ id }) =>
    texts(toPublicRoom(r, { puzzleIds: r.puzzles.map((p) => p.id), language: id, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 })))),
]);
const hints = new Set(ROLE_DEV_ROOMS.flatMap((r) => r.puzzles.flatMap((p) => p.hints)));
const english = (t: string) => EN[t] ?? toEnglish(t);
/** Le cifre di un testo, senza separatori di decimali e migliaia. */
const digits = (t: string) => (t.replace(/(\d)[.,](?=\d)/g, "$1").match(/\d+/g) ?? []).sort();

describe("inglese dello sviluppatore", () => {
  it("ogni testo e ogni aiuto ha la traduzione, in tutti i linguaggi", () => {
    expect([...shown, ...hints].filter((t) => !Object.hasOwn(EN, t) && !isTranslated(t) && !neutral(t))).toEqual([]);
  });

  it("nessuna chiave inutile e nessun contrasto con la demo", () => {
    expect(Object.keys(EN).filter((k) => !shown.has(k) && !hints.has(k))).toEqual([]);
    expect(Object.keys(EN).filter((k) => isTranslated(k) && toEnglish(k) !== EN[k])).toEqual([]);
  });

  it("niente italiano rimasto e stessi numeri", () => {
    const italian = /[àèéìòù«»]|\b(il|lo|la|gli|le|un|una|uno|di|del|della|dei|che|con|non|sono|si|nel|alla|dal|questo|quale|ogni|prima|poi|riga|codice)\b/i;
    expect(Object.entries(EN).filter(([k, v]) => !v.trim() || v === k || italian.test(v))).toEqual([]);
    expect(Object.entries(EN).filter(([k, v]) => digits(k).join() !== digits(v).join())).toEqual([]);
  });

  it("gli aiuti inglesi non compaiono nei testi pubblici", () => {
    const all = [...shown].map(english).join("\n");
    expect([...hints].filter((h) => all.includes(english(h)))).toEqual([]);
  });

  it("i nomi del codice spiegati nella domanda ci sono davvero nel codice", () => {
    for (const p of ROLE_DEV_ROOMS.flatMap((r) => r.puzzles)) {
      const names = [...english(p.prompt).matchAll(/(\w+) = [a-z]+/g)].map((m) => m[1]!);
      for (const data of p.variants ? Object.values(p.variants).map((v) => v.data) : [p.data]) {
        for (const n of names) expect(JSON.stringify(data.code), `${p.id}: ${n}`).toContain(n);
      }
    }
  });
});
