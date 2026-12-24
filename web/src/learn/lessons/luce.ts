// Lezione "La luce e il suo comando": il comando interrompe la fase, mai il neutro; la terra va diretta.
// Impianti e testi scritti per la lezione, diversi da quelli delle stanze di valutazione (lo controlla luce.test.ts).
// Da far rileggere a un elettricista prima di togliere la scritta "versione di prova".
import type { Lang } from "../../lang";
import type { NetworkData, NetworkLink, NetworkMounted, NetworkPlace } from "../../types/api";
import { explain } from "../electric";
import { mount, node, piece, wires } from "../electric-parts";
import type { Build, Exercise, Lesson, LessonFactory } from "../types";

/** Collegamenti scritti in breve: "q.L m.in-L marrone" */
const L = (...links: string[]): NetworkLink[] => links.map((x) => { const [from, to, material] = x.split(" "); return { from, to, material }; });
const build = (links: NetworkLink[], mounted: NetworkMounted = {}): Build => ({ links, mounted, config: {} });
const WIRES = ["marrone", "nero", "blu", "giallo-verde"];

// Posti nella stanza (cantiere-direzione, 10 × 10 m): liberi da porta e arredi, lo controlla luce.test.ts
const CEILING_WALL: NetworkPlace = { surface: "ceiling", x: 0.9, y: 1.4 };
const CEILING_DOOR: NetworkPlace = { surface: "ceiling", x: -2.2, y: -2.2 };
const DOOR: NetworkPlace = { surface: "north", x: 1.2, y: 1.1 };
const RIGHT: NetworkPlace = { surface: "west", x: 2, y: 1.1 };
const LOW: NetworkPlace = { surface: "south", x: 2.8, y: 0.45 };

/** La linea già pronta: dal quadro al magnetotermico. */
const FEED = L("q.L m.in-L marrone", "q.N m.in-N blu");

export const luce: LessonFactory = (lang: Lang): Lesson => {
  const t = (it: string, en: string) => (lang === "it" ? it : en);
  const exercise = (e: Omit<Exercise, "check">): Exercise => ({ ...e, check: (made) => explain(e.data, e.solution, made, lang) });

  const breaker = t("Magnetotermico luci", "Lighting breaker");
  const board = (label = breaker) => [node(lang, "q", "quadro", 0), node(lang, "m", "magnetotermico", 1, label)];
  const data = (nodes: NetworkData["nodes"], points?: NetworkData["mounts"], stock: string[] = [], materials = WIRES): NetworkData =>
    ({ system: "electric", nodes, materials: wires(lang, materials), ...(points && { mounts: points, stock: stock.map((type) => piece(lang, type)) }) });

  const at = {
    ceilingWall: t("Soffitto, metà stanza verso la parete di montaggio", "Ceiling, half of the room towards the mounting wall"),
    ceilingDoor: t("Soffitto, metà stanza verso la porta", "Ceiling, half of the room towards the door"),
    door: t("Muro della porta, a portata di mano di chi entra", "Door wall, within reach as you come in"),
    right: t("Muro a destra di chi entra, ad altezza di comando", "Wall on your right as you come in, at switch height"),
    low: t("Muro di fondo, in basso, ad altezza di presa", "Far wall, low down, at socket height"),
  };
  const colors = t("Colori: fase marrone o nera, neutro blu, terra giallo-verde.", "Colours: live brown or black, neutral blue, earth green-and-yellow.");
  const line = t("La linea parte dal quadro e passa dal magnetotermico: entra dagli ingressi, esce dalle uscite.", "The line starts at the board and goes through the breaker: in through the inputs, out through the outputs.");
  const safeOff = t("A luce spenta, nel portalampada non deve restare tensione.", "With the light off, no voltage may remain in the lampholder.");
  const spare = t("Alcuni pezzi non servono e un punto resta libero.", "Some parts are not needed and one spot stays free.");

  // ---------------------------------------------------------------- Esempio svolto: la luce dell'ingresso
  const live = L("m.out-L i.1 marrone"), back = L("i.2 l.L nero"), neutral = L("m.out-N l.N blu"), earth = L("q.PE l.PE giallo-verde");
  const example: Lesson["example"] = {
    data: data([...board(), node(lang, "i", "interruttore", 5, undefined, DOOR), node(lang, "l", "lampada", 2, undefined, CEILING_WALL)]),
    steps: [
      {
        text: t("Guarda che cosa c'è già. Dal quadro partono due fili verso il magnetotermico: marrone su L, blu su N.", "Look at what is already there. Two wires go from the board to the breaker: brown on L, blue on N."),
        why: t("Il marrone è la fase: porta la tensione. Il blu è il neutro: è la strada del ritorno. Il magnetotermico stacca la linea se la corrente è troppa.", "Brown is the live: it brings the voltage. Blue is the neutral: it is the way back. The breaker disconnects the line if there is too much current."),
        build: build(FEED),
      },
      {
        text: t("Porta la fase al comando: filo marrone da Uscita L del magnetotermico al morsetto 1 dell'interruttore.", "Take the live to the switch: brown wire from Output L of the breaker to terminal 1 of the switch."),
        why: t("La fase incontra prima l'interruttore, poi la lampada. Così, quando apri, la tensione si ferma nell'interruttore.", "The live meets the switch first, then the lamp. So when you switch off, the voltage stops at the switch."),
        build: build([...FEED, ...live]),
      },
      {
        text: t("Dal morsetto 2 dell'interruttore vai al morsetto L della lampada, con il filo nero.", "From terminal 2 of the switch go to terminal L of the lamp, with the black wire."),
        why: t("È ancora fase, ma c'è solo a interruttore chiuso. Il nero ti aiuta a distinguerla dalla fase che arriva dal quadro.", "It is still live, but only when the switch is closed. Black helps you tell it from the live coming from the board."),
        build: build([...FEED, ...live, ...back]),
      },
      {
        text: t("Ora il neutro: filo blu da Uscita N del magnetotermico al morsetto N della lampada. L'interruttore non lo tocca.", "Now the neutral: blue wire from Output N of the breaker to terminal N of the lamp. The switch does not touch it."),
        why: t("Se interrompi il neutro la luce si spegne lo stesso, ma la fase resta nel portalampada. Sembra tutto a posto, e chi cambia la lampadina prende la scossa.", "If you break the neutral the light still goes out, but the live stays in the lampholder. Everything looks fine, and whoever changes the bulb gets a shock."),
        build: build([...FEED, ...live, ...back, ...neutral]),
      },
      {
        text: t("Ultimo filo: giallo-verde dal PE del quadro al PE della lampada, senza fermate.", "Last wire: green-and-yellow from the board's PE to the lamp's PE, with no stops."),
        why: t("La terra non passa dal comando né dal magnetotermico: deve esserci sempre, anche a luce spenta. Se un guasto porta la fase sul metallo, la terra porta via la corrente e la protezione scatta.", "The earth goes through no switch and not through the breaker: it must always be there, even with the light off. If a fault puts the live on the metal, the earth carries the current away and the protection trips."),
        build: build([...FEED, ...live, ...back, ...neutral, ...earth]),
      },
    ],
  };

  // ---------------------------------------------------------------- Esercizio a metà: la luce della lavanderia
  const halfStart = [...FEED, ...earth];
  const half = exercise({
    id: "luce-lavanderia",
    title: t("La luce della lavanderia", "The laundry light"),
    brief: `${t("I pezzi sono montati. La linea arriva al magnetotermico e la terra è a posto. Finisci tu: l'interruttore deve accendere e spegnere la lampada.", "The parts are mounted. The line reaches the breaker and the earth is done. You finish the job: the switch must turn the lamp on and off.")} ${safeOff} ${colors}`,
    data: data([...board(), node(lang, "i", "interruttore", 6, undefined, RIGHT), node(lang, "l", "lampada", 3, undefined, CEILING_DOOR)]),
    start: build(halfStart),
    hints: [
      t("Mancano tre fili. Quale dei due, fase o neutro, deve poter essere interrotto?", "Three wires are missing. Which of the two, live or neutral, must be breakable?"),
      t("La fase fa due tratti: fino al comando, poi dal comando in avanti.", "The live runs in two stretches: up to the switch, then onwards from it."),
      t("Uscita L verso l'interruttore, l'altro morsetto dell'interruttore verso L della lampada, Uscita N verso N della lampada.", "Output L to the switch, the other terminal of the switch to L of the lamp, Output N to N of the lamp."),
    ],
    solution: build([...halfStart, ...L("m.out-L i.1 marrone", "i.2 l.L marrone", "m.out-N l.N blu")]),
  });

  // ---------------------------------------------------------------- Esercizio intero: la luce della cantina
  const full = exercise({
    id: "luce-cantina",
    title: t("La luce della cantina", "The cellar light"),
    brief: `${t("Quadro e magnetotermico ci sono già, senza fili. Monta una lampada sul soffitto e il suo comando sul muro della porta, poi collega tutto. In cantina ci si resta a lungo: la luce rimane accesa finché non la spegni.", "The board and the breaker are there, with no wires. Mount a lamp on the ceiling and its control on the door wall, then wire everything. People stay in the cellar for a while: the light stays on until you turn it off.")} ${line} ${safeOff} ${t("La lampada va collegata a terra.", "The lamp must be earthed.")} ${colors} ${spare}`,
    data: data(board(), [mount("soffitto", at.ceilingWall, 2, CEILING_WALL), mount("porta", at.door, 5, DOOR), mount("destra", at.right, 6, RIGHT)], ["lampada", "interruttore", "pulsante", "presa"]),
    hints: [
      t("Prima i pezzi. Quale comando resta nella posizione in cui lo lasci?", "Parts first. Which control stays in the position you leave it in?"),
      t("Poi la linea: due fili dal quadro agli ingressi del magnetotermico. Tutto il resto parte dalle uscite, tranne la terra.", "Then the line: two wires from the board to the inputs of the breaker. Everything else starts from the outputs, except the earth."),
      t("Sei fili in tutto: due fino al magnetotermico, due per la fase attraverso il comando, uno di neutro e uno di terra diretti alla lampada.", "Six wires in all: two to the breaker, two for the live through the switch, one neutral and one earth straight to the lamp."),
    ],
    solution: build([...FEED, ...L("m.out-L porta.1 marrone", "porta.2 soffitto.L nero", "m.out-N soffitto.N blu", "q.PE soffitto.PE giallo-verde")], { soffitto: "lampada", porta: "interruttore" }),
  });

  // ---------------------------------------------------------------- Varianti, senza indizi
  const twoLamps = exercise({
    id: "luce-taverna",
    title: t("Due lampade per la taverna", "Two lamps for the basement room"),
    brief: `${t("Monta due lampade sul soffitto e un solo comando sul muro della porta: le accende e le spegne insieme, e resta come lo lasci. Se una lampada si guasta, l'altra continua a funzionare a piena luce.", "Mount two lamps on the ceiling and a single control on the door wall: it turns them on and off together, and stays as you leave it. If one lamp fails, the other keeps working at full brightness.")} ${line} ${safeOff} ${t("Tutte e due le lampade vanno collegate a terra.", "Both lamps must be earthed.")} ${colors} ${spare}`,
    data: data(board(), [mount("lampada-a", at.ceilingWall, 2, CEILING_WALL), mount("lampada-b", at.ceilingDoor, 3, CEILING_DOOR), mount("porta", at.door, 5, DOOR), mount("basso", at.low, 6, LOW)], ["lampada", "interruttore", "pulsante", "presa"]),
    hints: [],
    solution: build([...FEED, ...L("m.out-L porta.1 marrone", "porta.2 lampada-a.L nero", "lampada-a.L lampada-b.L nero", "m.out-N lampada-a.N blu", "lampada-a.N lampada-b.N blu",
      "q.PE lampada-a.PE giallo-verde", "lampada-a.PE lampada-b.PE giallo-verde")], { "lampada-a": "lampada", "lampada-b": "lampada", porta: "interruttore" }),
  });

  const socket = exercise({
    id: "luce-officina",
    title: t("Luce e presa dell'officina", "Workshop light and socket"),
    brief: `${t("Sulla stessa linea ci sono una lampada sul soffitto e una presa in basso, sul muro di fondo. Il comando sul muro della porta accende e spegne solo la lampada, e resta come lo lasci. La presa funziona sempre, anche a luce spenta.", "The same line feeds a lamp on the ceiling and a socket low down on the far wall. The control on the door wall turns only the lamp on and off, and stays as you leave it. The socket always works, even with the light off.")} ${line} ${t("La protezione è da 16 A: usa filo da 2,5 mm² dappertutto. La scatola serve a unire i fili: usala se ti è comoda.", "The breaker is rated 16 A: use 2.5 mm² wire everywhere. The junction box joins wires: use it if it helps.")} ${safeOff} ${t("Lampada e presa vanno collegate a terra.", "Lamp and socket must be earthed.")} ${t("Colori: fase marrone, neutro blu, terra giallo-verde.", "Colours: live brown, neutral blue, earth green-and-yellow.")} ${spare}`,
    data: data([...board(t("Magnetotermico 16 A", "16 A breaker")), node(lang, "s", "scatola", 4)],
      [mount("soffitto", at.ceilingWall, 2, CEILING_WALL), mount("porta", at.door, 5, DOOR), mount("basso", at.low, 6, LOW), mount("destra", at.right, 7, RIGHT)],
      ["presa", "interruttore", "lampada", "pulsante"], ["marrone", "blu", "giallo-verde", "marrone-2.5", "blu-2.5", "giallo-verde-2.5"]),
    hints: [],
    solution: build(L("q.L m.in-L marrone-2.5", "q.N m.in-N blu-2.5", "m.out-L s.L marrone-2.5", "s.L porta.1 marrone-2.5", "s.L basso.L marrone-2.5", "porta.2 soffitto.L marrone-2.5",
      "m.out-N s.N blu-2.5", "s.N soffitto.N blu-2.5", "s.N basso.N blu-2.5", "q.PE s.PE giallo-verde-2.5", "s.PE soffitto.PE giallo-verde-2.5", "s.PE basso.PE giallo-verde-2.5"),
    { soffitto: "lampada", porta: "interruttore", basso: "presa" }),
  });

  const twoLights = exercise({
    id: "luce-bagno",
    title: t("Bagno e antibagno", "Bathroom and lobby"),
    brief: `${t("Due lampade, due comandi separati. Il comando sul muro della porta accende solo la lampada verso la porta. Il comando sul muro a destra accende solo la lampada verso la parete di montaggio. Ogni comando resta come lo lasci.", "Two lamps, two separate controls. The control on the door wall turns on only the lamp towards the door. The control on the wall on the right turns on only the lamp towards the mounting wall. Each control stays as you leave it.")} ${line} ${safeOff} ${t("Tutte e due le lampade vanno collegate a terra.", "Both lamps must be earthed.")} ${colors} ${spare}`,
    data: data(board(), [mount("lampada-a", at.ceilingWall, 2, CEILING_WALL), mount("lampada-b", at.ceilingDoor, 3, CEILING_DOOR), mount("porta", at.door, 5, DOOR), mount("destra", at.right, 7, RIGHT), mount("basso", at.low, 6, LOW)], ["interruttore", "presa", "pulsante", "lampada"]),
    hints: [],
    solution: build([...FEED, ...L("m.out-L porta.1 marrone", "porta.1 destra.1 marrone", "porta.2 lampada-b.L nero", "destra.2 lampada-a.L nero", "m.out-N lampada-a.N blu", "lampada-a.N lampada-b.N blu",
      "q.PE lampada-a.PE giallo-verde", "lampada-a.PE lampada-b.PE giallo-verde")], { "lampada-a": "lampada", "lampada-b": "lampada", porta: "interruttore", destra: "interruttore" }),
  });

  const twoWay = exercise({
    id: "luce-camera",
    title: t("La camera con due comandi", "The bedroom with two controls"),
    brief: `${t("In camera la luce si accende entrando e si spegne dal letto, o il contrario: ogni manovra, da uno dei due comandi, cambia lo stato della lampada. Un comando va sul muro della porta, l'altro sul muro a destra, la lampada sul soffitto. Usa due deviatori: ognuno sposta la fase dal morsetto Comune al morsetto 1 oppure al 2.", "In the bedroom you turn the light on as you come in and off from the bed, or the other way round: every operation, at either control, changes the state of the lamp. One control goes on the door wall, the other on the wall on the right, the lamp on the ceiling. Use two two-way switches: each one moves the live from the Common terminal to terminal 1 or to terminal 2.")} ${line} ${safeOff} ${t("La lampada va collegata a terra.", "The lamp must be earthed.")} ${colors} ${spare}`,
    data: data(board(), [mount("soffitto", at.ceilingDoor, 3, CEILING_DOOR), mount("porta", at.door, 5, DOOR), mount("letto", at.right, 7, RIGHT), mount("basso", at.low, 6, LOW)], ["deviatore", "lampada", "pulsante", "interruttore"]),
    hints: [],
    solution: build([...FEED, ...L("m.out-L porta.C marrone", "porta.1 letto.1 nero", "porta.2 letto.2 nero", "letto.C soffitto.L nero", "m.out-N soffitto.N blu", "q.PE soffitto.PE giallo-verde")],
      { soffitto: "lampada", porta: "deviatore", letto: "deviatore" }),
  });

  return {
    id: "luce",
    title: t("La luce e il suo comando", "A light and its switch"),
    summary: t("Monti una lampada, la colleghi al quadro e la accendi da un interruttore.", "You mount a lamp, wire it to the board and turn it on from a switch."),
    goal: t("Il comando interrompe la fase, mai il neutro. La terra va dritta.", "The switch breaks the live, never the neutral. The earth goes straight."),
    minutes: 20,
    role: "elettricista",
    scene: {
      layout: "cantiere-direzione",
      props: [
        { id: "parete-montaggio", type: "install-wall", position: [1.5, 0, 4.85], rotationY: Math.PI, label: t("Parete di montaggio", "Mounting wall") },
        { id: "banco", type: "workbench", position: [4.4, 0, 1.8], rotationY: -Math.PI / 2, label: t("Banco da lavoro", "Workbench") },
        { id: "scala", type: "ladder", position: [4.5, 0, -2.6], rotationY: -Math.PI / 2, label: t("Scala", "Ladder") },
        { id: "bobina", type: "cable-reel", position: [-4.3, 0, -0.6], label: t("Bobina di cavo", "Cable reel") },
        { id: "porta", type: "door", position: [0, 0, -4.9], locked: true, label: t("Porta", "Door") },
      ],
    },
    entry: [
      {
        id: "comando", answer: "b",
        question: t("Devi mettere l'interruttore di una lampada. Quale filo fai passare di lì?", "You have to fit the switch of a lamp. Which wire do you run through it?"),
        options: [{ id: "a", text: t("Il neutro", "The neutral") }, { id: "b", text: t("La fase", "The live") }, { id: "c", text: t("Uno qualsiasi: la luce si spegne comunque", "Either one: the light goes out anyway") }],
        why: t("La luce si spegne in tutti e due i casi. Ma solo interrompendo la fase il portalampada resta senza tensione.", "The light goes out either way. But only breaking the live leaves the lampholder without voltage."),
      },
      {
        id: "spenta", answer: "a",
        question: t("Qualcuno ha messo l'interruttore sul neutro. La lampada è spenta e la sviti. Che cosa rischi?", "Someone put the switch on the neutral. The lamp is off and you unscrew it. What do you risk?"),
        options: [{ id: "a", text: t("La scossa: la fase arriva ancora lì", "A shock: the live still gets there") }, { id: "b", text: t("Niente: spenta vuol dire senza tensione", "Nothing: off means no voltage") }, { id: "c", text: t("Solo di rompere la lampadina", "Only breaking the bulb") }],
        why: t("Spenta non vuol dire senza tensione. La corrente non gira perché manca il ritorno, ma se tocchi la fase il ritorno sei tu.", "Off does not mean no voltage. No current flows because the way back is missing, but if you touch the live, you become the way back."),
      },
      {
        id: "terra", answer: "c",
        question: t("Che strada fa il filo di terra di una lampada?", "Which route does the earth wire of a lamp take?"),
        options: [{ id: "a", text: t("Passa dall'interruttore, come la fase", "Through the switch, like the live") }, { id: "b", text: t("Si unisce al neutro nella lampada", "It joins the neutral inside the lamp") }, { id: "c", text: t("Va dal quadro alla lampada senza interruzioni", "From the board to the lamp without interruptions") }],
        why: t("La terra deve esserci sempre. Se un comando la interrompe, o se è unita al neutro, non ti protegge più.", "The earth must always be there. If a switch breaks it, or if it is joined to the neutral, it no longer protects you."),
      },
    ],
    example, half, full,
    variants: [twoLamps, socket, twoLights, twoWay],
    recap: [
      t("La fase va prima al comando, poi alla lampada.", "The live goes to the switch first, then to the lamp."),
      t("Il neutro arriva alla lampada senza passare dal comando.", "The neutral reaches the lamp without going through the switch."),
      t("La terra va dritta dal quadro a ogni apparecchio.", "The earth goes straight from the board to every appliance."),
      t("Lampada spenta non vuol dire lampada senza tensione: dipende da quale filo hai interrotto.", "Lamp off does not mean no voltage: it depends on which wire you broke."),
      t("Qui ti alleni. Su un impianto vero lavora solo chi è abilitato: toglie tensione, controlla con lo strumento che non ci sia più, e solo dopo tocca i fili.", "This is practice. On a real installation only qualified people work: they turn the power off, check with a tester that it is gone, and only then touch the wires."),
    ],
  };
};
