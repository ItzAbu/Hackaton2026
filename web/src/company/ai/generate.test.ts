import { afterEach, expect, it, vi } from "vitest";
import { ENVIRONMENTS } from "../room-editor/example";
import type { Activity } from "../room-editor/types";
import { AiError, generateRooms, rewriteActivity, type Progress } from "./generate";
import type { AiRequest } from "./prompt";

const KEY = "sk-segreta-123";
const byok = { router: "https://api.openai.com/v1", model: "un-modello", key: KEY };
const request: AiRequest = { role: "Cameriere", skills: "", level: "intermedio", minutes: 10, count: 2 };
const activity = { kind: "calculator", title: "Il conto", prompt: "Due caffè a 1,20 euro l'uno. Quanto fa in tutto?", skill: "calcolo", level: 2, check: "2 × 1,20 = 2,40", value: 2.4, tolerance: 0, unit: "€", hints: [] };
const room = (activities: object[] = [activity]) => ({ title: "La sala", environment: "ufficio", activities });
const bad = room([{ ...activity, value: "boh" }]);
/** Risposta finita per un motivo preciso */
const ended = (finish_reason: string, content: string | null, refusal?: string) => Response.json({ choices: [{ finish_reason, message: { content, refusal } }] });

let sent: { messages: { role: string; content: string }[]; response_format?: { json_schema: { name: string } } }[];
function answers(...list: (object | string | number | Error | (() => Response))[]) {
  sent = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    const a = list[sent.length - 1];
    if (typeof a === "function") return a();
    if (a instanceof Error) throw a;
    if (typeof a === "number") return Response.json({ error: "upstream_error", message: `Il fornitore del modello ha risposto ${a}` }, { status: 502 });
    return Response.json({ choices: [{ message: { content: typeof a === "string" ? a : JSON.stringify(a) } }] });
  });
}
const run = (signal = new AbortController().signal, more: Partial<AiRequest> = {}, tell: (p: Progress) => void = () => {}) =>
  generateRooms({ ...request, ...more }, ENVIRONMENTS, byok, signal, tell);
const last = (i: number) => sent[i].messages.at(-1)!.content;
afterEach(() => vi.unstubAllGlobals());

it("una richiesta per stanza, con lo schema: stesso inizio, livello suo e argomenti già usati", async () => {
  answers(room(), room());
  const seen: Progress[] = [];
  const rooms = await run(undefined, {}, (p) => seen.push(p));
  expect(rooms.map((r) => r.draft?.title)).toEqual(["La sala", "La sala (2)"]);
  expect(seen).toEqual([{ n: 1, again: false, ready: 0 }, { n: 2, again: false, ready: 1 }]);
  expect(sent.map((s) => s.response_format?.json_schema.name)).toEqual(["room", "room"]);
  expect(sent[1].messages[0]).toEqual(sent[0].messages[0]);
  expect(last(0)).toMatch(/stanza 1 di 2[^]*"level" 2,/);
  expect(last(0)).not.toContain("già usati");
  expect(last(1)).toMatch(/stanza 2 di 2[^]*"level" 3,[^]*già usati[^]*Il conto/);
  expect(JSON.stringify(sent)).not.toContain(KEY);
  expect(sent[0].messages[0].content).not.toMatch(/network|install-wall|fondo-destra/);
});

it("con la nostra IA: un id per stanza, lo stesso per la correzione, e gli errori del server così come sono", async () => {
  vi.stubGlobal("localStorage", { getItem: () => "token-azienda" });
  const ours = { ours: true } as const, signal = new AbortController().signal, list = [bad, room(), room()];
  const seen: { url: string; headers: Record<string, string>; body: { response_format: object } }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    seen.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
    const a = list.shift();
    return a ? Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(a) } }] })
      : Response.json({ error: "plan_limit", message: "Il conto riparte il 1 gennaio 2027." }, { status: 403 });
  });
  const rooms = await generateRooms({ ...request, count: 4 }, ENVIRONMENTS, ours, signal, () => {});
  expect(rooms.map((r) => !!r.draft)).toEqual([true, true, false, false]);
  expect(rooms[3].lost).toEqual(["Il conto riparte il 1 gennaio 2027."]);
  const ids = seen.map((s) => s.headers["X-Creation-Id"]);
  expect([ids.length, ids[0] === ids[1], new Set(ids).size]).toEqual([4, true, 3]);
  expect(seen[0]).toMatchObject({ url: "/api/company/ai/chat/completions", headers: { Authorization: "Bearer token-azienda" }, body: { response_format: { type: "json_schema" } } });
  await expect(rewriteActivity({ ...activity, kind: "calculator" }, "easier", ours, signal)).rejects.toThrow("riparte il 1 gennaio");
});

it("un solo secondo invio, con i problemi e solo per la stanza sbagliata", async () => {
  answers(room(), bad, room());
  const rooms = await run();
  expect(rooms.every((r) => r.draft && !r.lost.length)).toBe(true);
  expect(sent).toHaveLength(3);
  expect(last(2)).toContain('Attività 1, "Il conto": il risultato non è un numero.');
  answers("non so", "nemmeno ora");
  await expect(run(undefined, { count: 1 })).rejects.toThrow("non è utilizzabile");
  expect(sent).toHaveLength(2);
});

it("se il fornitore smette di rispondere restano le stanze pronte, senza altri invii", async () => {
  answers(room(), 429);
  const rooms = await run(undefined, { count: 4 });
  expect(rooms.map((r) => !!r.draft)).toEqual([true, false, false, false]);
  expect(rooms[3].lost.join()).toContain("troppe richieste");
  expect(sent).toHaveLength(2);
});

it("schema non accettato: si riprova senza, e senza si resta", async () => {
  answers(400, room(), room());
  expect((await run()).every((r) => r.draft)).toBe(true);
  expect(sent.map((s) => !!s.response_format)).toEqual([true, false, false]);
  answers(400, 400);
  await expect(run()).rejects.toThrow("non ha accettato la richiesta");
  expect(sent).toHaveLength(2);
});

it("rifiuto e risposta troncata: messaggi propri, nessun secondo invio e la stanza dopo si scrive lo stesso", async () => {
  answers(() => ended("stop", null, "I can't help"), room());
  const rooms = await run();
  expect(rooms[0].lost).toEqual([expect.stringContaining("si è rifiutato")]);
  expect(rooms[1].draft).not.toBeNull();
  expect(sent).toHaveLength(2);

  const cut = JSON.stringify(room([activity, activity])).slice(0, -60);
  answers(() => ended("length", cut), () => ended("content_filter", "x"));
  const [half, filtered] = await run();
  expect(half.draft?.items).toHaveLength(1);
  expect(half.lost).toEqual([expect.stringContaining("troppo lunga")]);
  expect(filtered.lost.join()).toContain("si è rifiutato");

  answers(() => ended("length", ""));
  await expect(run(undefined, { count: 1 })).rejects.toThrow("troppo lunga");
  answers(() => ended("stop", null, "no"));
  await expect(run(undefined, { count: 1 })).rejects.toThrow("si è rifiutato");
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

it("Interrompi tiene le stanze pronte; se non ce n'è nessuna è un'interruzione", async () => {
  const stop = new AbortController();
  answers(room(), () => { stop.abort(); return ended("stop", JSON.stringify(room())); });
  const rooms = await run(stop.signal, { count: 3 });
  expect(rooms.map((r) => !!r.draft)).toEqual([true, false, false]);
  expect(rooms[2].lost.join()).toContain("hai interrotto");
  expect(sent).toHaveLength(2);
  await expect(run(stop.signal)).rejects.toThrow();
  expect(sent).toHaveLength(2);
});

it("la singola attività tiene tipo e competenza, e il livello lo cambia il codice", async () => {
  const from: Activity = { kind: "choice", title: "La coda", prompt: "Tre persone in coda. Che cosa fai?", skill: "priorita", level: 3, hints: ["Vecchio"], options: ["a", "b", "c"], correct: 1 };
  const signal = new AbortController().signal;
  answers({ ...from, title: "Nuova", skill: "calcolo", level: 5, check: "Perché sì.", correct: "c" });
  const { change, check } = await rewriteActivity(from, "easier", byok, signal);
  expect(change).toMatchObject({ title: "Nuova", skill: "priorita", level: 2, correct: 2 });
  expect(change).not.toHaveProperty("check");
  expect(check).toEqual({ text: "Perché sì.", differs: false });
  expect(sent[0].messages[1].content).toContain('"correct":"b"');
  expect(sent[0].response_format?.json_schema.name).toBe("activity");
  answers({ hints: ["Nuovo"] });
  expect(await rewriteActivity(from, "hints", byok, signal)).toEqual({ change: { hints: ["Nuovo"] } });
  answers("boh", "boh");
  await expect(rewriteActivity(from, "harder", byok, signal)).rejects.toThrow("rimasta com'era");
  expect(sent).toHaveLength(1);
});
