import { describe, expect, it } from "vitest";
import type { NetworkData, Puzzle } from "../../../types/api";
import { sistemistaCatalog } from "../../../services/mock/sistemista/catalog";
import { mockSecrets } from "../../../services/mock/mockCatalog";
import { drawPanel } from "./drawPanel";
import { lanView } from "./vrLan";
import { applyEdit, createNav, getAnswer, navPress, resumeNav, type NavResult, type NavState } from "./vrNav";

const puzzle = sistemistaCatalog[0].pool[0] as Puzzle;
const cable = (from: string, to: string, material = "cat6") => ({ from, to, material });
// i cavi si posano sulla parete: al pannello arrivano dalla bozza
const links = [cable("i.out", "r.wan", "fibra"), cable("r.lan1", "s.1"), cable("s.2", "a.lan"), cable("s.3", "b.lan")];
const start = (device?: string) => resumeNav(createNav(puzzle), { answer: null, changes: 0, links, device });

const texts = (s: NavState) => lanView(s).rows.map((r) => r.text);
/** Porta il cursore sulla voce con su e giù, poi preme il grilletto. */
function press(s: NavState, label: string): NavResult {
  const all = texts(s), to = all.includes(label) ? all.indexOf(label) : all.findIndex((t) => t.startsWith(label));
  expect(to, `${label} fra ${texts(s).join(" | ")}`).toBeGreaterThanOrEqual(0);
  while (s.cursor !== to) {
    const next = navPress(s, s.cursor < to ? "down" : "up").state;
    expect(next).not.toBe(s);
    s = next;
  }
  return navPress(s, "use");
}
const tap = (s: NavState, ...labels: string[]) => labels.reduce((x, l) => press(x, l).state, s);
/** Grilletto sul campo, testo scritto con la tastiera, conferma. */
function type(s: NavState, label: string, text: string): NavState {
  const r = press(s, label);
  expect(r.effect).toBe("edit");
  return applyEdit(r.state, r.edit!.line, text);
}

describe("rete nel visore", () => {
  it("risolve la rete della demo con la sola navigazione del pannello", () => {
    let s = tap(start(), "Configura: Router");
    s = type(s, "LAN 1: indirizzo IP", "192,168.1.1 ");
    s = tap(s, "LAN 1: maschera", "/24", "LAN 1: server DHCP", "Indietro");
    expect(s.config).toEqual({ r: { "ip.lan1": "192.168.1.1", "prefix.lan1": "24", "dhcp.lan1": "si" } });
    s = tap(s, "Prova la rete", "Prova tutte le richieste");
    expect(texts(s)).toContain("Richieste rispettate: 3 di 3.");
    s = navPress(s, "back").state;
    const send = press(s, "Consegna la rete");
    expect(send.effect).toBe("submit");
    expect(mockSecrets[puzzle.id].check(getAnswer(send.state)!)).toBe(true);
  });

  it("un errore di formato si vede e ferma la consegna", () => {
    let s = tap(start(), "Configura: Router");
    s = type(s, "LAN 1: indirizzo IP", "192.168.1");
    expect(lanView(s).rows[0]).toMatchObject({ tone: "err", sub: "Scrivi un indirizzo come 192.168.1.10" });
    s = navPress(s, "back").state;
    expect(s.lan!.page.id).toBe("main");
    expect(lanView(s).note).toBe("Prima di consegnare correggi i campi segnati: Router.");
    expect(getAnswer(s)).toBeNull();
    expect(press(s, "Consegna la rete").effect).toBeNull();
  });

  it("ping singolo con esito, che sparisce quando la rete cambia", () => {
    let s = tap(start(), "Prova la rete", "Ping da", "PC amministrazione", "a:", "PC magazzino", "Ping");
    expect(texts(s)).toContain("PC amministrazione> ping PC magazzino");
    expect(texts(s).some((t) => /Pacchetti: 4 inviati, 0 ricevuti|Ping non partito/.test(t))).toBe(true);
    s = tap(s, "Indietro", "Configura: PC magazzino", "Indirizzo");
    expect(texts(s)).toContain("Indirizzo IP: vuoto");
    expect(s.lan!.line).toBeUndefined();
  });

  it("switch a due colonne, campi già configurati fermi, apparato toccato sulla parete", () => {
    expect(lanView(start("s")).cols).toBe(2);
    const locked = start("a");
    expect(lanView(locked).title).toContain("Già configurato");
    expect(navPress(locked, "use")).toMatchObject({ effect: null, changed: false });
    expect(start("i").lan!.page.id).toBe("main");
    expect(navPress(start("r"), "back")).toMatchObject({ effect: null, state: { lan: { page: { id: "main" } } } });
    expect(navPress(start(), "back").effect).toBe("close");
  });

  it("scorrendo, il raggio raggiunge tutte le voci di ogni pagina", () => {
    const ctx = new Proxy({} as Record<string | symbol, unknown>, {
      get: (t, k) => (k === "measureText" ? (x: string) => ({ width: x.length * 20 }) : (t[k] ?? (() => {}))),
      set: (t, k, v) => { t[k] = v; return true; },
    }) as unknown as CanvasRenderingContext2D;
    for (const nav of [start(), start("r"), start("s"), tap(start(), "Prova la rete"), tap(start("r"), "LAN 1: maschera")]) {
      const draw = (scroll: number) => drawPanel(ctx, { puzzle, nav, status: null, hint: null, solved: false, scroll });
      const seen = new Set<number>();
      for (let i = 0; i <= draw(0).maxScroll; i++) draw(i).zones.forEach((z) => seen.add(z.cursor));
      lanView(nav).rows.forEach((r, i) => { if (!r.info) expect(seen).toContain(i); });
    }
  });

  it("un impianto senza configurazione resta l'elenco dei cavi", () => {
    const data: NetworkData = { system: "electric", nodes: [], materials: [] };
    expect(createNav({ ...puzzle, data } as Puzzle).lan).toBeUndefined();
  });
});
