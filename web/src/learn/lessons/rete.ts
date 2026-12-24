// Lezione "rete" (docs/impara.md): cavo a posto e stessa rete per parlarsi, gateway per uscire.
// Reti, testi e soluzioni sono scritti per la lezione: non vengono mai dalle stanze di valutazione. Da far rileggere a un sistemista.
import type { NetworkLink } from "../../types/api";
import { lanData, sayIn, type LanSpec } from "../lan-parts";
import { explainLan } from "../lan-explain";
import type { Build, Exercise, LessonFactory, Problem } from "../types";

type Config = Build["config"];
const cable = (from: string, to: string, material = "cat6"): NetworkLink => ({ from, to, material });
const FIBRE = cable("net.out", "r.wan", "fibra");
const ROUTER = cable("r.lan1", "s.1");
const build = (links: NetworkLink[], config: Config = {}): Build => ({ links, mounted: {}, config });
const fixed = (ip: string, gateway = "", prefix = "24") => ({ mode: "static", ip, prefix, gateway });
/** Porta LAN del router già configurata */
const lanOf = (ip: string, n = 1) => ({ [`ip.lan${n}`]: ip, [`prefix.lan${n}`]: "24" });

export const rete: LessonFactory = (lang) => {
  const say = sayIn(lang);
  const router = (address: Record<string, string>): LanSpec => ["router", 1, "Router", address, "all"];
  const net: LanSpec = ["internet", 0], lanSwitch: LanSpec = ["switch", 2];

  /** alwaysFixed: apparati che il testo vuole con l'indirizzo fisso */
  const exercise = (
    id: string, title: string, brief: string, parts: Record<string, LanSpec>, asks: [string, string][],
    solution: Build, { start, hints = [], alwaysFixed = [] }: { start?: Build; hints?: string[]; alwaysFixed?: string[] } = {},
  ): Exercise => {
    const data = lanData(lang, parts, asks);
    const onDhcp = ({ config }: Build) => data.nodes.filter((n) => alwaysFixed.includes(n.id) && config[n.id]?.mode === "dhcp").map((n): Problem => ({
      id: `static-${n.id}`,
      what: say(`«${n.label}» prende l'indirizzo in automatico, ma qui serve fisso.`, `“${n.label}” gets an automatic address, but here it must be static.`),
      why: say("L'indirizzo automatico (DHCP) può cambiare, e chi lo cerca non lo trova più.", "An automatic address (DHCP) can change, and then whoever looks for it cannot find it."),
      look: say(`Nella scheda di «${n.label}» scegli «Fisso».`, `In the settings of “${n.label}” choose “Static”.`),
    }));
    return { id, title, brief, data, ...(start && { start }), hints, solution, check: (b) => [...explainLan(data, b, lang), ...onDhcp(b)] };
  };

  // ---------------------------------------------------------------- Esempio svolto
  const bench = say("Computer del banco", "Counter computer"), office = say("Computer dell'ufficio", "Office computer");
  const example = lanData(lang, { net, r: router(lanOf("192.168.44.1")), s: lanSwitch, a: ["pc", 5, bench], b: ["pc", 6, office] }, [["a", "b"], ["a", "net"], ["b", "net"]]);
  const [cableA, cableB] = [cable("a.lan", "s.2"), cable("b.lan", "s.3")];
  const steps: [text: string, why: string, build: Build][] = [
    [
      say("Un negozio di biciclette ha due computer. Porta un cavo di rete dal computer del banco alla porta 2 dello switch.", "A bike shop has two computers. Run a network cable from the counter computer to port 2 on the switch."),
      say("Lo switch unisce gli apparati della stessa rete. Le sue porte sono tutte uguali: la 1 la teniamo per il router, così la ritrovi subito.", "The switch joins devices on the same network. Its ports are all the same: we keep port 1 for the router so it is easy to find."),
      build([cableA]),
    ],
    [
      say("Porta un altro cavo dal computer dell'ufficio alla porta 3.", "Run another cable from the office computer to port 3."),
      say("Adesso il segnale passa. Ma i due computer non si parlano ancora: nessuno dei due ha un indirizzo.", "Now the signal gets through. But the two computers cannot talk yet: neither has an address."),
      build([cableA, cableB]),
    ],
    [
      say("Apri la scheda del computer del banco. Scegli «Fisso», poi scrivi l'indirizzo 192.168.44.11 e la maschera /24.", "Open the settings of the counter computer. Choose “Static”, then enter the address 192.168.44.11 and the mask /24."),
      say("La maschera /24 (255.255.255.0) dice che i primi tre numeri, 192.168.44, sono la rete. L'ultimo, 11, è il computer. Funziona come via e numero civico.", "The /24 mask (255.255.255.0) says that the first three numbers, 192.168.44, are the network. The last one, 11, is the computer. Think of a street and a house number."),
      build([cableA, cableB], { a: fixed("192.168.44.11") }),
    ],
    [
      say("Fai lo stesso con il computer dell'ufficio: indirizzo 192.168.44.12, maschera /24. Poi prova il ping tra i due: risponde.", "Do the same on the office computer: address 192.168.44.12, mask /24. Then ping one from the other: it replies."),
      say("Stessa rete, numero finale diverso: si trovano da soli, senza passare dal router. Due apparati non possono mai avere lo stesso indirizzo.", "Same network, different last number: they find each other directly, without the router. Two devices can never have the same address."),
      build([cableA, cableB], { a: fixed("192.168.44.11"), b: fixed("192.168.44.12") }),
    ],
    [
      say("Porta la fibra dalla linea alla porta WAN del router. Poi unisci la porta LAN 1 del router alla porta 1 dello switch con un cavo di rete.", "Run the fibre from the line to the router's WAN port. Then join the router's LAN 1 port to port 1 on the switch with a network cable."),
      say("Il router sta tra due mondi: con la WAN guarda internet, con la LAN guarda la tua rete. Qui il suo indirizzo è già pronto: 192.168.44.1.", "The router sits between two worlds: its WAN port faces the internet, its LAN port faces your network. Its address is already set here: 192.168.44.1."),
      build([cableA, cableB, FIBRE, ROUTER], { a: fixed("192.168.44.11"), b: fixed("192.168.44.12") }),
    ],
    [
      say("Nelle schede dei due computer scrivi il gateway: 192.168.44.1. Prova il ping verso internet: risponde.", "In the settings of both computers enter the gateway: 192.168.44.1. Ping the internet: it replies."),
      say("Il gateway è l'uscita. Quando un indirizzo non è nella tua rete, il computer manda i dati al router e ci pensa lui.", "The gateway is the way out. When an address is not on your network, the computer hands the data to the router, which takes it from there."),
      build([cableA, cableB, FIBRE, ROUTER], { a: fixed("192.168.44.11", "192.168.44.1"), b: fixed("192.168.44.12", "192.168.44.1") }),
    ],
  ];

  // ---------------------------------------------------------------- Esercizi
  const deskReady = [FIBRE, ROUTER, cable("a.lan", "s.2")], deskConfig = { a: fixed("192.168.70.21", "192.168.70.1") };
  const half = exercise("rete-meta", say("La biblioteca", "The library"),
    say("In biblioteca il computer dei prestiti funziona già. Manca il computer della sala lettura: collegalo allo switch e dagli un indirizzo fisso. La rete è 192.168.70.0 con maschera /24, il router è 192.168.70.1. Alla fine i due computer si parlano e vanno tutti e due su internet.",
      "In the library, the loans computer already works. The reading room computer is missing: connect it to the switch and give it a static address. The network is 192.168.70.0 with mask /24, the router is 192.168.70.1. In the end the two computers talk to each other and both reach the internet."),
    { net, r: router(lanOf("192.168.70.1")), s: lanSwitch, a: ["pc", 5, say("Computer dei prestiti", "Loans computer")], b: ["pc", 6, say("Computer della sala lettura", "Reading room computer")] },
    [["a", "b"], ["a", "net"], ["b", "net"]],
    build([...deskReady, cable("b.lan", "s.3")], { ...deskConfig, b: fixed("192.168.70.22", "192.168.70.1") }),
    {
      start: build(deskReady, deskConfig),
      hints: [
        say("Guarda come è fatto il computer dei prestiti: l'altro è quasi uguale.", "Look at how the loans computer is set up: the other one is almost the same."),
        say("Servono quattro cose: il cavo, l'indirizzo, la maschera e il gateway. Prima scegli «Fisso».", "You need four things: the cable, the address, the mask and the gateway. Choose “Static” first."),
        say("L'indirizzo comincia con 192.168.70 e finisce con un numero libero, per esempio 22. Il gateway è l'indirizzo del router.", "The address starts with 192.168.70 and ends with a free number, for example 22. The gateway is the router's address."),
      ],
    });

  const secretary = say("Computer della segreteria", "Front desk computer"), printer = say("Stampante degli spartiti", "Sheet music printer");
  const full = exercise("rete-intero", say("La scuola di musica", "The music school"),
    say("Una scuola di musica apre domani e la rete è tutta da fare. Collega la linea internet, il router, lo switch, il computer e la stampante. Il router è già configurato sulla porta LAN 1: ha l'indirizzo 172.16.35.1 con maschera /24 e non assegna indirizzi, quindi li scrivi tu. Computer e stampante devono parlarsi e andare su internet.",
      "A music school opens tomorrow and the whole network has to be built. Connect the internet line, the router, the switch, the computer and the printer. The router is already set up on its LAN 1 port: its address is 172.16.35.1 with mask /24 and it does not hand out addresses, so you enter them. The computer and the printer must talk to each other and reach the internet."),
    { net, r: router(lanOf("172.16.35.1")), s: lanSwitch, a: ["pc", 5, secretary], t: ["stampante", 6, printer] },
    [["a", "t"], ["a", "net"], ["t", "net"]],
    build([FIBRE, ROUTER, cable("a.lan", "s.2"), cable("t.lan", "s.3")], { a: fixed("172.16.35.10", "172.16.35.1"), t: fixed("172.16.35.20", "172.16.35.1") }),
    {
      hints: [
        say("Parti dai cavi, poi pensa agli indirizzi. Una cosa alla volta, con un ping dopo ogni pezzo.", "Start with the cables, then think about addresses. One thing at a time, with a ping after each piece."),
        say("I cavi sono quattro: la fibra nella porta WAN, poi router, computer e stampante nello switch.", "There are four cables: the fibre into the WAN port, then the router, the computer and the printer into the switch."),
        say("Gli indirizzi cominciano con 172.16.35 e finiscono con due numeri diversi, non l'1 che è del router. Maschera /24 e gateway 172.16.35.1 per tutti e due.", "The addresses start with 172.16.35 and end with two different numbers, not 1, which is the router's. Mask /24 and gateway 172.16.35.1 for both."),
      ],
    });

  // ---------------------------------------------------------------- Varianti, senza indizi
  const till = say("Cassa della pasticceria", "Pastry shop till"), kitchen = say("Computer della cucina", "Kitchen computer"), tickets = say("Stampante degli ordini", "Order printer");
  const pastry = exercise("rete-v1", say("La pasticceria", "The pastry shop"),
    say("Nella pasticceria la cassa ha già il suo indirizzo e non si tocca. Collega tutto e dai un indirizzo fisso al computer della cucina e alla stampante degli ordini. Questo router usa la porta LAN 2, con l'indirizzo 192.168.91.1 e maschera /24. Tutti e tre devono andare su internet e la stampante deve rispondere alla cassa e alla cucina.",
      "In the pastry shop the till already has its address and must not be changed. Connect everything and give a static address to the kitchen computer and the order printer. This router uses its LAN 2 port, with address 192.168.91.1 and mask /24. All three must reach the internet, and the printer must answer both the till and the kitchen."),
    { net, r: router(lanOf("192.168.91.1", 2)), s: lanSwitch, c: ["pc", 5, till, fixed("192.168.91.2", "192.168.91.1"), "all"], k: ["pc", 6, kitchen], t: ["stampante", 7, tickets] },
    [["c", "t"], ["k", "t"], ["c", "net"], ["k", "net"], ["t", "net"]],
    build([FIBRE, cable("r.lan2", "s.1"), cable("c.lan", "s.2"), cable("k.lan", "s.3"), cable("t.lan", "s.4")], { k: fixed("192.168.91.3", "192.168.91.1"), t: fixed("192.168.91.4", "192.168.91.1") }));

  const photos = say("Server delle foto", "Photo server"), editing = say("Computer del montaggio", "Editing computer");
  const studio = exercise("rete-v2", say("Lo studio fotografico", "The photo studio"),
    say("Lo studio ha un server con le foto e un computer. Il server vuole un indirizzo fisso, così resta sempre allo stesso posto. Il computer può averne uno automatico: glielo dà il router, se accendi il server DHCP sulla porta LAN 1, che adesso è spento. Il router è 10.7.2.1 con maschera /24. Collega tutto: server e computer devono parlarsi e andare su internet.",
      "The studio has a server full of photos and a computer. The server needs a static address, so it always stays in the same place. The computer can have an automatic one: the router provides it, if you turn on the DHCP server on its LAN 1 port, which is off right now. The router is 10.7.2.1 with mask /24. Connect everything: the server and the computer must talk to each other and reach the internet."),
    { net, r: ["router", 1, "Router", {}, { ...lanOf("10.7.2.1"), "vlan.lan1": "" }], s: lanSwitch, v: ["server", 5, photos], p: ["pc", 6, editing] },
    [["p", "v"], ["p", "net"], ["v", "net"]],
    build([FIBRE, ROUTER, cable("v.lan", "s.2"), cable("p.lan", "s.3")], { r: { "dhcp.lan1": "si" }, v: { ip: "10.7.2.50", prefix: "24", gateway: "10.7.2.1" } }),
    { alwaysFixed: ["v"] });

  /** Cavi già posati: resta da trovare il valore sbagliato */
  const laid = (...hosts: string[]) => build([FIBRE, ROUTER, ...hosts.map((h, i) => cable(`${h}.lan`, `s.${i + 2}`))]);
  const reception = say("Computer dell'accettazione", "Check-in computer"), labels = say("Stampante delle ricette", "Prescription printer");
  const vet = exercise("rete-v3", say("L'ambulatorio veterinario", "The vet's surgery"),
    say("I cavi sono già tutti a posto. Il computer dell'accettazione va su internet, ma la stampante delle ricette non risponde a nessuno. La rete è 192.168.112.0 con maschera /24 e il router è 192.168.112.1. Trova che cosa c'è di sbagliato e correggilo: i due devono parlarsi e andare su internet.",
      "The cables are already all in place. The check-in computer reaches the internet, but the prescription printer answers nobody. The network is 192.168.112.0 with mask /24 and the router is 192.168.112.1. Find what is wrong and fix it: the two must talk to each other and reach the internet."),
    { net, r: router(lanOf("192.168.112.1")), s: lanSwitch, a: ["pc", 5, reception, fixed("192.168.112.25", "192.168.112.1")], t: ["stampante", 6, labels, fixed("192.168.112.180", "192.168.112.1", "28")] },
    [["a", "t"], ["a", "net"], ["t", "net"]],
    build(laid("a", "t").links, { t: { prefix: "24" } }), { start: laid("a", "t") });

  const ticket = say("Computer della biglietteria", "Ticket office computer"), stage = say("Computer della regia", "Stage control computer");
  const theatre = exercise("rete-v4", say("Il piccolo teatro", "The little theatre"),
    say("I cavi sono già a posto e i due computer del teatro si parlano, ma nessuno dei due va su internet. La rete è 10.44.8.0 con maschera /24. In questo teatro il router non ha il solito numero 1: apri la sua scheda e leggi il suo indirizzo. Poi correggi i computer.",
      "The cables are already in place and the theatre's two computers talk to each other, but neither reaches the internet. The network is 10.44.8.0 with mask /24. In this theatre the router does not have the usual number 1: open its settings and read its address. Then fix the computers."),
    { net, r: router(lanOf("10.44.8.254")), s: lanSwitch, a: ["pc", 5, ticket, fixed("10.44.8.31", "10.44.8.1")], b: ["pc", 6, stage, fixed("10.44.8.32")] },
    [["a", "b"], ["a", "net"], ["b", "net"]],
    build(laid("a", "b").links, { a: { gateway: "10.44.8.254" }, b: { gateway: "10.44.8.254" } }), { start: laid("a", "b") });

  const [one, two, three] = [1, 2, 3].map((n) => say(`Computer della squadra ${n}`, `Team ${n} computer`));
  const tournament = exercise("rete-v5", say("Il torneo in palestra", "The tournament in the gym"),
    say("Tre computer devono parlarsi durante un torneo. Qui non c'è internet e non c'è il router: bastano lo switch e gli indirizzi giusti, il gateway non serve. Il computer della squadra 1 è già a posto e non si tocca. Collega tutti e tre e correggi gli altri due.",
      "Three computers must talk to each other during a tournament. There is no internet and no router here: the switch and the right addresses are enough, no gateway needed. The team 1 computer is already set up and must not be changed. Connect all three and fix the other two."),
    {
      s: lanSwitch, a: ["pc", 5, one, fixed("172.20.8.30"), "all"], b: ["pc", 6, two, fixed("172.20.8.30")], c: ["pc", 7, three, fixed("172.20.9.32")],
    },
    [["a", "b"], ["b", "c"], ["a", "c"]],
    build([cable("a.lan", "s.1"), cable("b.lan", "s.2"), cable("c.lan", "s.3")], { b: { ip: "172.20.8.31" }, c: { ip: "172.20.8.32" } }));

  const options = (...texts: string[]) => texts.map((text, i) => ({ id: "abc"[i], text }));
  return {
    id: "rete",
    title: say("Due computer e internet", "Two computers and the internet"),
    summary: say("Colleghi i cavi, scrivi gli indirizzi e provi con il ping. Parti da zero, non serve sapere nulla.", "You connect the cables, enter the addresses and test with ping. Start from zero, no knowledge needed."),
    goal: say("Due apparati si parlano se il cavo è a posto e gli indirizzi sono nella stessa rete. Per uscire serve il gateway.", "Two devices talk if the cable is right and their addresses are on the same network. To get out they need the gateway."),
    minutes: 20,
    // l'armadio sta contro la parete sud: porta (nord), bancone, sedie e piante restano liberi
    scene: {
      layout: "reception",
      props: [
        { id: "armadio", type: "install-wall", position: [-2.2, 0, 3.85], rotationY: Math.PI, label: say("Armadio della rete", "Network cabinet") },
        { id: "porta", type: "door", position: [0, 0, -3.9], locked: true, label: say("Porta dell'ufficio", "Office door") },
      ],
    },
    role: "sistemista",
    entry: [
      {
        id: "rete-q1",
        question: say("Due computer sono sullo stesso switch, con maschera /24. Uno è 192.168.44.11. Quale indirizzo dai all'altro perché si parlino?", "Two computers are on the same switch, with mask /24. One is 192.168.44.11. Which address do you give the other so they can talk?"),
        options: options("192.168.45.11", "192.168.44.12", "192.168.44.11"), answer: "b",
        why: say("Con /24 i primi tre numeri devono essere uguali e l'ultimo diverso. Il primo indirizzo è in un'altra rete, il terzo è un doppione.", "With /24 the first three numbers must match and the last must differ. The first address is on another network, the third is a duplicate."),
      },
      {
        id: "rete-q2",
        question: say("Un computer parla con la stampante accanto, ma non va su internet. Il router funziona. Che cosa controlli nella scheda del computer?", "A computer talks to the printer next to it but does not reach the internet. The router works. What do you check in the computer's settings?"),
        options: options(say("Il gateway", "The gateway"), say("Il nome del computer", "The computer's name"), say("Il colore del cavo", "The colour of the cable")), answer: "a",
        why: say("Con i vicini il computer parla da solo. Per uscire manda tutto al gateway, cioè all'indirizzo del router.", "The computer talks to its neighbours directly. To get out it sends everything to the gateway, which is the router's address."),
      },
      {
        id: "rete-q3",
        question: say("Gli indirizzi sono giusti, ma la spia della porta è spenta. Da dove cominci?", "The addresses are right, but the port light is off. Where do you start?"),
        options: options(say("Cambio l'indirizzo del computer", "I change the computer's address"), say("Cambio il gateway", "I change the gateway"), say("Guardo se il cavo c'è ed è del tipo giusto", "I check that the cable is there and is the right type")), answer: "c",
        why: say("La spia spenta dice che non arriva segnale. Finché il cavo non va, gli indirizzi non contano.", "A dark light means no signal. Until the cable works, addresses do not matter."),
      },
    ],
    example: { data: example, steps: steps.map(([text, why, b]) => ({ text, why, build: b })) },
    half, full,
    variants: [pastry, studio, vet, theatre, tournament],
    recap: [
      say("Prima il cavo: rame (Cat 6) tra apparati e switch, fibra tra la linea e la porta WAN del router.", "Cable first: copper (Cat 6) between devices and the switch, fibre between the line and the router's WAN port."),
      say("Poi l'indirizzo: stessa rete per tutti, numero finale diverso per ognuno, stessa maschera.", "Then the address: same network for everybody, a different last number for each, the same mask."),
      say("Per uscire serve il gateway, cioè l'indirizzo del router nella tua rete.", "To get out you need the gateway, which is the router's address on your network."),
      say("L'indirizzo lo scrivi tu (fisso) o lo dà il router (DHCP). Il DHCP però deve essere acceso.", "You enter the address yourself (static) or the router hands it out (DHCP). DHCP has to be turned on, though."),
      say("Se il ping non risponde, segui sempre lo stesso ordine: cavo, indirizzo, maschera, gateway.", "If the ping does not reply, always follow the same order: cable, address, mask, gateway."),
    ],
  };
};
