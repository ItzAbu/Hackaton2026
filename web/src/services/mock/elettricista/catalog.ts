// Catalogo di PROVA del gioco per ELETTRICISTA (proposta in docs/log/decisioni.md). Solo sviluppo, solo server finto.
// Riferimenti: CEI 64-8 (impianti utilizzatori in bassa tensione), DM 37/08, CEI EN 50110 (lavori elettrici).
// I contenuti vanno ricontrollati da un elettricista prima dell'uso con candidati veri.
// Prove PRATICHE = con `data.view` (wiring, panel, multimeter, procedure) e impianti da costruire (network); TEORICHE = le altre.
// Testi e soluzioni definitivi stanno solo in server/. Mai nella build di produzione (vedi services/index.ts).
import type { Answer, NetworkData, NetworkLink, NetworkMounted, NetworkPiece, NetworkPlace, Puzzle, PuzzleView } from "../../../types/api";
import { linksMatch, type MockNet } from "../mockCheck";
import { mockSecrets, type CatalogProp, type CatalogPuzzle, type CatalogRoom } from "../mockCatalog";

const base = { hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0 };
type Head = { id: string; level: number; skill: string; title: string; prompt: string; hints: [string, string] };
const head = (h: Head) => ({ id: h.id, level: h.level, skill: h.skill, title: h.title, prompt: h.prompt, ...base });
export const H = (id: string, level: number, skill: string, title: string, prompt: string, ...hints: [string, string]): Head => ({
  id, level, skill, title, prompt, hints,
});

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
function scramble<T>(xs: T[]): T[] {
  const step = [3, 5, 7].find((k) => gcd(k, xs.length) === 1) ?? 1;
  return xs.map((_, i) => xs[(i * step) % xs.length]);
}

function secret(h: Head, solution: Answer, check: (a: Answer) => boolean) {
  mockSecrets[h.id] = { hints: h.hints, solutionFor: () => solution, check };
}

/** Per i `panel` gli id delle opzioni sono q1, q2... (interruttori del quadro). */
export function choice(h: Head, options: string[], correct: number, view?: PuzzleView): CatalogPuzzle {
  const ids = options.map((_, i) => (view === "panel" ? `q${i + 1}` : String.fromCharCode(97 + i)));
  secret(h, { optionId: ids[correct] }, (a) => "optionId" in a && a.optionId === ids[correct]);
  return { ...head(h), type: "choice", data: { options: options.map((text, i) => ({ id: ids[i], text })), ...(view && { view }) } };
}

export function numeric(h: Head, value: number, unit?: string, view?: PuzzleView): CatalogPuzzle {
  secret(h, { value }, (a) => "value" in a && a.value === value);
  return { ...head(h), type: "numeric", data: { ...(unit && { unit }), ...(view && { view }) } };
}

export function sequence(h: Head, steps: string[], view?: PuzzleView): CatalogPuzzle {
  const items = steps.map((text, i) => ({ id: `s${i + 1}`, text }));
  const order = items.map((i) => i.id);
  secret(h, { order }, (a) => "order" in a && a.order.join() === order.join());
  return { ...head(h), type: "sequence", data: { items: scramble(items), ...(view && { view }) } };
}

export function match(h: Head, pairs: [string, string][], view?: PuzzleView): CatalogPuzzle {
  const left = pairs.map(([text], i) => ({ id: `l${i + 1}`, text }));
  const right = pairs.map(([, text], i) => ({ id: `r${i + 1}`, text }));
  const good = left.map((l, i) => [l.id, right[i].id] as [string, string]);
  secret(h, { pairs: good }, (a) =>
    "pairs" in a && a.pairs.length === good.length && a.pairs.every(([l, r]) => good.some(([gl, gr]) => gl === l && gr === r)));
  return { ...head(h), type: "match", data: { left, right: scramble(right), ...(view && { view }) } as Extract<Puzzle, { type: "match" }>["data"] };
}

type Wires = [from: string, to: string, material: string][];
/** links e mounted: l'impianto giusto, per devSolve, per i test e per il confronto dei pezzi. */
function network(h: Head, data: NetworkData, solution: MockNet, wires: Wires, mounted: NetworkMounted): CatalogPuzzle {
  const links = wires.map(([from, to, material]): NetworkLink => ({ from, to, material })), pieces = (m: NetworkMounted = {}) => JSON.stringify(Object.entries(m).sort());
  secret(h, { links, mounted }, (a) => "links" in a && pieces(a.mounted) === pieces(mounted) && linksMatch(a.links, solution));
  return { ...head(h), type: "network", data };
}
const lnpe = (y: number) => ["L", "N", "PE"].map((id, i) => ({ id, label: id, x: (i - 1) * 0.15, y }));
/** come server/src/rooms/network/parts.ts */
const PIECES: Record<string, Omit<NetworkPiece, "type">> = {
  quadro: { label: "Quadro", w: 0.5, h: 0.6, terminals: lnpe(-0.22) },
  interruttore: { label: "Interruttore", w: 0.34, h: 0.4, terminals: [{ id: "1", label: "1", x: -0.08, y: -0.13 }, { id: "2", label: "2", x: 0.08, y: -0.13 }] },
  pulsante: { label: "Pulsante", w: 0.34, h: 0.4, terminals: [{ id: "1", label: "1", x: -0.08, y: -0.13 }, { id: "2", label: "2", x: 0.08, y: -0.13 }] },
  lampada: { label: "Lampada", w: 0.44, h: 0.44, terminals: lnpe(0.13) },
  presa: { label: "Presa", w: 0.44, h: 0.4, terminals: lnpe(-0.13) },
  valvola: { label: "Valvola", w: 0.4, h: 0.3, terminals: [{ id: "1", label: "1", x: -0.15, y: 0 }, { id: "2", label: "2", x: 0.15, y: 0 }] },
  sifone: { label: "Sifone", w: 0.4, h: 0.4, terminals: [{ id: "in", label: "Ingresso", x: -0.15, y: 0 }, { id: "out", label: "Uscita", x: 0.15, y: 0 }] },
  ...Object.fromEntries([["magnetotermico", "Magnetotermico"], ["differenziale", "Differenziale"]].map(([type, label]) => [type, {
    label, w: 0.36, h: 0.56,
    terminals: [["in-L", "Ingresso L", -0.08, 0.2], ["in-N", "Ingresso N", 0.08, 0.2], ["out-L", "Uscita L", -0.08, -0.2], ["out-N", "Uscita N", 0.08, -0.2]].map(([id, text, x, y]) => ({ id: `${id}`, label: `${text}`, x: +x, y: +y })),
  }])),
};
const stock = (...types: string[]): NetworkPiece[] => types.map((type) => ({ type, ...PIECES[type] }));
const wire = (suffix: string, section: string, size: number) => [["marrone", "#7a4522"], ["nero", "#1f1f22"], ["blu", "#2b6fd4"], ["giallo-verde", "#e6cf1c", "#2f9e44"]].map(([id, color, color2]) =>
  ({ id: id + suffix, label: `Filo ${id} da ${section} mm²`, color, ...(color2 && { color2 }), size }));
const THIN = wire("", "1,5", 0.018), THICK = wire("-2.5", "2,5", 0.028).filter((m) => m.id !== "nero-2.5");
const point = (id: string, label: string, x: number, y: number, place?: NetworkPlace) => ({ id, label, x, y, ...(place && { place }) });
/** posti della stanza el-apprendista, come sul server */
const BENCH = point("banco", "Sul muro vicino al banco con il tester, a 1,1 m da terra", -0.38, 0.95, { surface: "east", x: 2.2, y: 1.1 });
const LOW = point("basso", "Sul muro della parete di montaggio, a 0,45 m da terra", 0.38, 0.95, { surface: "south", x: 2, y: 0.45 });

// ---------------------------------------------------------------- Livello 1: Apprendista
const apprendista: CatalogPuzzle[] = [
  // PRATICHE
  network(H("el-1-20", 1, "circuiti", "Il punto luce", "Prima monta i pezzi, poi collegali. Il quadro va sulla parete di montaggio, la lampada sul soffitto, il suo comando vicino al banco. La lampada deve restare accesa anche quando togli il dito dal comando. Rispetta i colori dei fili e collega la lampada a terra. Non servono tutti i pezzi né tutti i punti.", "Il pulsante funziona solo finché lo premi: qui serve l'interruttore, sulla strada della fase.", "Neutro e terra vanno dal quadro alla lampada senza passare dall'interruttore."),
    {
      system: "electric", nodes: [], materials: THIN,
      mounts: [
        point("parete", "Sulla parete di montaggio, in alto a sinistra", -1.15, 1.75),
        point("soffitto", "Sul soffitto, verso il centro della stanza", 0.38, 1.75, { surface: "ceiling", x: 0.9, y: 0.2 }), BENCH, LOW,
      ],
      stock: stock("interruttore", "valvola", "quadro", "presa", "lampada", "pulsante"),
    },
    {
      nets: [
        { materials: ["marrone", "nero"], terminals: ["parete.L", "banco.1"] }, { materials: ["marrone", "nero"], terminals: ["banco.2", "soffitto.L"] },
        { materials: ["blu"], terminals: ["parete.N", "soffitto.N"] }, { materials: ["giallo-verde"], terminals: ["parete.PE", "soffitto.PE"] },
      ],
      swaps: [["banco.1", "banco.2"]],
    },
    [["parete.L", "banco.1", "marrone"], ["banco.2", "soffitto.L", "nero"], ["parete.N", "soffitto.N", "blu"], ["parete.PE", "soffitto.PE", "giallo-verde"]],
    { parete: "quadro", soffitto: "lampada", banco: "interruttore" }),
  network(H("el-1-22", 1, "circuiti", "La presa e la sua protezione", "Il quadro è già montato e contiene già il differenziale. Aggiungi una presa da 16 A nel punto in basso e, sulla parete di montaggio, la protezione della sua linea da sovraccarichi e cortocircuiti. Usa filo da 2,5 mm² per tutta la linea. Non servono tutti i pezzi né tutti i punti.", "Il differenziale protegge dalle scosse. Da sovraccarichi e cortocircuiti protegge il magnetotermico.", "Fase e neutro passano dal magnetotermico, la terra va dritta dal quadro alla presa."),
    {
      system: "electric", nodes: [{ id: "q", type: "quadro", x: -1.15, y: 1.75, ...PIECES.quadro }], materials: [...THIN.filter((m) => m.id !== "nero"), ...THICK],
      mounts: [point("parete", "Sulla parete di montaggio, in alto, secondo posto da sinistra", -0.38, 1.75), LOW, BENCH],
      stock: stock("sifone", "presa", "differenziale", "interruttore", "magnetotermico"),
    },
    {
      nets: [
        { materials: ["marrone-2.5"], terminals: ["q.L", "parete.in-L"] }, { materials: ["blu-2.5"], terminals: ["q.N", "parete.in-N"] },
        { materials: ["marrone-2.5"], terminals: ["parete.out-L", "basso.L"] }, { materials: ["blu-2.5"], terminals: ["parete.out-N", "basso.N"] },
        { materials: ["giallo-verde-2.5"], terminals: ["q.PE", "basso.PE"] },
      ],
      swaps: [],
    },
    [["q.L", "parete.in-L", "marrone-2.5"], ["q.N", "parete.in-N", "blu-2.5"], ["parete.out-L", "basso.L", "marrone-2.5"], ["parete.out-N", "basso.N", "blu-2.5"], ["q.PE", "basso.PE", "giallo-verde-2.5"]],
    { parete: "magnetotermico", basso: "presa" }),
  match(H("el-1-01", 1, "sicurezza", "I colori dei fili", "Collega ogni filo alla sua funzione.", "Il giallo-verde è sempre il filo di terra.", "Il blu è il neutro; marrone, nero e grigio sono le fasi."),
    [["Filo blu", "Neutro (N)"], ["Filo giallo-verde", "Protezione di terra (PE)"], ["Filo marrone", "Fase (L)"]], "wiring"),
  choice(H("el-1-02", 1, "sicurezza", "Quale interruttore apro?", "Devi cambiare il faretto del corridoio. Nel quadro vuoi togliere tensione solo alla linea delle luci del corridoio, per poi verificare con il tester. Quale interruttore abbassi?", "Leggi le targhette: cerca la linea che alimenta le luci.", "Le prese e il generale non servono: togli tensione solo dove lavori."),
    ["Magnetotermico 16 A - Prese ufficio", "Magnetotermico 10 A - Luci corridoio", "Differenziale 30 mA - Generale", "Magnetotermico 16 A - Prese cucina"], 1, "panel"),
  numeric(H("el-1-03", 1, "circuiti", "Il tester sulla presa", "Il multimetro, in misura di tensione alternata, è collegato ai due fori di una normale presa di casa italiana. Quanti volt legge?", "È la tensione nominale monofase in Italia.", "Un numero a tre cifre che comincia per 2."),
    230, "V", "multimeter"),
  sequence(H("el-1-04", 1, "sicurezza", "Cambiare una lampadina", "Metti in ordine i passi per sostituire in sicurezza una lampadina di una plafoniera.", "Prima si toglie tensione, poi si controlla che sia davvero tolta.", "La tensione si ridà solo alla fine, per la prova."),
    ["Togli tensione dall'interruttore del quadro", "Verifica con il tester che non ci sia tensione", "Svita la lampadina bruciata e avvita la nuova", "Ridai tensione e prova che si accenda"], "procedure"),
  // TEORICHE
  choice(H("el-1-05", 1, "sicurezza", "Che cosa indosso?", "Devi lavorare vicino a parti che potrebbero essere in tensione. Quale dotazione è corretta?", "I guanti devono essere isolanti, non da giardinaggio.", "Gli occhi si proteggono sempre dagli archi e dalle scintille."),
    ["Guanti isolanti ed occhiali di protezione", "Guanti di cotone da giardinaggio", "Nessuna protezione, se si sta attenti"], 0),
  choice(H("el-1-06", 1, "circuiti", "La tensione tra le fasi", "In un impianto trifase italiano, quanti volt ci sono tra due fasi?", "Tra una fase e il neutro ci sono 230 V.", "Tra due fasi la tensione è maggiore: circa 1,73 volte."),
    ["230 V", "400 V", "24 V"], 1),
  match(H("el-1-07", 1, "sicurezza", "Gli attrezzi", "Collega ogni attrezzo al suo uso.", "Lo spelafili lavora sulla guaina del filo.", "Il nastro isolante serve per coprire le parti nude."),
    [["Pinza spelafili", "Toglie la guaina dal filo"], ["Multimetro", "Misura tensione e corrente"], ["Nastro isolante", "Copre e isola le giunzioni"], ["Cacciavite isolato", "Stringe le viti dei morsetti in sicurezza"]]),
  // lg-el-1: regola "se non verifichi l'assenza di tensione, non inizi" = "se inizi, hai verificato". Marco ha rispettato la regola → ha verificato.
  choice(H("el-1-08", 1, "logica", "La regola del cantiere", "Regola del cantiere: se non è stata verificata l'assenza di tensione, non si inizia a lavorare. Marco ha iniziato a lavorare e ha rispettato la regola. Cosa si può dire con certezza?", "Se Marco avesse saltato la verifica, avrebbe potuto iniziare?", "Se ha iniziato nel rispetto della regola, la verifica c'è stata."),
    ["Marco ha verificato l'assenza di tensione", "Marco non ha verificato l'assenza di tensione", "Nel cantiere non c'era mai tensione"], 0),
];

// ---------------------------------------------------------------- Livello 2: Aiuto elettricista
const aiuto: CatalogPuzzle[] = [
  // PRATICHE
  // el-2-01: I = P / V = 2300 W / 230 V = 10 A.
  numeric(H("el-2-01", 2, "calcolo", "La stufa", "Il multimetro legge 230 V su una stufa da 2300 W. Quanta corrente assorbe la stufa?", "Dalla potenza: P = V × I.", "Si divide la potenza per la tensione."),
    10, "A", "multimeter"),
  match(H("el-2-02", 2, "circuiti", "La presa 2P+T", "Collega ogni filo al suo morsetto nella presa.", "La terra va al contatto centrale della presa.", "Fase e neutro vanno ai due contatti laterali: il marrone è la fase, il blu è il neutro."),
    [["Filo marrone", "Morsetto della fase (L)"], ["Filo blu", "Morsetto del neutro (N)"], ["Filo giallo-verde", "Morsetto di terra (contatto centrale)"]], "wiring"),
  match(H("el-2-03", 2, "circuiti", "Lampada con interruttore", "Collega ogni filo al suo punto: l'interruttore deve interrompere la fase.", "L'interruttore va sempre sul filo di fase, mai sul neutro.", "Dal portalampada il neutro arriva diretto, la fase passa dall'interruttore."),
    [["Fase in arrivo dal quadro", "Ingresso dell'interruttore"], ["Ritorno dall'interruttore", "Contatto centrale del portalampada"], ["Neutro (filo blu)", "Filetto laterale del portalampada"]], "wiring"),
  // el-2-04: serie: R = 10 + 10 = 20 ohm; I = V / R = 20 / 20 = 1 A.
  numeric(H("el-2-04", 2, "calcolo", "Due resistenze in serie", "Due resistenze da 10 ohm sono collegate in serie e alimentate a 20 V. Quanta corrente legge il multimetro?", "In serie le resistenze si sommano.", "I = V / R, con R totale di 20 ohm."),
    1, "A", "multimeter"),
  // PRATICA procedura
  sequence(H("el-2-05", 2, "sicurezza", "Montare una presa nuova", "Metti in ordine i passi per montare una presa nuova.", "Non si tocca nessun filo prima di avere tolto e verificato la tensione.", "I collegamenti vengono prima del fissaggio e della prova finale."),
    ["Togli tensione alla linea dal magnetotermico", "Verifica con il tester l'assenza di tensione", "Collega terra, fase e neutro ai morsetti", "Fissa la presa nella scatola e monta la placca", "Ridai tensione e prova con il tester"], "procedure"),
  // TEORICHE
  // el-2-06: V = R × I = 50 ohm × 2 A = 100 V.
  numeric(H("el-2-06", 2, "calcolo", "La legge di Ohm", "Una resistenza da 50 ohm è attraversata da 2 A. Quanti volt ci sono ai suoi capi?", "Legge di Ohm: V = R × I.", "50 × 2."),
    100, "V"),
  choice(H("el-2-07", 2, "circuiti", "Lampade in parallelo", "Due lampade identiche sono collegate in parallelo alla stessa linea. Una si brucia. Cosa fa l'altra?", "In parallelo ogni lampada ha la sua strada.", "Ognuna riceve tutta la tensione della linea."),
    ["Resta accesa", "Si spegne anche lei", "Si accende più debole"], 0),
  choice(H("el-2-08", 2, "calcolo", "La formula della potenza", "Quale formula dà la potenza elettrica?", "La potenza si misura in watt.", "Watt = volt × ampere."),
    ["P = V / I", "P = V × I", "P = I / V"], 1),
  // el-2-09: E = P × t = 2 kW × 3 h = 6 kWh.
  numeric(H("el-2-09", 2, "calcolo", "I consumi del cantiere", "Una stufa da 2 kW resta accesa per 3 ore. Quanti kWh consuma?", "Energia = potenza × tempo.", "2 × 3."),
    6, "kWh"),
  // el-2-10: Anna non è al 1 né al 3, quindi al 2; Bruno non è al 1, quindi al 3; Carla è al 1.
  choice(H("el-2-10", 2, "logica", "Chi è al primo piano?", "Anna, Bruno e Carla lavorano ognuno a un piano diverso (1, 2 o 3). Anna non è né al primo né al terzo piano. Bruno non è al primo piano. Chi lavora al primo piano?", "Parti da Anna: le resta un solo piano.", "Dopo Anna, a Bruno resta il terzo piano."),
    ["Anna", "Bruno", "Carla"], 2),
];

// ---------------------------------------------------------------- Livello 3: Elettricista qualificato
const qualificato: CatalogPuzzle[] = [
  // PRATICHE
  choice(H("el-3-01", 3, "normativa", "Il magnetotermico della linea prese", "Devi proteggere una linea prese realizzata con cavo da 2,5 mm². Quale magnetotermico scegli sul quadro?", "Il 10 A è per le linee luci in 1,5 mm².", "Per una linea prese da 2,5 mm² si usa tipicamente un 16 A."),
    ["Magnetotermico 10 A", "Magnetotermico 16 A", "Magnetotermico 32 A", "Differenziale 30 mA"], 1, "panel"),
  choice(H("el-3-02", 3, "sicurezza", "Proteggere le persone", "Sul quadro devi aggiungere la protezione che riduce il pericolo per le persone in caso di contatto con parti in tensione. Quale interruttore monti?", "Per le persone serve un differenziale, non un magnetotermico.", "Il valore di sicurezza per le persone è 30 mA."),
    ["Differenziale 300 mA", "Differenziale 30 mA", "Magnetotermico 16 A", "Sezionatore"], 1, "panel"),
  match(H("el-3-03", 3, "circuiti", "Il deviatore", "Nel circuito di due deviatori collega ogni morsetto al suo collegamento.", "I due comuni sono uno verso la fase e l'altro verso la lampada.", "I morsetti deviati dei due deviatori si collegano tra loro con due fili."),
    [["Comune del primo deviatore", "Fase dal quadro"], ["Comune del secondo deviatore", "Filo verso la lampada"], ["Morsetti deviati dei due deviatori", "Collegati tra loro con due fili"]], "wiring"),
  // el-3-04: P totale = 2300 + 1150 = 3450 W; I = 3450 / 230 = 15 A.
  numeric(H("el-3-04", 3, "calcolo", "La pinza amperometrica", "Su una linea a 230 V sono accesi un forno da 2300 W e un asciugacapelli da 1150 W. Quanta corrente totale legge la pinza amperometrica?", "Prima somma le due potenze.", "I = P totale / V, con P totale 3450 W."),
    15, "A", "multimeter"),
  // TEORICHE
  choice(H("el-3-05", 3, "sicurezza", "A cosa serve il differenziale", "Cosa fa il differenziale?", "Confronta la corrente che entra con quella che torna.", "Se una parte della corrente si disperde verso terra, apre il circuito."),
    ["Apre il circuito se la corrente si disperde verso terra", "Protegge solo dal sovraccarico del cavo", "Misura i consumi dell'impianto"], 0),
  choice(H("el-3-06", 3, "normativa", "La sezione dei cavi delle luci", "Quale sezione si usa tipicamente per una linea luci?", "È la sezione più piccola tra quelle usate in un impianto civile.", "Per le prese si sale a 2,5 mm²."),
    ["0,5 mm²", "1,5 mm²", "6 mm²"], 1),
  match(H("el-3-07", 3, "normativa", "I gradi IP", "Collega ogni grado IP alla sua protezione.", "La prima cifra riguarda polvere e oggetti solidi, la seconda l'acqua.", "IP20 non protegge dall'acqua."),
    [["IP20", "Interni asciutti: nessuna protezione dall'acqua"], ["IP44", "Protetto da spruzzi d'acqua"], ["IP65", "A tenuta di polvere e di getti d'acqua"]]),
  // lg-el-3: 50 / 12 = 4,17 → 4 punti presa interi.
  numeric(H("el-3-08", 3, "logica", "La bobina di cavo", "Una bobina contiene 50 metri di cavo. Ogni punto presa richiede 12 metri di cavo. Quanti punti presa interi puoi cablare con una bobina?", "Dividi 50 per 12.", "Un punto a metà non vale: conta solo quelli interi."),
    4),
  choice(H("el-3-09", 3, "normativa", "Il tasto T", "A cosa serve il tasto di prova (T) di un differenziale?", "Provoca una dispersione controllata.", "Va premuto periodicamente."),
    ["A verificare periodicamente che il differenziale scatti", "A togliere tensione per i lavori", "A regolare la soglia di intervento"], 0),
];

// ---------------------------------------------------------------- Livello 4: Elettricista specializzato
const specializzato: CatalogPuzzle[] = [
  // PRATICHE
  // el-4-01: le cinque regole della messa in sicurezza (CEI EN 50110).
  sequence(H("el-4-01", 4, "sicurezza", "Messa in sicurezza", "Prima di lavorare su un impianto, metti in ordine le fasi della messa in sicurezza.", "Si parte da sezionare, poi si evita che qualcuno richiuda.", "La messa a terra e in cortocircuito viene dopo la verifica dell'assenza di tensione."),
    ["Sezionare: togliere tensione", "Impedire la richiusura con lucchetto e cartello", "Verificare l'assenza di tensione", "Mettere a terra e in cortocircuito", "Proteggersi dalle parti attive vicine"], "procedure"),
  choice(H("el-4-02", 4, "diagnosi", "Dispersione verso terra", "Una lavatrice ha l'involucro in tensione e disperde corrente verso terra. Quale interruttore del quadro dovrebbe scattare?", "La dispersione verso terra è il compito del differenziale.", "Il magnetotermico guarda il sovraccarico e il corto, non la dispersione."),
    ["Magnetotermico 16 A - Prese", "Magnetotermico 10 A - Luci", "Differenziale 30 mA", "Sezionatore generale"], 2, "panel"),
  choice(H("el-4-03", 4, "diagnosi", "Troppi apparecchi", "Su una linea prese protetta con 16 A sono collegati contemporaneamente tre forni e due stufe. Dopo qualche minuto scatta un interruttore, senza dispersione. Quale?", "Il guasto è un sovraccarico, non una dispersione.", "Scatta il magnetotermico della linea, non il differenziale."),
    ["Differenziale 30 mA", "Magnetotermico 16 A - Prese", "Magnetotermico 10 A - Luci", "Sezionatore generale"], 1, "panel"),
  // el-4-04: ΔV = R × I = 0,25 ohm × 16 A = 4 V.
  numeric(H("el-4-04", 4, "calcolo", "Caduta di tensione", "Su una linea monofase passano 16 A e la resistenza totale (andata e ritorno) è 0,25 ohm. Di quanti volt cala la tensione lungo la linea?", "Legge di Ohm applicata al cavo: ΔV = R × I.", "0,25 × 16."),
    4, "V", "multimeter"),
  // TEORICHE
  choice(H("el-4-05", 4, "circuiti", "Tensione fase-neutro", "In un sistema trifase 230/400 V, quanti volt ci sono tra una fase e il neutro?", "Tra due fasi ce ne sono 400.", "È la stessa tensione della presa di casa."),
    ["400 V", "230 V", "690 V"], 1),
  choice(H("el-4-06", 4, "circuiti", "I conduttori del trifase", "Una linea trifase con neutro e terra quanti conduttori ha?", "Tre fasi, il neutro e la terra.", "3 + 1 + 1."),
    ["3", "4", "5"], 2),
  choice(H("el-4-07", 4, "sicurezza", "Il lucchetto sul sezionatore", "Perché si mette un lucchetto con un cartello sul sezionatore durante un lavoro?", "Qualcuno potrebbe non sapere che si sta lavorando.", "Si evita che l'impianto venga riacceso con le mani sui cavi."),
    ["Per impedire che qualcun altro richiuda l'interruttore", "Per tenere pulito il quadro", "Per misurare meglio la corrente"], 0),
  choice(H("el-4-08", 4, "normativa", "Caduta di tensione massima", "Per un impianto utilizzatore, quale caduta di tensione massima si raccomanda (CEI 64-8)?", "È un valore percentuale a una cifra.", "È il 4%."),
    ["15%", "0,5%", "4%"], 2),
  match(H("el-4-09", 4, "diagnosi", "Ricerca guasti", "Collega ogni sintomo alla causa più probabile.", "Il differenziale controlla la dispersione verso terra.", "Il magnetotermico scatta presto per il corto e dopo un po' per il sovraccarico."),
    [["Scatta il differenziale", "Dispersione verso terra"], ["Il magnetotermico scatta dopo molti minuti", "Sovraccarico"], ["Il magnetotermico scatta subito", "Cortocircuito"]]),
  // lg-el-4: lavoro = 3 elettricisti × 4 ore = 12 ore-persona; con 2 elettricisti 12 / 2 = 6 ore.
  numeric(H("el-4-10", 4, "logica", "Squadra ridotta", "Un lavoro richiede 3 elettricisti per 4 ore. Se ne lavorano solo 2, con lo stesso ritmo, quante ore servono?", "Calcola prima le ore di lavoro totali di tutta la squadra.", "12 ore di lavoro diviso 2 persone."),
    6, "ore"),
];

// ---------------------------------------------------------------- Livello 5: Responsabile tecnico
const responsabile: CatalogPuzzle[] = [
  // PRATICHE
  sequence(H("el-5-01", 5, "logica", "Pianificare il cantiere", "Metti in ordine le fasi di lavoro dell'impianto elettrico dell'ufficio, rispettando le dipendenze.", "I cavi si infilano solo dopo i tubi e le scatole.", "Le verifiche si fanno a impianto finito; la dichiarazione di conformità chiude il lavoro."),
    ["Posa di tubi e scatole", "Infilaggio dei cavi", "Montaggio di frutti, placche e cablaggio del quadro", "Verifiche iniziali e prove", "Dichiarazione di conformità e consegna"], "procedure"),
  sequence(H("el-5-02", 5, "sicurezza", "Infortunio elettrico", "Un collega è rimasto attaccato a un cavo in tensione. Metti in ordine i passi da fare.", "Prima della tua sicurezza non si tocca nessuno.", "Togli tensione, poi chiama i soccorsi, poi controlla respiro e coscienza."),
    ["Togli tensione senza toccare l'infortunato", "Chiama il 112", "Controlla coscienza e respiro", "Se non respira, avvia le manovre di rianimazione fino all'arrivo dei soccorsi"], "procedure"),
  choice(H("el-5-03", 5, "diagnosi", "Selettività dei differenziali", "A monte c'è un differenziale generale da 300 mA di tipo S (ritardato). Per avere selettività, sulla linea prese deve scattare per primo un differenziale a valle: quale monti?", "A valle serve una soglia più bassa e senza ritardo.", "I 30 mA istantanei scattano prima del generale ritardato."),
    ["Differenziale 30 mA istantaneo", "Differenziale 300 mA tipo S", "Differenziale 1 A", "Magnetotermico 16 A"], 0, "panel"),
  // el-5-04: I = P / V = 4600 W / 230 V = 20 A.
  numeric(H("el-5-04", 5, "calcolo", "Corrente di impiego", "Un carico monofase da 4600 W è alimentato a 230 V (cos φ = 1). Quale corrente di impiego Ib legge la pinza amperometrica?", "Dalla potenza: P = V × I.", "4600 / 230."),
    20, "A", "multimeter"),
  // TEORICHE
  choice(H("el-5-05", 5, "normativa", "La dichiarazione di conformità", "A fine lavori l'impresa installatrice abilitata, secondo il DM 37/08, cosa rilascia al committente?", "Il documento attesta che l'impianto è fatto a regola d'arte.", "Non è la fattura: è la dichiarazione di conformità."),
    ["La dichiarazione di conformità", "Solo la fattura", "Un verbale scritto dal committente"], 0),
  choice(H("el-5-06", 5, "sicurezza", "Priorità: sicurezza o consegna", "Trovi un quadro con un cavo scoperto in tensione e la consegna è domani. Cosa fai?", "La sicurezza viene prima del calendario.", "Si mette in sicurezza e si segnala il problema."),
    ["Metto in sicurezza e segnalo, anche se la consegna slitta", "Lo copro con il nastro e proseguo", "Lo lascio e avviso a fine lavori"], 0),
  match(H("el-5-07", 5, "normativa", "I documenti", "Collega ogni riferimento al suo significato.", "CEI 64-8 è una norma tecnica.", "Il POS è il documento di sicurezza dell'impresa per il cantiere."),
    [["DM 37/08", "Regola l'installazione degli impianti negli edifici"], ["CEI 64-8", "Norma tecnica per gli impianti utilizzatori in bassa tensione"], ["Dichiarazione di conformità", "Documento finale rilasciato dall'installatore"], ["POS", "Documento di cantiere con i rischi delle lavorazioni dell'impresa"]]),
  choice(H("el-5-08", 5, "diagnosi", "Selettività dei magnetotermici", "Un generale da 32 A alimenta una linea prese protetta da un 16 A. C'è un corto sulla linea prese. Per avere selettività cosa deve succedere?", "Il guasto deve lasciare al buio solo la parte guasta.", "Scatta il 16 A e il generale resta inserito."),
    ["Scatta solo il 16 A, il generale resta inserito", "Scatta solo il generale", "Scattano entrambi insieme"], 0),
  choice(H("el-5-09", 5, "calcolo", "Scegliere la protezione", "Una linea ha corrente di impiego Ib = 20 A e il cavo ha portata Iz = 27 A. Quale magnetotermico scegli, rispettando Ib ≤ In ≤ Iz?", "Deve reggere i 20 A senza superare la portata del cavo.", "Tra 20 A e 27 A c'è il 25 A."),
    ["16 A", "25 A", "32 A"], 1),
  // lg-el-5: 3 piani, 2 giorni a piano, due squadre in parallelo: due piani in 2 giorni, il terzo in altri 2 giorni = 4 giorni.
  numeric(H("el-5-10", 5, "logica", "Le squadre del cantiere", "Ci sono 3 piani da cablare. Ogni piano richiede 2 giorni a una squadra, e ogni squadra lavora a un piano alla volta. Con 2 squadre in parallelo, in quanti giorni finite?", "Nei primi 2 giorni le due squadre fanno 2 piani.", "Resta un piano: altri 2 giorni."),
    4, "giorni"),
];

// ---------------------------------------------------------------- Stanze e prop
// Rotazione: 0 guarda verso +z (parete nord), PI/2 verso +x (parete ovest), -PI/2 verso -x (parete est), PI verso -z.
// Zona di partenza (centro, z = +depth/2 - 1.2) e corridoio centrale x in [-0.9, 0.9] sempre liberi.
export const door = (depth: number): CatalogProp => ({ id: "porta", type: "door", position: [0, 0, -depth / 2 + 0.1], locked: true, label: "Porta" });
export const slot = (p: CatalogProp): CatalogProp => ({ ...p, slot: true });
export const W = Math.PI / 2; // prop alla parete ovest, guarda verso +x
export const E = -Math.PI / 2; // prop alla parete est, guarda verso -x

export const elettricistaCatalog: CatalogRoom[] = [
  {
    id: "el-apprendista", level: 1, title: "Apprendista", layout: "cantiere-ingresso", role: "elettricista", timeLimitSec: 360, pick: 3,
    skills: ["sicurezza", "circuiti", "logica"], pool: apprendista,
    props: [
      slot({ id: "quadro-provvisorio", type: "electrical-panel", position: [-4.85, 0, -1], rotationY: W, label: "Quadro provvisorio di cantiere" }),
      slot({ id: "parete-montaggio", type: "install-wall", position: [2.2, 0, 3.85], rotationY: Math.PI, label: "Parete di montaggio" }),
      slot({ id: "banco-tester", type: "workbench", position: [4.5, 0, 0.5], rotationY: E, label: "Banco con il tester" }),
      { id: "scala", type: "ladder", position: [2.8, 0, -3.3], rotationY: E, label: "Scala" },
      { id: "bobina", type: "cable-reel", position: [-2.3, 0, -3.2], label: "Bobina di cavo" },
      { id: "faro", type: "work-light", position: [4.3, 0, -1.6], rotationY: E, label: "Faro da cantiere" },
      door(8),
    ],
  },
  {
    id: "el-aiuto", level: 2, title: "Aiuto elettricista", layout: "cantiere-openspace", role: "elettricista", timeLimitSec: 480, pick: 3,
    skills: ["circuiti", "calcolo", "sicurezza", "logica"], pool: aiuto,
    props: [
      slot({ id: "quadro-piano", type: "electrical-panel", position: [-6.85, 0, -1.5], rotationY: W, label: "Quadro di piano" }),
      slot({ id: "banco-multimetro", type: "workbench", position: [6.4, 0, -2], rotationY: E, label: "Banco con il multimetro" }),
      slot({ id: "scatola-prese", type: "junction-box", position: [-6.85, 0, 2], rotationY: W, label: "Scatola delle prese" }),
      { id: "bobina", type: "cable-reel", position: [-4.5, 0, -4.4], label: "Bobina di cavo" },
      { id: "scala", type: "ladder", position: [5, 0, -4.3], label: "Scala" },
      { id: "scrivania-cantiere", type: "desk", position: [5.5, 0, 3], rotationY: E, label: "Scrivania del capocantiere" },
      door(10),
    ],
  },
  {
    id: "el-qualificato", level: 3, title: "Elettricista qualificato", layout: "cantiere-riunioni", role: "elettricista", timeLimitSec: 600, pick: 4,
    skills: ["normativa", "sicurezza", "circuiti", "calcolo", "logica"], pool: qualificato,
    props: [
      slot({ id: "quadro-sala", type: "electrical-panel", position: [-4.85, 0, -1.5], rotationY: W, label: "Quadro della sala" }),
      slot({ id: "tavolo-progetti", type: "blueprint-table", position: [4.4, 0, -1.6], rotationY: E, label: "Tavolo con i progetti" }),
      slot({ id: "lavagna-schemi", type: "whiteboard", position: [-4.7, 0, 1], rotationY: W, label: "Lavagna degli schemi" }),
      slot({ id: "scatola-deviatori", type: "junction-box", position: [4.85, 0, 1.5], rotationY: E, label: "Scatola dei deviatori" }),
      { id: "scala", type: "ladder", position: [-2.3, 0, -3.3], label: "Scala" },
      { id: "faro", type: "work-light", position: [2.4, 0, -3.4], label: "Faro da cantiere" },
      door(8),
    ],
  },
  {
    id: "el-specializzato", level: 4, title: "Elettricista specializzato", layout: "cantiere-locale-tecnico", role: "elettricista", timeLimitSec: 720, pick: 4,
    skills: ["sicurezza", "diagnosi", "calcolo", "circuiti", "normativa", "logica"], pool: specializzato,
    props: [
      slot({ id: "quadro-a", type: "electrical-panel", position: [-5.85, 0, -2.5], rotationY: W, label: "Quadro generale A" }),
      slot({ id: "quadro-b", type: "electrical-panel", position: [-5.85, 0, 1.5], rotationY: W, label: "Quadro di distribuzione B" }),
      slot({ id: "scatola-trifase", type: "junction-box", position: [5.85, 0, -2.5], rotationY: E, label: "Scatola trifase" }),
      slot({ id: "banco-misure", type: "workbench", position: [5.4, 0, 1.5], rotationY: E, label: "Banco delle misure" }),
      { id: "bobina", type: "cable-reel", position: [-3.5, 0, -4.3], label: "Bobina di cavo" },
      { id: "faro", type: "work-light", position: [3.5, 0, -4.3], label: "Faro da cantiere" },
      { id: "armadio-attrezzi", type: "cabinet", position: [3.2, 0, 4.2], rotationY: Math.PI, label: "Armadio degli attrezzi" },
      door(10),
    ],
  },
  {
    id: "el-responsabile", level: 5, title: "Responsabile tecnico", layout: "cantiere-direzione", role: "elettricista", timeLimitSec: 840, pick: 4,
    skills: ["normativa", "sicurezza", "diagnosi", "calcolo", "logica"], pool: responsabile,
    props: [
      slot({ id: "tavolo-direzione", type: "blueprint-table", position: [-4.4, 0, -2], rotationY: W, label: "Tavolo dei progetti" }),
      slot({ id: "quadro-generale", type: "electrical-panel", position: [4.85, 0, -2.5], rotationY: E, label: "Quadro generale" }),
      slot({ id: "lavagna-lavori", type: "whiteboard", position: [-2.25, 0, -4.75], label: "Lavagna dei lavori" }),
      slot({ id: "banco-collaudo", type: "workbench", position: [4.4, 0, 1.8], rotationY: E, label: "Banco del collaudo" }),
      { id: "scala", type: "ladder", position: [4.3, 0, 3.4], label: "Scala" },
      { id: "faro", type: "work-light", position: [4.5, 0, -1.2], label: "Faro da cantiere" },
      { id: "armadio-documenti", type: "cabinet", position: [-3.2, 0, 4.4], rotationY: Math.PI, label: "Armadio dei documenti" },
      door(10),
    ],
  },
];
