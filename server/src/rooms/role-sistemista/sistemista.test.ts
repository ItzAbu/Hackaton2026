// Contenuti del gioco per sistemisti: conti rifatti dai testi, reti da costruire, limiti, nessuna soluzione al client.
// network/enabled.test.ts rilancia queste prove con gli impianti accesi.
import { describe, expect, it } from "vitest";
import { evaluatePuzzle } from "../answer.js";
import { checkAnswer, getHints, getRoom, pickPuzzleIds, roleRoomIds, toPublicRoom } from "../catalog.js";
import { NETWORK_ENABLED } from "../network/enabled.js";
import { ALL_ROOMS } from "../registry.js";
import type { LanSolution, NetworkData, Puzzle } from "../types.js";
import { ROLE_SISTEMISTA_ROOMS as ROOMS, SYSADMIN_NETWORK_PUZZLES as NETS } from "./rooms.js";

const isMine = (r: { role?: string }) => r.role === "sistemista";
const demo = ALL_ROOMS.filter((r) => isMine(r) && r.game);
const texts = [...new Set([...ROOMS, ...demo].flatMap((r) => r.puzzles).concat(NETS))];
const get = (id: string) => texts.find((p) => p.id === id)! as any;
const optionTexts = (id: string): string[] => get(id).data.options.map((o: any) => o.text);
const rightText = (id: string): string => get(id).data.options.find((o: any) => o.id === get(id).solution.optionId).text;
const isPractical = (p: Puzzle) => p.data.view !== undefined;
const networks = (ps: Puzzle[]) => ps.filter((p) => p.type === "network").length;
const example = (p: Puzzle) => (p.solution as LanSolution).example;
const right = { valid: true, correct: true }, wrong = { valid: true, correct: false }, invalid = { valid: false, correct: false };

describe("ruolo sistemista: catalogo", () => {
  it("5 stanze, un posto per ogni enigma estratto, livelli e viste", () => {
    const extra = [60, 90, 130, 160, 180]; // la rete più lunga di ogni stanza
    expect(ROOMS.map((r) => [r.id, r.level, r.scene.layout, r.pick])).toEqual([
      ["si-apprendista", 1, "reception", 3], ["si-tecnico", 2, "open-space", 3], ["si-sistemista", 3, "sala-riunioni", 4],
      ["si-specializzato", 4, "sala-server", 4], ["si-responsabile", 5, "ufficio-direzione", 4],
    ]);
    expect(ROOMS.map((r) => r.timeLimitSec)).toEqual([360, 480, 600, 720, 840].map((s, i) => s + (NETWORK_ENABLED ? extra[i] : 0)));
    expect(roleRoomIds("sistemista")).toEqual(ROOMS.map((r) => r.id));
    expect(ROOMS.map((r) => networks(r.puzzles))).toEqual(NETWORK_ENABLED ? [2, 2, 2, 2, 2] : [0, 0, 0, 0, 0]);
    const viewOfType: Record<string, string[]> = { match: ["ledger", "wiring"], choice: ["documents"], numeric: ["calculator"], sequence: ["procedure"] };
    for (const r of [...ROOMS, ...demo]) {
      const onProps = (r.pick ?? r.puzzles.length) - Math.min(networks(r.puzzles), 1);
      expect(r.scene.props.filter((p) => p.slot && p.type !== "install-wall").length, r.id).toBeGreaterThanOrEqual(onProps);
      expect(r.scene.props.some((p) => p.type === "install-wall"), r.id).toBe(networks(r.puzzles) > 0);
      for (const p of r.puzzles) {
        expect(p.level, p.id).toBe(r.level);
        if (isPractical(p)) expect(viewOfType[p.type], p.id).toContain(p.data.view);
      }
    }
  });

  it("estrazione: numero giusto, almeno una pratica e una teorica, una rete solo se sono accese", () => {
    for (const r of ROOMS) for (let n = 0; n < 200; n++) {
      const ps = pickPuzzleIds(r.id, Math.random).map(get);
      expect(new Set(ps).size).toBe(r.pick);
      expect(networks(ps)).toBe(NETWORK_ENABLED ? 1 : 0);
      const others = ps.filter((p) => p.type !== "network");
      expect(others.some(isPractical) && others.some((p) => !isPractical(p))).toBe(true);
    }
  });

  it("titoli, testi e aiuti nei limiti e mai uguali a quelli di altri giochi", () => {
    const used = new Set(ALL_ROOMS.filter((r) => !isMine(r)).flatMap((r) => r.puzzles.flatMap((p) => [p.title, p.prompt])));
    expect(new Set(texts.flatMap((p) => [p.id, p.title, p.prompt])).size).toBe(texts.length * 3);
    for (const p of texts) {
      expect(p.title.length, p.id).toBeLessThanOrEqual(40);
      expect(p.prompt.length, p.id).toBeLessThanOrEqual(330);
      expect(p.hints, p.id).toHaveLength(2);
      for (const h of p.hints) expect(h.length, p.id).toBeLessThanOrEqual(120);
      for (const t of [p.title, p.prompt]) expect(used.has(t), t).toBe(false);
    }
  });

  it("gli aiuti non contengono la risposta e la lunghezza non la rivela", () => {
    for (const p of texts) {
      const answer = p.type === "numeric" ? String((p.solution as any).value) : p.type === "choice" ? rightText(p.id) : null;
      if (answer) for (const h of p.hints) expect(` ${h.split(/[\s,;:.]+/).join(" ")} `, p.id).not.toContain(` ${answer} `);
    }
    const choices = ROOMS.flatMap((r) => r.puzzles).filter((p) => p.type === "choice");
    const extreme = (sign: number) => choices.filter((p) => optionTexts(p.id).every((t) => t === rightText(p.id) || sign * (rightText(p.id).length - t.length) > 0)).map((p) => p.id);
    expect(extreme(1).length, `più lunghe: ${extreme(1)}`).toBeLessThanOrEqual(choices.length / 3);
    expect(extreme(-1).length, `più corte: ${extreme(-1)}`).toBeLessThanOrEqual(choices.length / 3);
  });
});

describe("reti da costruire", () => {
  it("l'esempio è giusto e ogni cavo e ogni valore servono", () => {
    expect(NETS).toHaveLength(10);
    for (const p of texts.filter((x) => x.type === "network")) {
      const { links, config } = example(p);
      expect(evaluatePuzzle(p, { links, config }), p.id).toEqual(right);
      expect(evaluatePuzzle(p, { links: [] }), p.id).toEqual(wrong);
      links.forEach((l, i) => expect(evaluatePuzzle(p, { links: links.filter((_, k) => k !== i), config }), `${p.id} senza ${l.from}-${l.to}`).toEqual(wrong));
      for (const [node, values] of Object.entries(config)) for (const key of Object.keys(values)) {
        const { [key]: _gone, ...rest } = values;
        expect(evaluatePuzzle(p, { links, config: { ...config, [node]: rest } }), `${p.id} senza ${node} ${key}`).toEqual(wrong);
      }
    }
  });

  it("un cavo del tipo sbagliato al posto di quello giusto non basta mai", () => {
    for (const p of NETS) {
      const { links, config } = example(p);
      for (const m of (p.data as unknown as NetworkData).materials.map((x) => x.id)) links.forEach((l, i) => {
        if (l.material.slice(0, 4) !== m.slice(0, 4)) expect(evaluatePuzzle(p, { links: links.map((x, k) => (k === i ? { ...x, material: m } : x)), config }), `${p.id} ${i} ${m}`).toEqual(wrong);
      });
    }
  });

  it("al client arrivano richieste e valori di partenza, mai l'esempio, le regole o i valori giusti", () => {
    for (const p of NETS) {
      const room = { ...getRoom("si-apprendista")!, puzzles: [p] };
      const pub = toPublicRoom(room, { puzzleIds: [p.id], states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 });
      expect(Object.keys(pub.puzzles[0].data).sort()).toEqual(["materials", "nodes", "system", "tests"]);
      const json = JSON.stringify(pub);
      for (const key of ["solution", "example", "rules", "links", "config", "hints"]) expect(json).not.toContain(`"${key}"`);
      for (const h of p.hints) expect(json).not.toContain(h);
      // i valori di partenza dei campi da cambiare non sono quelli dell'esempio
      const { nodes } = pub.puzzles[0].data as unknown as NetworkData;
      for (const [id, values] of Object.entries(example(p).config)) for (const [key, v] of Object.entries(values)) {
        const field = nodes.find((n) => n.id === id)!.fields!.find((f) => f.id === key)!;
        expect(field.locked, `${p.id} ${id} ${key}`).toBeUndefined();
        expect(field.value, `${p.id} ${id} ${key}`).not.toBe(v);
      }
    }
  });

  it("altre reti giuste: porte diverse dello switch, cavi colorati, indirizzi scelti dal candidato", () => {
    const zero = get("si-5-01") as Puzzle, { links, config } = example(zero);
    const moved = links.map((l) => ({ ...l, from: l.from.replace("s.1", "s.8"), to: l.to.replace("s.1", "s.8") }));
    const text = JSON.stringify(config).replaceAll("10.0.", "172.16.");
    expect(evaluatePuzzle(zero, { links: moved, config: JSON.parse(text) })).toEqual(right);
  });

  it("scorciatoie che non rispettano il testo", () => {
    const answer = (id: string, change: (config: any, links: any[]) => void) => {
      const { links, config } = structuredClone(example(get(id)));
      change(config, links);
      return evaluatePuzzle(get(id), { links, config });
    };
    // server o stampante in automatico invece che con indirizzo fisso
    for (const node of ["v", "t"]) expect(answer("si-2-01", (c) => { c[node] = { mode: "dhcp" }; })).toEqual(wrong);
    // ospiti e uffici nella stessa VLAN, tutto aperto sul firewall, cavo tra gli switch del colore sbagliato
    expect(answer("si-3-01", (c) => { c.s = {}; })).toEqual(wrong);
    expect(answer("si-5-01", (c) => { for (const a of [1, 2, 3]) for (const b of [1, 2, 3]) if (a !== b) c.r[`rule.lan${a}.lan${b}`] = "consenti"; })).toEqual(wrong);
    expect(answer("si-4-01", (_c, l) => { l.find((x) => x.from === "s.8").material = "cat6"; })).toEqual(wrong);
    // un cavo normale tra gli switch porta una VLAN sola
    for (const vlan of ["10", "20"]) expect(answer("si-4-01", (c) => { c.s["vlan.8"] = c.t["vlan.8"] = vlan; })).toEqual(wrong);
  });
});

describe("risposte ostili o fuori formato", () => {
  const p = get("si-2-01") as Puzzle, { links, config } = example(p);
  const judge = (c: unknown, l: unknown = links) => evaluatePuzzle(p, { links: l, config: c });
  it("configurazioni non valide", () => {
    const proto = JSON.parse('{"__proto__":{"ip":"1.2.3.4"}}'), innerProto = JSON.parse('{"v":{"__proto__":"static"}}');
    for (const bad of [
      null, [], "x", 1, proto, innerProto, { constructor: {} }, { toString: { ip: "" } }, { nessuno: {} }, { v: null }, { v: [] }, { v: "x" },
      { v: { constructor: "x" } }, { v: { altro: "x" } }, { v: { ip: 1 } }, { v: { ip: null } }, { v: { ip: { a: 1 } } }, { v: { ip: "9".repeat(1e6) } },
      { v: { ip: "192.168.10" } }, { v: { ip: "192.168.10.300" } }, { v: { prefix: "33" } }, { v: { mode: "manuale" } }, { s: { "vlan.1": "4095" } }, { s: { "vlan.9": "1" } }, { net: { ip: "1.1.1.1" } },
      { r: { "ip.lan1": "10.0.0.1" } }, { p: { mode: "static" } }, // campi bloccati
      Object.fromEntries(Array.from({ length: 1e4 }, (_, i) => [`n${i}`, {}])),
    ]) expect(judge(bad), JSON.stringify(bad)?.slice(0, 60)).toEqual(invalid);
    expect(({} as any).ip).toBeUndefined();
  });
  it("cavi non validi: due nella stessa porta, porte e materiali inesistenti, campi in più", () => {
    const l = (from: string, to: string, material = "cat6") => ({ from, to, material });
    for (const bad of [[l("s.1", "s.2"), l("s.2", "s.3")], [links[0], links[0]], [l("s.1", "s.1")], [l("s.1", "s.9")], [l("s.1", "__proto__.lan")], [l("s.1", "s.2", "cat6-blu")], [{ ...l("s.1", "s.2"), x: 1 }], Array(25).fill(l("s.1", "s.2"))])
      expect(judge(config, bad), JSON.stringify(bad).slice(0, 60)).toEqual(invalid);
    expect(evaluatePuzzle(p, { links, config, altro: 1 })).toEqual(invalid);
  });
  it("valide: senza config, campo bloccato lasciato com'è, valori scritti bene ma sbagliati", () => {
    expect(evaluatePuzzle(p, { links })).toEqual(wrong);
    expect(judge({ ...config, r: { "ip.lan1": "192.168.10.1" } })).toEqual(right);
    expect(judge({ ...config, v: { ...config.v, ip: "255.255.255.255" } })).toEqual(wrong);
    expect(judge({ ...config, v: { ...config.v, ip: "" } })).toEqual(wrong);
  });
});

describe("ruolo sistemista: conti e condizioni", () => {
  // Rifatti dai dati dei testi, senza guardare le soluzioni.
  const expected: Record<string, number> = {
    "si-1-06": 24 - (15 + 3 + 2 + 1),
    "si-2-06": (3 * 1000 * 8) / 100,
    "si-2-09": 2 ** 8 - 2,
    "si-3-04": 2 ** (32 - 26) - 2,
    "si-4-05": Math.floor((120 - 3 * 25) / 12),
    "si-4-09": 2 ** (26 - 24),
    "si-5-05": 30 * 24 * 60 * 0.005,
    "si-5-09": 72,
    "si-5-11": (5 * 4) / 2,
    "demo-si-1": 8 - 1 - 5,
    "demo-si-5": 100 - 80 - 5,
  };
  it("ogni numerico ha il suo conto e il risultato giusto", () => {
    expect(texts.filter((p) => p.type === "numeric").map((p) => p.id).sort()).toEqual(Object.keys(expected).sort());
    for (const [id, value] of Object.entries(expected)) expect(get(id).solution.value, id).toBeCloseTo(value, 6);
    for (const p of texts.filter((x) => x.type === "numeric")) expect(checkAnswer(p.id, { value: expected[p.id] }), p.id).toBe(true);
  });

  const toNumber = (ip: string) => ip.split(".").reduce((t, x) => t * 256 + Number(x), 0);
  const parse = (t: string) => { const [, ip, prefix] = /(\d+\.\d+\.\d+\.\d+) ?(?:\/(\d+))?/.exec(t)!; return { ip: toNumber(ip), size: 2 ** (32 - Number(prefix ?? 32)) }; };
  const inside = (ip: number, net: { ip: number; size: number }) => Math.floor(ip / net.size) === Math.floor(net.ip / net.size);
  const only = (id: string, ok: (text: string) => boolean) => expect(optionTexts(id).filter(ok), id).toEqual([rightText(id)]);
  it("indirizzi e reti: una sola scelta è giusta", () => {
    only("si-1-09", (t) => ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"].some((n) => inside(toNumber(t), parse(n))));
    only("si-2-05", (t) => {
      const [ip, gateway] = [...t.matchAll(/\d+\.\d+\.\d+\.\d+/g)].map((m) => toNumber(m[0])), net = parse("192.168.5.0/24");
      return gateway === toNumber("192.168.5.1") && inside(ip, net) && ip % 256 !== 0 && ip % 256 !== 255 && ip !== gateway;
    });
    const enough = optionTexts("si-3-05").filter((t) => parse(t).size - 2 >= 25).sort((a, b) => parse(a).size - parse(b).size);
    only("si-3-05", (t) => t === enough[0]);
    only("si-3-08", (t) => inside(toNumber(t), parse("192.168.4.70/26")));
    const routes = optionTexts("si-4-06").filter((t) => inside(toNumber("10.2.3.7"), parse(t))).sort((a, b) => parse(a).size - parse(b).size);
    expect(routes).toHaveLength(4);
    only("si-4-06", (t) => t === routes[0]);
    const four = [0, 1, 2, 3].map((n) => toNumber(`10.1.${n}.0`));
    only("si-5-10", (t) => four.every((ip) => inside(ip, parse(t))) && parse(t).size === 4 * 256);
  });

  it("schema T568B: ogni filo al suo contatto", () => {
    const T568B = ["bianco-arancio", "arancio", "bianco-verde", "blu", "bianco-blu", "verde", "bianco-marrone", "marrone"];
    for (const id of ["si-2-03", "si-4-03"]) {
      const { data, solution } = get(id), text = (side: any[], x: string) => side.find((o) => o.id === x).text as string;
      for (const [l, r] of solution.pairs) expect(`Contatto ${T568B.indexOf(text(data.left, l).replace("Filo ", "")) + 1}`).toBe(text(data.right, r));
    }
  });
  it("la stanza pubblica non contiene soluzioni, aiuti o campi del server", () => {
    for (const r of [...ROOMS, ...demo]) {
      const json = JSON.stringify(toPublicRoom(r, { puzzleIds: r.puzzles.map((p) => p.id), language: null, remainingSec: 1, paused: false, pauseLeftSec: 0, states: [] }));
      for (const key of ["solution", "hints", "expectedSec", "points", "slot", "tolerance", "example", "rules", "links"]) expect(json).not.toContain(`"${key}"`);
      for (const p of r.puzzles) for (const h of getHints(p.id)) expect(json).not.toContain(h);
    }
  });
});
