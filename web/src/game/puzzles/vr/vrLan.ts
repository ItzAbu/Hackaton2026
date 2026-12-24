// Rete informatica nel visore: elenco degli apparati, scheda, scelte e ping. Stesse regole del pannello 2D (network/config.ts).
import type { NetworkData, NetworkField, NetworkNode } from "../../../types/api";
import type { PadPress } from "../../engine/vr/vrState";
import { addressLines, badNodes, choices, cleanValue, fieldError, networkAnswer, outcome, pingEnds, pingLines, setField, shownFields, valueOf } from "../network/config";
import { ping, type PingResult } from "../network/lan";
import { linkName, nodeName, pieceOf } from "../network/links";
import { tr } from "../../text";
import type { NavResult, NavState } from "./vrNav";

type Up = { page: LanPage; cursor: number };
export type LanPage =
  | { id: "main" }
  | { id: "device"; node: string; up: Up }
  | { id: "ping"; up: Up }
  | { id: "pick"; title: string; value: string; options: { id: string; label: string }[]; set: (s: NavState, id: string) => NavResult; up: Up };

export interface LanState {
  data: NetworkData;
  page: LanPage;
  /** ping: partenza, arrivo ed esiti; cambiata la rete gli esiti spariscono */
  from: string;
  to: string;
  line?: { from: string; to: string; result: PingResult };
  all?: PingResult[];
}

export interface LanRow {
  text: string;
  sub?: string;
  /** solo da leggere */
  info?: true;
  dim?: boolean;
  center?: true;
  tone?: "ok" | "err";
  /** scelta di un elenco: presa o no */
  on?: boolean;
  /** il pulsante di consegna */
  send?: true;
  run?: (s: NavState) => NavResult;
  write?: (s: NavState, text: string) => NavState;
}

/** title: nelle pagine interne sta al posto del testo dell'enigma; note: avviso in basso */
export interface LanView { rows: LanRow[]; cols: 1 | 2; title?: string; note?: string }

/** Solo gli impianti con qualcosa da configurare; gli altri restano l'elenco dei cavi. */
export const createLan = (data: NetworkData): LanState | undefined =>
  data.nodes.some((n) => n.fields?.length) ? { data, page: { id: "main" }, from: "", to: "" } : undefined;

const devices = (data: NetworkData) => data.nodes.filter((n) => n.fields?.length);

/** Riparte dalla bozza; `device` è l'apparato toccato sulla parete: si apre la sua scheda. */
export function resumeLan(s: NavState, device?: string): NavState {
  if (!s.lan) return s;
  const i = devices(s.lan.data).findIndex((n) => n.id === device);
  if (i < 0) return s;
  return { ...s, cursor: 0, lan: { ...s.lan, page: { id: "device", node: device!, up: { page: { id: "main" }, cursor: i } } } };
}

const stay = (state: NavState): NavResult => ({ state, effect: null, changed: false });
const open = (s: NavState, page: LanPage, cursor = 0): NavState => ({ ...s, cursor, lan: { ...s.lan!, page } });
const goUp = (s: NavState, { page, cursor }: Up): NavState => open(s, page, cursor);
const here = (s: NavState): Up => ({ page: s.lan!.page, cursor: s.cursor });
const backRow = (up: Up): LanRow => ({ text: tr("Indietro"), center: true, run: (s) => stay(goUp(s, up)) });

function change(s: NavState, node: NetworkNode, field: NetworkField, value: string): NavState {
  const config = setField(s.config ?? {}, node, field, value);
  return {
    ...s, config, ready: networkAnswer(s.lan!.data, s.links, config, s.mounted),
    lan: { ...s.lan!, line: undefined, all: undefined },
  };
}
const changed = (before: NavState, state: NavState): NavResult =>
  ({ state, effect: null, changed: JSON.stringify(before.config ?? {}) !== JSON.stringify(state.config ?? {}) });

function mainView(s: NavState): LanView {
  const { data } = s.lan!, config = s.config ?? {}, { one, many, send } = pieceOf(data.system);
  const bad = badNodes(data, config);
  const rows: LanRow[] = [
    ...devices(data).map((n): LanRow => ({
      text: tr("Configura: {0}", nodeName(data, n)), sub: addressLines(n, config).join(", ") || undefined, tone: bad.includes(n) ? "err" : undefined,
      run: (x) => stay(open(x, { id: "device", node: n.id, up: here(x) })),
    })),
    { text: tr("Prova la rete"), center: true, run: (x) => stay(open(x, { id: "ping", up: here(x) })) },
    { text: send, center: true, send: true, dim: bad.length > 0, run: (x) => ({ state: x, effect: bad.length ? null : "submit", changed: false }) },
    { text: tr("Chiedi aiuto"), center: true, run: (x) => ({ state: x, effect: "hint", changed: false }) },
    ...s.links.map((l, i): LanRow => ({ text: `${i + 1}. ${linkName(data, l)}`, info: true })),
  ];
  if (!s.links.length) rows.push({ text: tr("Nessun {0} posato. Chiudi e posa i {1} sulla parete.", one, many), info: true });
  const note = bad.length ? tr("Prima di consegnare correggi i campi segnati: {0}.", bad.map((n) => nodeName(data, n)).join(", ")) : undefined;
  return { rows, cols: 1, note };
}

function fieldRow(s: NavState, node: NetworkNode, field: NetworkField, allFixed: boolean): LanRow {
  const value = valueOf(s.config ?? {}, node, field), list = choices(field), error = fieldError(field, value);
  const shown = list?.find((o) => o.id === value)?.label ?? (value || tr("vuoto"));
  const row: LanRow = { text: `${field.label}: ${shown}`, sub: error ?? undefined, tone: error ? "err" : undefined };
  if (field.locked) return { ...row, dim: true, sub: row.sub ?? (allFixed ? undefined : tr("Già configurato")) };
  const set = (x: NavState, v: string) => change(x, node, field, v);
  if (!list) {
    const inputMode = field.kind === "ip" ? "decimal" : "text";
    return {
      ...row, write: (x, text) => set(x, cleanValue(text)),
      run: (x) => ({ state: x, effect: "edit", changed: false, edit: { line: x.cursor + 1, text: value, label: `${nodeName(x.lan!.data, node)}, ${field.label}`, inputMode } }),
    };
  }
  // due sole scelte: un interruttore
  if (list.length === 2) return { ...row, run: (x) => changed(x, set(x, list[value === list[0].id ? 1 : 0].id)) };
  return {
    ...row,
    run: (x) => stay(open(x, {
      id: "pick", title: `${nodeName(x.lan!.data, node)}, ${field.label}`, value, options: list, up: here(x),
      set: (y, v) => changed(y, set(y, v)),
    }, Math.max(0, list.findIndex((o) => o.id === value)))),
  };
}

function deviceView(s: NavState, page: LanPage & { id: "device" }): LanView {
  const { data } = s.lan!, node = data.nodes.find((n) => n.id === page.node)!;
  const fields = shownFields(node, s.config ?? {});
  const fixed = fields.every((f) => f.locked);
  const title = tr("Configurazione di {0}", nodeName(data, node));
  return {
    rows: [...fields.map((f) => fieldRow(s, node, f, fixed)), backRow(page.up)],
    cols: fields.every((f) => f.kind === "vlan") ? 2 : 1,
    title: fixed ? `${title}. ${tr("Già configurato: puoi leggerlo, non cambiarlo.")}` : title,
  };
}

function pickHost(s: NavState, end: "from" | "to", title: string): NavResult {
  const { data } = s.lan!, ends = pingEnds(data);
  const options = (end === "from" ? ends.hosts : ends.targets).map((n) => ({ id: n.id, label: nodeName(data, n) }));
  const value = s.lan![end], up = here(s);
  const set = (x: NavState, id: string) => stay({ ...x, lan: { ...x.lan!, [end]: id } });
  return stay(open(s, { id: "pick", title, value, options, set, up }, Math.max(0, options.findIndex((o) => o.id === value))));
}

function pingView(s: NavState, page: LanPage & { id: "ping" }): LanView {
  const { data, from, to, line, all } = s.lan!;
  const name = (id: string) => { const n = data.nodes.find((x) => x.id === id); return n ? nodeName(data, n) : tr("- scegli -"); };
  const run = (a: string, b: string) => ping(data.nodes, s.links, s.config ?? {}, a, b);
  const ready = !!from && !!to && from !== to;
  const tests = data.tests ?? [], met = tests.filter((t, i) => all?.[i].ok === t.ok).length;
  const info = (text: string): LanRow => ({ text, info: true });
  const rows: LanRow[] = [
    { text: `${tr("Ping da")}: ${name(from)}`, run: (x) => pickHost(x, "from", tr("Ping da")) },
    { text: `${tr("a")}: ${name(to)}`, run: (x) => pickHost(x, "to", tr("a")) },
    { text: "Ping", center: true, dim: !ready, run: (x) => stay(ready ? { ...x, lan: { ...x.lan!, line: { from, to, result: run(from, to) } } } : x) },
  ];
  if (line) rows.push(info(`${name(line.from)}> ping ${name(line.to)}`), ...pingLines(name(line.to), line.result).map(info));
  if (tests.length) {
    rows.push({ text: tr("Prova tutte le richieste"), center: true, run: (x) => stay({ ...x, lan: { ...x.lan!, all: tests.map((t) => run(t.from, t.to)) } }) });
    if (all) rows.push(info(tr("Richieste rispettate: {0} di {1}.", met, tests.length)));
    rows.push(...tests.map((t, i): LanRow => {
      const result = all?.[i];
      if (!result) return info(t.label);
      const good = result.ok === t.ok;
      return { text: `${good ? "✓" : "!"} ${t.label}`, sub: `${good ? tr("Come richiesto") : tr("Non come richiesto")}: ${outcome(result)}`, info: true, tone: good ? "ok" : "err" };
    }));
  }
  rows.push(backRow(page.up));
  return { rows, cols: 1, title: tr("Prova quante volte vuoi: queste prove non contano come tentativi. Conta solo la consegna.") };
}

function pickView(page: LanPage & { id: "pick" }): LanView {
  const rows = page.options.map((o): LanRow => ({
    text: o.label, on: o.id === page.value,
    run: (s) => { const r = page.set(s, o.id); return { ...r, state: goUp(r.state, page.up) }; },
  }));
  return { rows: [...rows, backRow(page.up)], cols: page.options.length > 6 ? 2 : 1, title: page.title };
}

export function lanView(s: NavState): LanView {
  const { page } = s.lan!;
  if (page.id === "device") return deviceView(s, page);
  if (page.id === "ping") return pingView(s, page);
  return page.id === "pick" ? pickView(page) : mainView(s);
}

/** "Leggi tutto" (cursore -1) e la chiusura dalla prima pagina li gestisce navPress. */
export function lanPress(s: NavState, p: PadPress): NavResult {
  const { page } = s.lan!;
  if (p === "back") return page.id === "main" ? stay(s) : stay(goUp(s, page.up));
  const { rows } = lanView(s);
  if (p === "use") return rows[s.cursor]?.run?.(s) ?? stay(s);
  const cursor = Math.max(0, Math.min(rows.length - 1, s.cursor + (p === "up" || p === "left" ? -1 : 1)));
  return stay(cursor === s.cursor ? s : { ...s, cursor });
}
