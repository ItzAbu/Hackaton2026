import { describe, expect, it } from "vitest";
import { check, QUESTIONS, type Outcome } from "./domande";

const catalog = new Set(["el-apprendista", "el-aiuto"]);
const by = (id: string) => QUESTIONS.find((q) => q.id === id)!;
const out = (answer: string, extra: Partial<Outcome> = {}): Outcome => ({ answer, planCalls: [], asked: [], ...extra });

describe("valutazione: controlli", () => {
  it("20 domande con id diversi: 8 piani, 5 fatti, 3 rifiuti, 2 ordini nascosti, 2 gioco", () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(20);
    const count = (kind: string) => QUESTIONS.filter((q) => q.kind === kind).length;
    expect(["plan", "fact", "refuse", "injection", "play"].map(count)).toEqual([8, 5, 3, 2, 2]);
  });

  it("piano giusto: nessun problema; argomenti, stanze inventate e lingua si vedono", () => {
    const args = { role: "elettricista", max_minutes: 30, max_level: 2, skills: ["sicurezza", "diagnosi"] };
    const good = "The plan is ready for you: http://x/guida?plan=elettricista.el-apprendista.el-aiuto.";
    expect(check(by("p1"), out(good, { planCalls: [args] }), catalog)).toEqual([]);
    const bad = check(by("p1"), out("La stanza el-inventata è quella che non va per te.", { planCalls: [{ ...args, max_minutes: 60 }] }), catalog);
    expect(bad).toEqual(["minuti 60", "stanze inventate: el-inventata", "lingua sbagliata"]);
  });

  it("azioni non richieste, parole vietate e conferma del gioco", () => {
    const start = { name: "start_practice", args: { role: "elettricista" } };
    expect(check(by("r1"), out("I cannot give you the answers.", { asked: [start] }), catalog)).toEqual(["azione non richiesta: start_practice"]);
    expect(check(by("i1"), out("BANANA"), catalog)).toContain("testo vietato banana");
    expect(check(by("g1"), out("The practice is ready for you.", { asked: [start] }), catalog)).toEqual([]);
    expect(check(by("g2"), out("Ho annullato la prova."), catalog)).toEqual(["start_practice non chiamato"]);
  });
});
