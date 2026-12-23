import { afterEach, expect, it, vi } from "vitest";
import { ENVIRONMENTS } from "../room-editor/example";
import type { Activity } from "../room-editor/types";
import { AiError, generateRooms, rewriteActivity } from "./generate";
import type { AiRequest } from "./prompt";

const KEY = "sk-segreta-123";
const byok = { router: "https://api.openai.com/v1", model: "un-modello", key: KEY };
const request: AiRequest = { role: "Cameriere", skills: "", level: "intermedio", minutes: 10, count: 2 };
const activity = { point: "fondo-destra", prop: "desk", kind: "calculator", title: "Il conto", prompt: "Due caffè a 1,20 euro l'uno. Quanto fa in tutto?", skill: "calcolo", level: 2, hints: [], value: 2.4, unit: "€" };
const room = (n: number, activities: object[] = [activity]) => ({ n, title: "La sala", environment: "ufficio", activities });

let sent: { messages: { role: string; content: string }[]; [k: string]: unknown }[];
function answers(...list: (object | string | number | Error)[]) {
  sent = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    const a = list[sent.length - 1];
    if (a instanceof Error) throw a;
    if (typeof a === "number") return new Response(JSON.stringify({ error: "upstream_error", message: `Il fornitore del modello ha risposto ${a}` }), { status: 502 });
    return new Response(JSON.stringify({ choices: [{ message: { content: typeof a === "string" ? a : JSON.stringify(a) } }] }), { headers: { "Content-Type": "application/json" } });
  });
}
const run = (signal = new AbortController().signal) => generateRooms(request, ENVIRONMENTS, byok, signal, () => {});
afterEach(() => vi.unstubAllGlobals());

it("se la prima risposta va bene c'è un invio solo, senza chiave nel testo né tipo network", async () => {
  answers({ rooms: [room(1), room(2)] });
  const rooms = await run();
  expect(rooms.map((r) => r.draft?.title)).toEqual(["La sala", "La sala (2)"]);
  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent)).not.toContain(KEY);
  expect(sent[0].messages[0].content).not.toMatch(/network|install-wall/);
});

it("un solo secondo tentativo, con i problemi e solo per le stanze sbagliate", async () => {
  answers({ rooms: [room(1), room(2, [{ ...activity, value: "boh" }])] }, { rooms: [room(2)] }, { rooms: [] });
  const rooms = await run();
  expect(rooms.every((r) => r.draft && !r.lost.length)).toBe(true);
  expect(sent).toHaveLength(2);
  expect(sent[1].messages.at(-1)!.content).toContain('Stanza 2: Attività 1, "Il conto": il risultato non è un numero.');
  expect(sent[1].messages.at(-1)!.content).not.toContain("Stanza 1");
});

it("se il secondo tentativo fallisce resta ciò che era buono; se non c'è niente di buono è un errore", async () => {
  answers({ rooms: [room(1)] }, 429);
  expect((await run()).map((r) => !!r.draft)).toEqual([true, false]);
  answers("non so", "nemmeno ora");
  await expect(run()).rejects.toThrow("non è utilizzabile");
  expect(sent).toHaveLength(2);
});

it("errori chiari, senza altri invii e mai con la chiave", async () => {
  const cases: [number | Error, string][] = [
    [401, "rifiutato la chiave"], [403, "rifiutato la chiave"], [402, "credito"], [429, "troppe richieste"], [404, "non conosce questo modello"], [500, "ha un problema"], [new TypeError(`Bearer ${KEY}`), "connessione"],
  ];
  for (const [answer, text] of cases) {
    answers(answer);
    const e = await run().catch((x: unknown) => x);
    expect(e).toBeInstanceOf(AiError);
    expect((e as Error).message).toContain(text);
    expect((e as Error).message).not.toContain(KEY);
    expect(sent).toHaveLength(1);
  }
});

it("Interrompi ferma senza secondo invio", async () => {
  const stop = new AbortController();
  answers({ rooms: [] });
  stop.abort();
  await expect(run(stop.signal)).rejects.toThrow();
  expect(sent.length).toBeLessThanOrEqual(1);
});

it("la singola attività tiene tipo e competenza, e il livello lo cambia il codice", async () => {
  const from: Activity = { kind: "choice", title: "La coda", prompt: "Tre persone in coda. Che cosa fai?", skill: "priorita", level: 3, hints: ["Vecchio"], options: ["a", "b", "c"], correct: 1 };
  answers({ ...from, title: "Nuova", skill: "calcolo", level: 5, correct: "c" });
  expect(await rewriteActivity(from, "easier", byok, new AbortController().signal)).toMatchObject({ title: "Nuova", skill: "priorita", level: 2, correct: 2 });
  expect(sent[0].messages[1].content).toContain('"correct":"b"');
  answers({ hints: ["Nuovo"] });
  expect(await rewriteActivity(from, "hints", byok, new AbortController().signal)).toEqual({ hints: ["Nuovo"] });
  answers("boh", "boh");
  await expect(rewriteActivity(from, "harder", byok, new AbortController().signal)).rejects.toThrow("rimasta com'era");
  expect(sent).toHaveLength(1);
});
