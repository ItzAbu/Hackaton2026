// "Impara giocando": simulatore di un impianto elettrico in bassa tensione e spiegazione degli errori.
// Unisce i morsetti in nodi elettrici per ogni posizione dei comandi e guarda dove arrivano fase, neutro e terra.
// Non confronta i cavi con quelli della soluzione: dalla soluzione prende solo che cosa l'impianto deve fare.
import { nodeName, terminalName } from "../game/puzzles/network/links";
import { builtData } from "../game/puzzles/network/mounts";
import type { Lang } from "../lang";
import type { NetworkData, NetworkLink, NetworkNode } from "../types/api";
import { colorOf, sectionOf } from "./electric-parts";
import type { Build, Problem } from "./types";

// ---------------------------------------------------------------- Simulatore
type Pair = [string, string];
/** Comandi: morsetti uniti nelle due posizioni. Il relè passo-passo cambia posizione quando la bobina riceve corrente. */
const CONTACTS: Record<string, [Pair[], Pair[]]> = {
  interruttore: [[], [["1", "2"]]],
  pulsante: [[], [["1", "2"]]],
  deviatore: [[["C", "1"]], [["C", "2"]]],
  invertitore: [[["1", "3"], ["2", "4"]], [["1", "4"], ["2", "3"]]],
  rele: [[], [["1", "2"]]],
};
/** Deviatori e invertitori non hanno una posizione "acceso": le due si possono scambiare. */
const TWO_WAY = ["deviatore", "invertitore"];
const POLES: Record<string, Pair[]> = Object.fromEntries(["magnetotermico", "differenziale"].map((t) => [t, [["in-L", "out-L"], ["in-N", "out-N"]]]));
const LOADS: Record<string, Pair> = { lampada: ["L", "N"], presa: ["L", "N"], rele: ["A1", "A2"] };

export type Positions = Record<string, 0 | 1>;
export interface LoadState {
  /** alimentato: fase da una parte, neutro dall'altra */
  on: boolean;
  /** la corrente passa solo attraverso un altro apparecchio: in serie */
  dim: boolean;
  /** spento, ma con la fase su un morsetto, anche attraverso il filamento di un'altra lampada */
  live: boolean;
}
export interface State {
  positions: Positions;
  /** che cosa arriva a un morsetto: "" oppure L, N, PE, anche insieme ("L N") */
  at: (ref: string) => string;
  /** nodo elettrico: uguale per i morsetti uniti in questa posizione */
  net: (ref: string) => string;
  short: boolean;
  loads: Record<string, LoadState>;
}

const has = (where: string, what: string) => where.split(" ").includes(what);
const refs = (id: string, pairs: Pair[]): Pair[] => pairs.map(([a, b]) => [`${id}.${a}`, `${id}.${b}`]);

/** Nodo elettrico di ogni morsetto. Senza posizioni contano solo i fili; open è una protezione aperta. */
function nets(nodes: NetworkNode[], links: NetworkLink[], positions?: Positions, open?: string): (ref: string) => string {
  const pairs = links.map((l): Pair => [l.from, l.to]);
  if (positions) for (const { id, type } of nodes) {
    if (CONTACTS[type]) pairs.push(...refs(id, CONTACTS[type][positions[id] ?? 0]));
    if (POLES[type] && id !== open) pairs.push(...refs(id, POLES[type]));
  }
  const root = new Map<string, string>();
  const find = (ref: string): string => { const up = root.get(ref); return up === undefined ? ref : find(up); };
  for (const [a, b] of pairs) { const x = find(a), y = find(b); if (x !== y) root.set(x, y); }
  return find;
}

function read(nodes: NetworkNode[], links: NetworkLink[], positions?: Positions, open?: string): State {
  const net = nets(nodes, links, positions, open);
  const boards = nodes.filter((n) => n.type === "quadro");
  const sources = ["L", "N", "PE"].map((s) => [s, new Set(boards.map((b) => net(`${b.id}.${s}`)))] as const);
  const onNet = (x: string) => sources.filter(([, at]) => at.has(x)).map(([s]) => s).join(" ");
  const at = (ref: string) => onNet(net(ref));
  const loads = nodes.filter((n) => LOADS[n.type]).map(({ id, type }) => ({ id, type, ends: refs(id, [LOADS[type]])[0].map(net) }));
  /** sorgenti raggiungibili da un nodo passando dentro altri apparecchi (una presa vuota non fa passare corrente) */
  const through = (from: string, skip: string) => {
    const seen = new Set([from]);
    for (const x of seen) if (!onNet(x)) for (const l of loads) if (l.id !== skip && l.type !== "presa" && l.ends.includes(x)) l.ends.forEach((e) => seen.add(e));
    return [...seen].map(onNet).join(" ");
  };
  return {
    positions: positions ?? {}, at, net,
    short: boards.some((b) => has(at(`${b.id}.L`), "N")),
    loads: Object.fromEntries(loads.map(({ id, ends: [a, b] }) => {
      const fed = (x: string, y: string) => (has(x, "L") && has(y, "N")) || (has(x, "N") && has(y, "L"));
      const on = a !== b && fed(onNet(a), onNet(b));
      const ways = [through(a, id), through(b, id)] as const;
      const dim = a !== b && !on && !(onNet(a) && onNet(b)) && fed(...ways);
      return [id, { on, dim, live: !on && !dim && has(ways.join(" "), "L") }];
    })),
  };
}

/** Uno stato per ogni posizione possibile dei comandi. */
export function simulate(nodes: NetworkNode[], links: NetworkLink[]): State[] {
  const relays = nodes.filter((n) => n.type === "rele").map((n) => n.id);
  let moving: string[] = []; // relè con una bobina che può ricevere corrente
  for (;;) {
    const controls = nodes.filter((n) => CONTACTS[n.type] && (n.type !== "rele" || moving.includes(n.id))).map((n) => n.id);
    const states = Array.from({ length: 2 ** controls.length }, (_, i) =>
      read(nodes, links, Object.fromEntries(controls.map((id, k) => [id, ((i >> k) & 1) as 0 | 1]))));
    const next = relays.filter((id) => moving.includes(id) || states.some((s) => s.loads[id].on));
    if (next.length === moving.length) return states;
    moving = next;
  }
}

const flip = (p: Positions, id: string): Positions => ({ ...p, [id]: p[id] ? 0 : 1 });
const same = (a: Positions, b: Positions) => Object.keys(a).every((id) => a[id] === (b[id] ?? 0));

/** Comandi che cambiano davvero lo stato di un apparecchio. */
export const commandsOf = (states: State[], load: string): string[] => Object.keys(states[0].positions).filter((id) =>
  states.some((s) => s.loads[load].on !== states.find((o) => same(flip(s.positions, id), o.positions))!.loads[load].on));

/** true se l'apparecchio si accende nelle stesse posizioni, a parte il verso di deviatori e invertitori. */
function sameBehaviour(built: State[], wanted: State[], load: string, twoWay: string[]): boolean {
  return Array.from({ length: 2 ** twoWay.length }, (_, i) => twoWay.filter((_, k) => (i >> k) & 1)).some((turned) =>
    built.every((s) => {
      const positions = turned.reduce(flip, s.positions);
      return s.loads[load].on === wanted.find((o) => same(o.positions, positions))?.loads[load].on;
    }));
}

export type Guard = "ok" | "phase-only" | "neutral-only" | "none" | "poles" | "reversed";
/** Come passa la linea di un apparecchio acceso da una protezione: si apre la protezione e si guarda che cosa arriva ancora. */
export function guardOf(nodes: NetworkNode[], links: NetworkLink[], state: State, load: string, guard: string): Guard {
  const { type } = nodes.find((n) => n.id === load)!;
  const cut = read(nodes, links, state.positions, guard);
  const [phase, neutral] = ["L", "N"].map((s) => !LOADS[type].some((t) => has(cut.at(`${load}.${t}`), s)));
  if (!phase || !neutral) return phase ? "phase-only" : neutral ? "neutral-only" : "none";
  if (has(state.at(`${guard}.in-N`), "L")) return "poles";
  return has(cut.at(`${guard}.out-L`), "L") ? "reversed" : "ok";
}

/** Terra di lampade e prese: diretta dal quadro, interrotta da un comando o da una protezione, oppure assente. */
export function earthOf(nodes: NetworkNode[], links: NetworkLink[], states: State[], load: string): "ok" | "broken" | "missing" {
  if (has(read(nodes, links).at(`${load}.PE`), "PE")) return "ok";
  return states.some((s) => has(s.at(`${load}.PE`), "PE")) ? "broken" : "missing";
}

/** Morsetti dove un filo arriva e non può proseguire: giunzioni con un filo solo, comandi e protezioni collegati a metà. */
export function deadEnds(nodes: NetworkNode[], links: NetworkLink[]): string[] {
  const wires = (ref: string) => links.filter((l) => l.from === ref || l.to === ref).length;
  return nodes.flatMap(({ id, type, terminals }) => {
    if (type === "scatola") return terminals.map((t) => `${id}.${t.id}`).filter((ref) => wires(ref) === 1);
    // un gruppo per ogni strada: i due poli di una protezione sono separati
    const ways = POLES[type]?.map((pole) => [pole]) ?? (CONTACTS[type] ? [CONTACTS[type].flat()] : []);
    return ways.flatMap((way) => {
      const pairs = refs(id, way);
      return pairs.some(([a, b]) => wires(a) && wires(b)) ? [] : [...new Set(pairs.flat())].filter(wires);
    });
  });
}

// ---------------------------------------------------------------- Spiegazione
type Words = [what: string, why: string, look: string];

/** Che cosa fa un pezzo, per spiegare perché lì non va bene. */
const DOES: Record<string, [it: string, en: string]> = {
  interruttore: ["L'interruttore apre e chiude una strada sola, e resta come lo lasci.", "A switch opens and closes a single path, and stays where you leave it."],
  pulsante: ["Il pulsante chiude solo finché lo premi: quando togli il dito, la luce si spegne.", "A push button only closes while you press it: take your finger off and the light goes out."],
  deviatore: ["Il deviatore sposta la fase da una strada a un'altra: serve quando i comandi sono più di uno.", "A two-way switch moves the live from one path to another: you need it when there is more than one control."],
  invertitore: ["L'invertitore incrocia due fili: serve solo in mezzo a due deviatori.", "An intermediate switch crosses two wires: it only belongs between two two-way switches."],
  lampada: ["La lampada fa luce, non comanda e non dà corrente ad altri apparecchi.", "A lamp gives light: it does not control anything and does not feed other appliances."],
  presa: ["La presa dà corrente a ciò che ci inserisci: da sola non fa luce e non comanda niente.", "A socket feeds whatever you plug in: by itself it gives no light and controls nothing."],
};

const TEXT = {
  it: {
    and: " e ", quote: ["«", "»"], section: (mm: number) => `${mm} mm²`.replace(".", ","),
    empty: (): Words => ["Non c'è ancora nessun filo.", "Senza fili la corrente non arriva da nessuna parte.", "Parti dalla fase: dal morsetto L verso il comando."],
    short: (when: string, wire: string, control: string): Words => [
      when ? `Corto circuito in una posizione di ${when}: la fase tocca il neutro.` : "Corto circuito: la fase tocca il neutro.",
      `${control ? `Tra fase e neutro c'è solo ${control}, e un comando chiuso è come un filo. ` : ""}Senza una lampada in mezzo la corrente diventa altissima. Il filo si scalda in un attimo e deve scattare la protezione.`,
      wire ? `Guarda il filo ${wire}: da una parte c'è la fase, dall'altra il neutro.` : "Segui la fase dal quadro. Prima di tornare sul neutro deve attraversare una lampada.",
    ],
    "earth-fault": (load: string, wire: string): Words => [
      load ? `Il morsetto di terra va in tensione: ${load}.` : "La fase tocca la terra.",
      load ? "La fase arriva alle parti metalliche. Chi le tocca prende la scossa." : "La corrente scappa verso terra e deve scattare il differenziale. Se non scatta, le parti metalliche restano in tensione.",
      wire ? `Guarda il filo ${wire}: unisce la fase e la terra.` : "Controlla i morsetti PE: ci arriva solo la terra che parte dal quadro.",
    ],
    "neutral-earth": (wire: string): Words => [
      "Il neutro è collegato alla terra.",
      "Una parte della corrente torna dalla terra e passa dalle parti metalliche. Il differenziale deve scattare.",
      wire ? `Guarda il filo ${wire}: unisce il neutro e la terra.` : "Tieni separati i due percorsi: N con N, PE con PE.",
    ],
    "earth-return": (load: string, wire: string): Words => [
      `La terra è usata come filo di lavoro: ${load}.`,
      "La terra non porta corrente quando tutto funziona: serve solo in caso di guasto. Usata così fa scattare il differenziale.",
      wire ? `Guarda il filo ${wire}: la terra va al morsetto PE.` : "Dal PE del quadro si va solo ai morsetti PE.",
    ],
    "neutral-switched": (load: string, control: string): Words => [
      `Da spento resta in tensione: ${load}.`,
      `${control} interrompe il neutro, non la fase. La luce si spegne, ma la fase arriva ancora: chi cambia la lampadina può prendere la scossa.`,
      `Porta la fase a ${control} e da lì al morsetto L. Il neutro va al morsetto N senza passare dai comandi.`,
    ],
    protection: (kind: Guard, guard: string, load: string): Words => ({
      "phase-only": ["Il neutro salta la protezione", `Con ${guard} abbassato il neutro resta collegato. Un differenziale, poi, vede uscire corrente che non rientra e scatta senza un guasto.`],
      "neutral-only": ["La fase salta la protezione", `Con ${guard} abbassato la fase resta in linea. Se c'è un guasto, nessuno la stacca.`],
      none: ["La linea salta la protezione", `${guard} non protegge questa linea: se c'è un guasto, non la stacca.`],
      poles: ["Fase e neutro sono scambiati nella protezione", `In ${guard} la fase passa dal polo N. In alcuni modelli quel polo non è protetto.`],
      reversed: ["La protezione è alla rovescia", `In ${guard} la linea entra dalle uscite. La traccia e i morsetti chiedono il contrario.`], ok: ["", ""],
    } as Record<Guard, [string, string]>)[kind].map((x, i) => (i ? x : `${x}: ${load}.`)).concat(
      `Dal quadro entra in ${guard} con L su Ingresso L e N su Ingresso N. Dalla parte opposta parti solo dalle uscite.`) as Words,
    on: (load: string, control: string): Words => [
      `Sempre in funzione: ${load}.`,
      control ? `La corrente ci arriva anche senza passare da ${control}.` : "La corrente ci arriva in ogni posizione dei comandi.",
      control ? `Segui la fase all'indietro, dalla lampada al quadro: ogni strada deve passare da ${control}.` : "Segui la fase all'indietro fino al quadro.",
    ],
    series: (load: string): Words => [
      `Poca luce, o niente luce: ${load}.`,
      "Gli apparecchi sono in serie: la corrente li attraversa uno dopo l'altro e la tensione si divide.",
      "Mettili in parallelo: a ognuno arrivano la sua fase e il suo neutro.",
    ],
    off: (load: string, missing: string): Words => [
      `Non funziona mai: ${load}.`,
      { L: "Non arriva la fase, in nessuna posizione dei comandi.", N: "Non arriva il neutro: la corrente non ha la strada per tornare.", "L N": "Non arrivano né la fase né il neutro." }[missing]
        ?? "Fase e neutro non arrivano mai insieme: quando c'è una manca l'altro.",
      `Parti dal morsetto ${missing === "N" ? "N" : "L"} e segui il filo all'indietro, fino al quadro. Dove si interrompe la strada?`,
    ],
    control: (load: string, now: string, wanted: string, twoWay: boolean): Words => {
      if (!wanted) return [`Senza corrente in una posizione di ${now}: ${load}.`, "È collegata dopo un comando, ma deve funzionare sempre.", `Prendi la fase prima di ${now}, non dopo.`];
      if (now !== wanted) return [`Il comando non è quello giusto: ${load}.`, `${now ? `Risponde a ${now}` : "Non risponde a nessun comando"}. Deve rispondere a ${wanted}.`, `Segui il filo che esce da ${wanted}: dove arriva?`];
      return [
        `Il comando non funziona da tutte le posizioni: ${load}.`,
        `Ogni manovra di ${wanted} deve cambiare lo stato della luce. Qui, in certe posizioni, non succede niente.`,
        twoWay ? "Un Comune riceve la fase, l'altro Comune va alla lampada. Tra i deviatori passano due fili, sui morsetti 1 e 2."
          : "Prova ogni posizione dei comandi e segui la fase: dove si interrompe?",
      ];
    },
    swapped: (load: string): Words => [
      `Fase e neutro sono scambiati: ${load}.`,
      "Funziona, ma la fase finisce sul morsetto N. In un portalampada a vite può arrivare sulla parte filettata, facile da toccare.",
      "Rispetta le lettere: la fase va su L, il neutro su N.",
    ],
    "earth-broken": (load: string): Words => [
      `La terra può interrompersi: ${load}.`, "Il filo di terra passa da un comando o da una protezione. Quando si apre, la protezione delle persone sparisce.",
      "La terra va dritta: dal PE del quadro al PE dell'apparecchio.",
    ],
    "earth-missing": (load: string): Words => [
      `Manca la terra: ${load}.`, "L'impianto funziona lo stesso, e proprio per questo non te ne accorgi. Se un filo si stacca e tocca il metallo, la terra porta via la corrente e fa scattare la protezione.",
      "Collega il PE del quadro al PE di ogni apparecchio.",
    ],
    color: (list: string, kind: string): Words => [
      `Colore sbagliato: ${list}.`,
      { earth: "Il giallo-verde è riservato alla terra. Chi lo vede pensa di poterlo toccare, e qui c'è altro.", pe: "Il filo di terra si riconosce dal giallo-verde. Con un altro colore qualcuno può scambiarlo.",
        phase: "Il blu segna il neutro. Chi apre la scatola non si aspetta la fase su quel filo.", neutral: "Il neutro è blu. Con un altro colore sembra una fase." }[kind]!,
      "Cambia il filo, non il percorso: fase marrone, nera o grigia, neutro blu, terra giallo-verde.",
    ],
    size: (list: string, wanted: string, thin: boolean): Words => [
      `Sezione sbagliata: ${list}.`,
      thin ? "Il filo è troppo sottile per questa linea: può scaldarsi prima che scatti la protezione." : "Il filo è più grosso di quello richiesto. Non scalda, ma costa di più e nei morsetti ci sta a fatica.",
      `La richiesta dice ${wanted}: leggi la misura sulla bobina.`,
    ],
    "dead-end": (list: string): Words => [`La strada si interrompe qui: ${list}.`, "In quel punto è collegato un lato solo: la corrente non può andare avanti, e quello che c'è dopo resta spento.", "Decidi che cosa va dall'altra parte e aggiungi il filo che manca. Se il filo non serve, toglilo."],
    "piece-missing": (where: string): Words => [`Manca un pezzo. ${where}.`, "Senza quel pezzo la strada della corrente non è completa.", "Rileggi la richiesta: che cosa deve stare in quel punto?"],
    "piece-wrong": (where: string, piece: string, does: string): Words => [`Il pezzo non è quello giusto: ${piece}. ${where}.`, does || "Quel pezzo fa un altro lavoro.", "Rileggi che cosa deve fare l'impianto in quel punto, poi cambia il pezzo."],
    "piece-extra": (where: string, piece: string): Words => [`C'è un pezzo di troppo: ${piece}. ${where}.`, "La richiesta non lo prevede.", "Smontalo e lascia libero il punto."],
  },
  en: {
    and: " and ", quote: ["“", "”"], section: (mm: number) => `${mm} mm²`,
    empty: (): Words => ["There are no wires yet.", "Without wires the current cannot get anywhere.", "Start with the live: from terminal L towards the switch."],
    short: (when: string, wire: string, control: string): Words => [
      when ? `Short circuit in one position of ${when}: the live touches the neutral.` : "Short circuit: the live touches the neutral.",
      `${control ? `Between live and neutral there is only ${control}, and a closed switch is just like a wire. ` : ""}With no lamp in between, the current becomes huge. The wire heats up in an instant and the protection has to trip.`,
      wire ? `Look at the wire ${wire}: one end is live, the other is neutral.` : "Follow the live from the board. Before it returns on the neutral it must go through a lamp.",
    ],
    "earth-fault": (load: string, wire: string): Words => [
      load ? `The earth terminal becomes live: ${load}.` : "The live touches the earth.",
      load ? "The live reaches the metal parts. Anyone who touches them gets a shock." : "The current leaks to earth and the RCD has to trip. If it does not, the metal parts stay live.",
      wire ? `Look at the wire ${wire}: it joins live and earth.` : "Check the PE terminals: only the earth from the board should get there.",
    ],
    "neutral-earth": (wire: string): Words => [
      "The neutral is connected to the earth.",
      "Part of the current returns through the earth and flows through the metal parts. The RCD has to trip.",
      wire ? `Look at the wire ${wire}: it joins neutral and earth.` : "Keep the two paths apart: N with N, PE with PE.",
    ],
    "earth-return": (load: string, wire: string): Words => [
      `The earth is used as a working wire: ${load}.`,
      "The earth carries no current when all is well: it is only there for faults. Used like this it trips the RCD.",
      wire ? `Look at the wire ${wire}: the earth goes to terminal PE.` : "From the board's PE you only go to PE terminals.",
    ],
    "neutral-switched": (load: string, control: string): Words => [
      `Still live when switched off: ${load}.`,
      `${control} breaks the neutral, not the live. The light goes out, but the live is still there: whoever changes the bulb can get a shock.`,
      `Take the live to ${control} and from there to terminal L. The neutral goes to terminal N without passing through any switch.`,
    ],
    protection: (kind: Guard, guard: string, load: string): Words => ({
      "phase-only": ["The neutral bypasses the protection", `With ${guard} off, the neutral stays connected. An RCD would also see current going out and not coming back, and trip without a fault.`],
      "neutral-only": ["The live bypasses the protection", `With ${guard} off, the line stays live. If there is a fault, nothing disconnects it.`],
      none: ["The line bypasses the protection", `${guard} does not protect this line: if there is a fault, it does not disconnect it.`],
      poles: ["Live and neutral are swapped in the protection", `In ${guard} the live goes through the N pole. In some models that pole is not protected.`],
      reversed: ["The protection is upside down", `In ${guard} the line enters through the outputs. The task and the terminals ask for the opposite.`], ok: ["", ""],
    } as Record<Guard, [string, string]>)[kind].map((x, i) => (i ? x : `${x}: ${load}.`)).concat(
      `From the board, enter ${guard} with L on Input L and N on Input N. On the other side, start only from the outputs.`) as Words,
    on: (load: string, control: string): Words => [
      `Always on: ${load}.`,
      control ? `The current also gets there without passing through ${control}.` : "The current gets there in every position of the switches.",
      control ? `Follow the live backwards, from the lamp to the board: every path must go through ${control}.` : "Follow the live backwards to the board.",
    ],
    series: (load: string): Words => [
      `Little light, or none: ${load}.`,
      "The appliances are in series: the current goes through them one after the other and the voltage is shared.",
      "Put them in parallel: each one gets its own live and its own neutral.",
    ],
    off: (load: string, missing: string): Words => [
      `Never works: ${load}.`,
      { L: "The live does not arrive, in any position of the switches.", N: "The neutral does not arrive: the current has no way back.", "L N": "Neither the live nor the neutral arrives." }[missing]
        ?? "Live and neutral never arrive together: when one is there the other is missing.",
      `Start from terminal ${missing === "N" ? "N" : "L"} and follow the wire backwards to the board. Where does the path break?`,
    ],
    control: (load: string, now: string, wanted: string, twoWay: boolean): Words => {
      if (!wanted) return [`No power in one position of ${now}: ${load}.`, "It is connected after a switch, but it must always work.", `Take the live before ${now}, not after it.`];
      if (now !== wanted) return [`The wrong control: ${load}.`, `${now ? `It responds to ${now}` : "It does not respond to any control"}. It must respond to ${wanted}.`, `Follow the wire that leaves ${wanted}: where does it go?`];
      return [
        `The control does not work from every position: ${load}.`,
        `Every operation of ${wanted} must change the state of the light. Here, in some positions, nothing happens.`,
        twoWay ? "One Common gets the live, the other Common goes to the lamp. Two wires run between the two-way switches, on terminals 1 and 2."
          : "Try every position of the switches and follow the live: where does it break?",
      ];
    },
    swapped: (load: string): Words => [
      `Live and neutral are swapped: ${load}.`,
      "It works, but the live ends up on terminal N. In a screw lampholder it can reach the threaded part, which is easy to touch.",
      "Follow the letters: live to L, neutral to N.",
    ],
    "earth-broken": (load: string): Words => [
      `The earth can be interrupted: ${load}.`, "The earth wire goes through a switch or a protective device. When that opens, people are no longer protected.",
      "The earth goes straight: from the board's PE to the appliance's PE.",
    ],
    "earth-missing": (load: string): Words => [
      `The earth is missing: ${load}.`, "The installation works anyway, and that is exactly why you do not notice. If a wire comes loose and touches metal, the earth carries the current away and makes the protection trip.",
      "Connect the board's PE to the PE of every appliance.",
    ],
    color: (list: string, kind: string): Words => [
      `Wrong colour: ${list}.`,
      { earth: "Green-and-yellow is reserved for the earth. Whoever sees it thinks it is safe to touch, and here it is something else.", pe: "The earth wire is recognised by its green-and-yellow. In another colour someone may mistake it.",
        phase: "Blue marks the neutral. Whoever opens the box does not expect that wire to be live.", neutral: "The neutral is blue. In another colour it looks like a live." }[kind]!,
      "Change the wire, not the route: live brown, black or grey, neutral blue, earth green-and-yellow.",
    ],
    size: (list: string, wanted: string, thin: boolean): Words => [
      `Wrong size: ${list}.`,
      thin ? "The wire is too thin for this line: it can overheat before the protection trips." : "The wire is thicker than requested. It does not overheat, but it costs more and barely fits in the terminals.",
      `The task says ${wanted}: read the size on the reel.`,
    ],
    "dead-end": (list: string): Words => [`The path breaks here: ${list}.`, "Only one side is connected at that point: the current cannot go on, and whatever comes next stays off.", "Decide what goes on the other side and add the missing wire. If you do not need the wire, remove it."],
    "piece-missing": (where: string): Words => [`A part is missing. ${where}.`, "Without that part the path of the current is not complete.", "Read the task again: what goes in that spot?"],
    "piece-wrong": (where: string, piece: string, does: string): Words => [`This is not the right part: ${piece}. ${where}.`, does || "That part does a different job.", "Read again what the installation has to do in that spot, then change the part."],
    "piece-extra": (where: string, piece: string): Words => [`There is one part too many: ${piece}. ${where}.`, "The task does not ask for it.", "Remove it and leave the spot free."],
  },
};

/** L, N o PE scritto sul morsetto, "" se non dice niente (interruttori). */
const letterOf = (ref: string): string => /[.-](L|N|PE)$/.exec(ref)?.[1] ?? "";
const EARTHED = ["quadro", "lampada", "presa"];

/**
 * Che cosa non va nell'impianto, dal più pericoloso al meno grave; elenco vuoto = fa quello che chiede la traccia.
 * solution è un impianto giusto qualsiasi: si guarda che cosa fa (chi comanda che cosa, protezioni, sezioni), non come sono messi i fili.
 */
export function explain(data: NetworkData, solution: Build, build: Build, lang: Lang): Problem[] {
  const T = TEXT[lang], { links } = build;
  const full = builtData(data, build.mounted), wanted = builtData(data, solution.mounted).nodes;
  const wired = (id: string) => links.some((l) => l.from.startsWith(`${id}.`) || l.to.startsWith(`${id}.`));
  // un pezzo di troppo senza fili si segnala, ma non fa parte dell'impianto
  const nodes = full.nodes.filter((n) => wired(n.id) || !(n.id in build.mounted) || solution.mounted[n.id]);
  const problem = (id: string, [what, why, look]: Words): Problem => ({ id, what, why, look });
  const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + T.and + xs.at(-1));
  const names = (ids: string[]) => list(ids.map((id) => nodeName(full, nodes.find((n) => n.id === id)!)));
  /** nomi dentro una frase, tra virgolette */
  const quoted = (ids: string[]) => list(ids.map((id) => T.quote.join(names([id]))));
  const wire = (l?: NetworkLink) => (l ? `${terminalName(full, l.from)} – ${terminalName(full, l.to)}` : "");

  // Pezzi: se uno manca o è sbagliato, luce spenta e fili fermi sono solo conseguenze
  const pieces = (data.mounts ?? []).flatMap(({ id, label }): Problem[] => {
    const now = build.mounted[id], right = solution.mounted[id];
    if (now === right) return [];
    const name = data.stock?.find((s) => s.type === now)?.label ?? now;
    return [!now ? problem(`piece-missing-${id}`, T["piece-missing"](label)) : right ? problem(`piece-wrong-${id}`, T["piece-wrong"](label, name, DOES[now]?.[lang === "it" ? 0 : 1] ?? ""))
      : problem(`piece-extra-${id}`, T["piece-extra"](label, name))];
  });
  if (!links.length) return pieces.length ? pieces : [problem("empty", T.empty())];
  const piecesOk = (data.mounts ?? []).every(({ id }) => build.mounted[id] === solution.mounted[id]
    || (!solution.mounted[id] && !wired(id)));

  const states = simulate(nodes, links);
  const loads = nodes.filter((n) => LOADS[n.type]).map((n) => n.id);
  const earthed = nodes.filter((n) => EARTHED.includes(n.type)).map((n) => n.id);
  const users = earthed.filter((id) => loads.includes(id));

  // Pericoli: finché ce n'è uno il resto non si può provare, quindi si mostra solo il primo
  const danger = (id: string, bad: (s: State) => boolean, letters: string[], words: (s: State, wire: string) => Words): Problem | undefined => {
    const state = states.find(bad);
    if (!state) return undefined;
    // colpevole: un filo tra due lettere diverse, che tolto da solo fa sparire il pericolo
    const guilty = links.find((l) => letters.includes([letterOf(l.from), letterOf(l.to)].sort().join("-")) && !bad(read(nodes, links.filter((o) => o !== l), state.positions)));
    return problem(id, words(state, wire(guilty)));
  };
  const onCase = (s: State, what: string) => users.filter((id) => has(s.at(`${id}.PE`), what) && !has(s.at(`${id}.PE`), "PE"));
  const boardPE = (s: State) => nodes.filter((n) => n.type === "quadro").map((n) => s.at(`${n.id}.PE`)).join(" ");
  const onEarth = (s: State) => users.filter((id) => LOADS[nodes.find((n) => n.id === id)!.type].some((t) => s.at(`${id}.${t}`) === "PE"));
  const first = danger("short", (s) => s.short, ["L-N"], (s, w) => {
    const breaks = Object.keys(s.positions).filter((id) => !read(nodes, links, flip(s.positions, id)).short);
    return T.short(quoted(breaks), w, w ? "" : quoted(breaks));
  }) ?? danger("earth-fault", (s) => has(boardPE(s), "L") || onCase(s, "L").length > 0, ["L-PE"], (s, w) => T["earth-fault"](names(onCase(s, "L")), w))
    ?? danger("neutral-earth", (s) => has(boardPE(s), "N") || onCase(s, "N").length > 0, ["N-PE"], (_, w) => T["neutral-earth"](w))
    ?? danger("earth-return", (s) => onEarth(s).length > 0, ["L-PE", "N-PE"], (s, w) => T["earth-return"](names(onEarth(s)), w));
  if (first) return [first, ...pieces];

  const found: Problem[] = [];
  /** un problema solo per gli apparecchi con la stessa causa */
  const group = (id: string, ids: string[], cause: (load: string) => string | null, words: (loads: string, cause: string) => Words) => {
    const causes = new Map<string, string[]>();
    for (const load of ids) { const c = cause(load); if (c !== null) causes.set(c, [...(causes.get(c) ?? []), load]); }
    [...causes].forEach(([c, ls], i) => found.push(problem(i ? `${id}-${i + 1}` : id, words(names(ls), c))));
  };
  const some = (load: string, test: (l: LoadState) => boolean) => states.some((s) => test(s.loads[load]));

  const onNeutral = loads.filter((id) => some(id, (l) => l.on) && some(id, (l) => l.live));
  group("neutral-switched", onNeutral, (id) => quoted(commandsOf(states, id)), T["neutral-switched"]);

  const goal = simulate(wanted, solution.links);
  const twoWay = nodes.filter((n) => TWO_WAY.includes(n.type)).map((n) => n.id);
  const wrong = piecesOk ? loads.filter((id) => !onNeutral.includes(id) && !sameBehaviour(states, goal, id, twoWay)) : [];

  // Protezioni, sugli apparecchi che per il resto funzionano
  const guards = nodes.filter((n) => POLES[n.type]).map((n) => n.id);
  const badGuards = guards.flatMap((guard) => loads.filter((id) => !wrong.includes(id)).flatMap((load): { guard: string; load: string; kind: Guard }[] => {
    const lit = states.find((s) => s.loads[load].on), litGoal = goal.find((s) => s.loads[load]?.on);
    const kind = lit ? guardOf(nodes, links, lit, load, guard) : "ok";
    const needed = litGoal && guardOf(wanted, solution.links, litGoal, load, guard) === "ok";
    return kind === "ok" || (kind === "none" && !needed) ? [] : [{ guard, load, kind }];
  }));
  if (badGuards.length) {
    const { guard, kind } = badGuards[0];
    found.push(problem("protection", T.protection(kind, quoted([guard]), names(badGuards.filter((b) => b.guard === guard && b.kind === kind).map((b) => b.load)))));
  }

  const ends = deadEnds(nodes, links);
  let endsMatter = false;
  /** true se quello che manca a un morsetto si è fermato in una strada interrotta: la causa è quella */
  const explained = (what: string, terminals: string[]) => {
    const found = ends.some((end) => states.some((s) => has(s.at(end), what) || terminals.some((t) => s.net(t) === s.net(end))));
    endsMatter ||= found;
    return found;
  };

  if (wrong.length) {
    const right = (id: string) => commandsOf(goal, id);
    const series = wrong.filter((id) => some(id, (l) => l.dim)), rest = wrong.filter((id) => !series.includes(id));
    if (series.length) found.push(problem("series", T.series(names(series))));
    group("on", rest, (id) => (states.every((s) => s.loads[id].on) ? quoted(right(id)) : null), T.on);
    group("off", rest, (id) => {
      if (some(id, (l) => l.on)) return null;
      const terminals = LOADS[nodes.find((n) => n.id === id)!.type].map((t) => `${id}.${t}`);
      const absent = ["L", "N"].filter((what) => !states.some((s) => terminals.some((t) => has(s.at(t), what))));
      const missing = absent.filter((what) => !explained(what, terminals.filter((t) => letterOf(t) === what)));
      return absent.length && !missing.length ? null : missing.join(" ");
    }, T.off);
    group("control", rest.filter((id) => some(id, (l) => l.on) && some(id, (l) => !l.on)), (id) => JSON.stringify([commandsOf(states, id), right(id)]), (ls, cause) => {
      const [now, want] = JSON.parse(cause) as string[][];
      return T.control(ls, quoted(now), quoted(want), want.some((id) => twoWay.includes(id)));
    });
  }

  const polesSwapped = badGuards.some((b) => b.kind === "poles");
  const works = !found.length && !endsMatter;
  const swapped = users.filter((id) => !onNeutral.includes(id) && !polesSwapped && states.some((s) => s.loads[id].on && has(s.at(`${id}.L`), "N")));
  if (swapped.length) found.push(problem("swapped", T.swapped(names(swapped))));

  const earth = users.map((id) => ({ id, state: earthOf(nodes, links, states, id) }));
  const broken = earth.filter((e) => e.state === "broken").map((e) => e.id);
  const noEarth = earth.filter((e) => e.state === "missing" && !explained("PE", [`${e.id}.PE`])).map((e) => e.id);
  if (broken.length) found.push(problem("earth-broken", T["earth-broken"](names(broken))));
  if (piecesOk && noEarth.length) found.push(problem("earth-missing", T["earth-missing"](names(noEarth))));

  // Colori: conta quello che il filo porta davvero. Se la strada è sbagliata, fase e neutro su fili del colore sbagliato sono una conseguenza
  const wiresOnly = nets(nodes, links);
  const peNets = new Set(earthed.map((id) => wiresOnly(`${id}.PE`)));
  const roleOf = (l: NetworkLink) => (peNets.has(wiresOnly(l.from)) ? "PE" : ["L", "N"].find((what) => states.some((s) => has(s.at(l.from), what))));
  const wrongColor = (l: NetworkLink) => {
    const color = colorOf(l.material), role = roleOf(l);
    if (color === "giallo-verde") return role === "PE" ? "" : "earth";
    return role === "PE" ? "pe" : role === "L" && color === "blu" ? "phase" : role === "N" && color !== "blu" ? "neutral" : "";
  };
  const kinds = works ? ["earth", "pe", "phase", "neutral"] : ["earth", "pe"];
  for (const kind of kinds) {
    const bad = links.filter((l) => wrongColor(l) === kind);
    if (!bad.length) continue;
    found.push(problem("color", T.color(list(links.filter((l) => kinds.includes(wrongColor(l))).map(wire)), kind)));
    break;
  }

  // Sezione: quella che la soluzione usa sugli stessi morsetti, o in tutto l'impianto se il morsetto è una giunzione
  const sizes = (ls: NetworkLink[]) => [...new Set(ls.map((l) => sectionOf(l.material)))].sort();
  const wantedSizes = (l: NetworkLink) => {
    const here = sizes(solution.links.filter((o) => [o.from, o.to].some((r) => r === l.from || r === l.to)));
    return here.length ? here : sizes(solution.links);
  };
  const wrongSize = links.filter((l) => !wantedSizes(l).includes(sectionOf(l.material)));
  if (wrongSize.length) {
    const [size] = wantedSizes(wrongSize[0]);
    found.push(problem("size", T.size(list(wrongSize.map(wire)), T.section(size), sectionOf(wrongSize[0].material) < size)));
  }

  if (piecesOk && ends.length && (works || endsMatter)) found.push(problem("dead-end", T["dead-end"](list(ends.map((ref) => terminalName(full, ref))))));
  return [...found, ...pieces];
}
