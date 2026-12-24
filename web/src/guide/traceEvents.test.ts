import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { TraceEvent } from "../agentic/types";
import { AskDialog } from "./Dialogs";
import { readRooms } from "./Rooms";
import { addEvent, describeEvent, liveSteps } from "./traceEvents";

test("la traccia dice le chiavi di sly_data passate e il codice degli errori", () => {
  expect(describeEvent({ type: "sly_data", network: "sly_probe", origin: "http://x.test", keys: [] })).toContain("nessuno");
  expect(describeEvent({ type: "error", code: "COMPOSITION_CYCLE", message: "loop_a" })).toBe("Errore COMPOSITION_CYCLE: loop_a");
});

test("lo stesso errore non compare due volte", () => {
  const e = { type: "error", code: "ORIGIN_DENIED", message: "x" } as const;
  expect(addEvent([e], { ...e })).toHaveLength(1);
  expect(addEvent([e], { ...e, message: "y" })).toHaveLength(2);
});

test("conferma e ricevuta mostrano indirizzo e identificativo", () => {
  const args = { name: "Selezione maggio", role: "elettricista", roomIds: ["a", "b"] };
  const req = { action: "create_game", method: "POST", url: "https://noi.example/api/x", args, requestId: "req-1" };
  const html = renderToStaticMarkup(createElement(AskDialog, { ask: { id: 1, kind: "confirm", req, answer: () => {} } }));
  // Fuori dai dettagli tecnici la domanda è a parole
  const [plain, technical] = html.split("<details>");
  expect(plain).toContain("Creo il gioco «Selezione maggio» con 2 stanze?");
  expect(plain).not.toMatch(/create_game|https:|req-1/);
  expect(technical).toContain(">Crea il gioco</button>");
  expect(html).toContain("POST https://noi.example/api/x");
  expect(html).toContain("req-1");
  expect(describeEvent({ type: "receipt", action: "create_game", requestId: "req-1", receipt: null })).toContain("req-1");
});

test("una lettura dal ponte di un altro sito non sembra il nostro catalogo", () => {
  const e: TraceEvent = { type: "tool", name: "list_rooms", kind: "bridge", target: "https://x.test/b.html" };
  expect(liveSteps([e], [])).toEqual(["Usa lo strumento list_rooms"]);
  expect(describeEvent(e)).toBe("Legge i dati dell'altro sito con list_rooms (https://x.test/b.html)");
});

test("i passi dal vivo dicono chi fa cosa, col ruolo chiesto al catalogo", () => {
  const events: TraceEvent[] = [
    { type: "router", label: "router del sito" },
    { type: "agent", name: "guide", network: "skillescape_guide", depth: 0 },
    { type: "tool", name: "room_catalog", kind: "agent" },
    { type: "agent", name: "room_catalog", network: "skillescape_guide", depth: 0 },
    { type: "origin", origin: "https://noi.example", purpose: "leggere i dati che pubblica per gli agenti" },
    { type: "tool", name: "list_rooms", kind: "mcp", target: "/api/agentic/mcp" },
    { type: "tool", name: "list_rooms", kind: "mcp", target: "/api/agentic/mcp" },
  ];
  expect(liveSteps(events, ["elettricista"])).toEqual([
    "La guida legge la domanda",
    "La guida chiede al catalogo delle stanze",
    "Legge le stanze da elettricista",
    "Legge le stanze",
  ]);
  expect(liveSteps(events, ["elettricista", "constructor"], "en").slice(2)).toEqual(["Reads the electrician rooms", "Reads the constructor rooms"]);
});

test("le stanze si disegnano solo con tutti i dati", () => {
  const room = { id: "a", title: "A", level: 1, minutes: 6, skills: ["logica"] };
  expect(readRooms(JSON.stringify({ role: "x", rooms: [{ ...room, extra: 1 }] }))?.rooms).toHaveLength(1);
  for (const bad of [{ minutes: undefined }, { minutes: "6" }, { minutes: -1 }, { minutes: 1e9 }, { title: null }, { level: 1.5 }, { skills: [1] }, { skills: "x" }])
    expect(readRooms(JSON.stringify({ role: "x", rooms: [room, { ...room, ...bad }] })), JSON.stringify(bad)).toBeNull();
  for (const text of ["", "null", "[]", "Ecco le stanze", '{"role":"x","rooms":[]}', '{"role":"x","rooms":[null]}']) expect(readRooms(text), text).toBeNull();
});
