import { describe, expect, it } from "vitest";
import type { NetworkConfig, NetworkLink } from "../../types/api";
import { badNodes } from "../../game/puzzles/network/config";
import { ping } from "../../game/puzzles/network/lan";
import { MAX_LINKS } from "../../game/puzzles/network/links";
import { footprint, itemSize, LAYOUT_DEFS, PROP_SIZE } from "../../game/engine/layouts";
import { explainLan } from "../lan-explain";
import { EMPTY_BUILD, type Build, type Exercise } from "../types";
import { rete } from "./rete";
import realRooms from "../../../../server/src/rooms/role-sistemista/rooms.ts?raw";
import demoRooms from "../../../../server/src/rooms/demo/rooms.ts?raw";
import mockRooms from "../../services/mock/sistemista/catalog.ts?raw";

const lesson = rete("it"), english = rete("en");
const all = (l = lesson): Exercise[] => [l.half, l.full, ...l.variants];
const byId = Object.fromEntries(all().map((e) => [e.id, e]));
const met = ({ data }: Pick<Exercise, "data">, { links, config }: Build) => data.tests!.every((t) => ping(data.nodes, links, config, t.from, t.to).ok === t.ok);
const hasLink = (links: NetworkLink[], l: NetworkLink) => links.some((x) => x.from === l.from && x.to === l.to && x.material === l.material);
/** small è contenuto in big: stessi cavi e stessi valori */
const within = (small: Build, big: Build) => {
  for (const l of small.links) expect(hasLink(big.links, l)).toBe(true);
  for (const [id, values] of Object.entries(small.config)) for (const [k, v] of Object.entries(values)) if (v) expect(big.config[id]?.[k]).toBe(v);
};
/** La soluzione con qualche valore cambiato, e se serve altri cavi */
const changed = (e: Exercise, config: NetworkConfig, links = e.solution.links): Build => ({
  mounted: {}, links, config: { ...e.solution.config, ...Object.fromEntries(Object.entries(config).map(([id, v]) => [id, { ...e.solution.config[id], ...v }])) },
});

describe.each(all().map((e) => [e.id, e] as const))("%s", (_id, e) => {
  it("la soluzione va, si può posare davvero e non è già fatta", () => {
    expect(e.check(e.solution)).toEqual([]);
    expect(met(e, e.solution)).toBe(true);
    expect(badNodes(e.data, e.solution.config)).toEqual([]);
    const refs = e.data.nodes.flatMap((n) => n.terminals.map((t) => `${n.id}.${t.id}`)), used = e.solution.links.flatMap((l) => [l.from, l.to]);
    expect(used.every((r) => refs.includes(r)) && new Set(used).size === used.length && e.solution.links.length <= MAX_LINKS).toBe(true);
    expect(e.solution.links.every((l) => e.data.materials.some((m) => m.id === l.material))).toBe(true);
    for (const [id, values] of Object.entries(e.solution.config)) {
      const fields = e.data.nodes.find((n) => n.id === id)!.fields!;
      expect(Object.keys(values).every((k) => fields.some((f) => f.id === k && !f.locked))).toBe(true);
    }
    expect(e.check(e.start ?? EMPTY_BUILD).length).toBeGreaterThan(0);
  });
  it("il lavoro già fatto è parte della soluzione", () => within(e.start ?? EMPTY_BUILD, e.solution));
  it("il testo dice l'indirizzo del router", () => {
    const router = e.data.nodes.find((n) => n.id === "r"), ip = router?.fields?.find((f) => f.id.startsWith("ip.") && f.value)?.value;
    if (router && e.id !== "rete-v4") expect(e.brief).toContain(ip); // nella v4 va letto sulla scheda, e il testo lo dice
  });
});

it("esempio: ogni passo aggiunge qualcosa al precedente e solo l'ultimo rispetta tutto", () => {
  const { data, steps } = lesson.example;
  steps.forEach(({ build }, i) => {
    if (i) { within(steps[i - 1].build, build); expect(build).not.toEqual(steps[i - 1].build); }
    expect(badNodes(data, build.config)).toEqual([]);
    expect(explainLan(data, build, "it").length === 0).toBe(i === steps.length - 1);
  });
  // quello che dicono i testi: al quarto passo i computer si parlano, internet arriva solo alla fine
  const ok = (i: number) => data.tests!.map((t) => ping(data.nodes, steps[i].build.links, steps[i].build.config, t.from, t.to).ok);
  expect([ok(2), ok(3), ok(4), ok(5)]).toEqual([[false, false, false], [true, false, false], [true, false, false], [true, true, true]]);
});

const e = (id: string) => byId[id];
const relink = (x: Exercise, i: number, ...links: NetworkLink[]) => [...x.solution.links.slice(0, i), ...links, ...x.solution.links.slice(i + 1)];
it.each<[string, Exercise, Build]>([
  ["altre porte dello switch e altro numero", e("rete-meta"), changed(e("rete-meta"), { b: { ip: "192.168.70.200" } }, relink(e("rete-meta"), 3, { from: "s.8", to: "b.lan", material: "cat6" }))],
  ["computer su un'altra porta dello switch", e("rete-intero"), changed(e("rete-intero"), {}, relink(e("rete-intero"), 2, { from: "s.5", to: "a.lan", material: "cat6" }))],
  ["computer con indirizzo fisso e DHCP spento", e("rete-v2"), changed(e("rete-v2"), { r: { "dhcp.lan1": "no" }, p: { mode: "static", ip: "10.7.2.9", prefix: "24", gateway: "10.7.2.1" } })],
  ["stampante con un altro indirizzo", e("rete-v3"), changed(e("rete-v3"), { t: { ip: "192.168.112.40" } })],
  ["maschera più larga ma compatibile", e("rete-v3"), changed(e("rete-v3"), { t: { prefix: "23" } })],
  ["gateway scritto anche senza router", e("rete-v5"), changed(e("rete-v5"), { b: { gateway: "172.20.8.1" } })],
])("anche un'altra soluzione va bene: %s", (_name, x, build) => {
  expect(met(x, build)).toBe(true);
  expect(x.check(build)).toEqual([]);
});

it.each<[string, Exercise, Build, string]>([
  ["niente cavo", e("rete-meta"), e("rete-meta").start!, "unplugged-b"],
  ["dimenticato «Fisso»", e("rete-meta"), changed(e("rete-meta"), { b: { mode: "dhcp" } }), "dhcp"],
  ["gateway dimenticato", e("rete-meta"), changed(e("rete-meta"), { b: { gateway: "" } }), "gateway-b"],
  ["stesso numero dell'altro computer", e("rete-meta"), changed(e("rete-meta"), { b: { ip: "192.168.70.21" } }), "duplicate-192.168.70.21"],
  ["cavo telefonico", e("rete-intero"), changed(e("rete-intero"), {}, relink(e("rete-intero"), 2, { from: "a.lan", to: "s.2", material: "telefono" })), "cable-a.lan-s.2"],
  ["fibra nella LAN", e("rete-intero"), changed(e("rete-intero"), {}, relink(e("rete-intero"), 0, { from: "net.out", to: "r.lan2", material: "fibra" })), "port-net.out-r.lan2"],
  ["rete sbagliata", e("rete-intero"), changed(e("rete-intero"), { t: { ip: "172.16.53.20" } }), "outside-t"],
  ["LAN 1 per abitudine", e("rete-v1"), changed(e("rete-v1"), {}, relink(e("rete-v1"), 1, { from: "r.lan1", to: "s.1", material: "cat6" })), "lan-r.lan1"],
  ["indirizzo della cassa", e("rete-v1"), changed(e("rete-v1"), { k: { ip: "192.168.91.2" } }), "duplicate-192.168.91.2"],
  ["DHCP rimasto spento", e("rete-v2"), changed(e("rete-v2"), { r: { "dhcp.lan1": "no" } }), "dhcp"],
  ["server in automatico", e("rete-v2"), changed(e("rete-v2"), { v: { mode: "dhcp" } }), "static-v"],
  ["maschera non corretta", e("rete-v3"), e("rete-v3").start!, "narrow-t"],
  ["gateway non corretto", e("rete-v4"), e("rete-v4").start!, "gateway-a"],
  ["doppione rimasto", e("rete-v5"), changed(e("rete-v5"), { b: { ip: "172.20.8.30" } }), "duplicate-172.20.8.30"],
  ["rete diversa rimasta", e("rete-v5"), changed(e("rete-v5"), { c: { ip: "172.20.9.32" } }), "outside-c"],
])("errore tipico: %s", (_name, x, build, id) => expect(x.check(build)[0]?.id).toBe(id));

it("reti a caso: zero problemi se e solo se tutte le richieste sono rispettate, e sempre una causa vera", () => {
  let seed = 20261224;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 2 ** 32; return seed / 2 ** 32; };
  const pick = <T,>(xs: T[]): T => xs[Math.floor(random() * xs.length)];
  let good = 0;
  for (const [i, x] of all().entries()) for (let n = 0; n < 400; n++) {
    const { data, solution } = x, noise = pick([0, 0.05, 0.15, 0.4]);
    const refs = data.nodes.flatMap((node) => node.terminals.map((t) => `${node.id}.${t.id}`));
    const links = solution.links.flatMap((l) => (random() > noise ? [l] : random() < 0.4 ? [] : [{ from: random() < 0.6 ? l.from : pick(refs), to: random() < 0.6 ? l.to : pick(refs), material: pick(data.materials).id }]));
    const values = data.nodes.flatMap((node) => (node.fields ?? []).map((f) => solution.config[node.id]?.[f.id] ?? f.value));
    const ips = values.filter((v) => v.includes(".")).concat("", "192.168.70.255", "10.9.9.9", "172.16.35.0");
    const config = Object.fromEntries(data.nodes.map((node) => [node.id, Object.fromEntries((node.fields ?? []).map((f) => [f.id,
      random() > noise ? solution.config[node.id]?.[f.id] ?? f.value
        : f.kind === "choice" ? pick(f.options!).id : f.kind === "ip" ? pick(ips) : f.kind === "prefix" ? pick(["", "16", "24", "24", "28"]) : pick(["1", "1", "10", "trunk"])]))]));
    const build: Build = { links, mounted: {}, config }, problems = explainLan(data, build, "it"), ok = met(x, build);
    if (ok) good++;
    expect(problems.length === 0, JSON.stringify({ id: x.id, links, config, problems })).toBe(ok);
    expect(problems.filter((p) => p.id.startsWith("other")), JSON.stringify({ id: x.id, links, config })).toEqual([]);
    expect(new Set(problems.map((p) => p.id)).size).toBe(problems.length);
    if (n % 10 === 0) expect(all(english)[i].check(build).map((p) => p.id)).toEqual(x.check(build).map((p) => p.id));
  }
  expect(good).toBeGreaterThan(300); // la prova deve vedere anche reti che vanno
});

it("id unici e domande con una risposta tra le opzioni", () => {
  const ids = [...lesson.entry, ...all()].map((x) => x.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const q of lesson.entry) expect(q.options.map((o) => o.id)).toContain(q.answer);
  expect(lesson.variants.length).toBeGreaterThanOrEqual(4);
  for (const v of lesson.variants) expect(v.hints).toEqual([]);
});

/** Tutti i testi, con la strada per arrivarci */
function texts(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  return value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => texts(v, `${path}.${k}`)) : [];
}
it("stessa struttura nelle due lingue, e nessun testo rimasto in italiano", () => {
  const [it, en] = [texts(lesson), texts(english)];
  expect(en.map(([path]) => path)).toEqual(it.map(([path]) => path));
  const wordy = /\.(title|brief|text|why|question|summary|goal|look|hints\.\d+|recap\.\d+)$/;
  it.forEach(([path, text], i) => { if (wordy.test(path) && /[a-z] [a-z]/i.test(text)) expect(en[i][1], path).not.toBe(text); });
  expect(all(english).map((x) => x.solution)).toEqual(all().map((x) => x.solution));
});

it("niente dalle stanze di valutazione, dalla demo e dal server finto", () => {
  const theirs = realRooms + demoRooms + mockRooms;
  // esclusi i nomi di apparati, porte e cavi, che sono quelli del gioco
  const { title, summary, goal, recap, entry, example, half, full, variants, scene } = lesson;
  const written = [title, summary, goal, recap, entry, example.steps.map((s) => [s.text, s.why]), scene.props.map((p) => p.label),
    [half, full, ...variants].map((x) => [x.title, x.brief, x.hints, x.data.nodes.filter((n) => !["net", "r", "s"].includes(n.id)).map((n) => n.label)])];
  // le parole singole si ripetono per forza: per i testi corti conta solo il testo intero, tra virgolette nel codice
  for (const [, text] of texts(written).filter(([path]) => !/\.(id|answer)$/.test(path))) expect(theirs.includes(text.length > 20 ? text : `"${text}"`), text).toBe(false);
  const nets = new Set(JSON.stringify(lesson).match(/\b(?:10|172|192)\.\d+\.\d+\.(?=\d)/g));
  for (const net of nets) expect(theirs.includes(net), net).toBe(false);
});

it("armadio dentro la stanza, lontano da porta e arredi, con spazio davanti", () => {
  const { layout, props } = lesson.scene, L = LAYOUT_DEFS[layout], wall = props.find((p) => p.type === "install-wall")!;
  const [w, d] = PROP_SIZE["install-wall"], [x, , z] = wall.position;
  const box = footprint(x, z - 0.45, w, d + 0.9, 0); // più 90 cm davanti, verso il centro
  expect(footprint(x, z, w, d, 0).maxZ).toBeCloseTo(L.depth / 2);
  expect(box.minX > -L.width / 2 && box.maxX < L.width / 2).toBe(true);
  const hit = L.items.filter((i) => i.k !== "rug").filter((i) => {
    const [iw, id] = itemSize(i), b = footprint(i.x, i.z, iw, id, i.ry ?? 0);
    return b.minX < box.maxX && b.maxX > box.minX && b.minZ < box.maxZ && b.maxZ > box.minZ;
  });
  expect(hit).toEqual([]);
  expect(Math.sign(props.find((p) => p.type === "door")!.position[2])).toBe(-Math.sign(z));
});
