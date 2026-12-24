// Perché una richiesta di rete non è rispettata (docs/impara.md). Se è rispettata lo decide ping di lan.ts; qui si cerca solo la causa:
// prima cavi e porte, poi VLAN, indirizzi, gateway e firewall. Una causa comune a più richieste esce una volta sola.
import type { Lang } from "../lang";
import type { NetworkData, NetworkLink, NetworkNode, NetworkTest } from "../types/api";
import { isFieldValue, ping } from "../game/puzzles/network/lan";
import { nodeName } from "../game/puzzles/network/links";
import { sayIn } from "./lan-parts";
import type { Build, Problem } from "./types";

/** Porta che può avere un indirizzo: la scheda di un apparato o una LAN del router. ip null = nessun indirizzo utilizzabile. */
interface Seat { ref: string; node: NetworkNode; ip: number | null; prefix: number; gateway: string }
/** Cavo percorso da out a into */
interface Hop { link: NetworkLink; out: string; into: string }

/** Che cosa guardare per primo, dall'inizio dell'id del problema. */
const ORDER = ["unplugged", "gap", "port", "cable", "fibre", "lan", "vlan", "dhcp", "address", "mask", "reserved", "duplicate", "outside", "narrow", "gateway", "rule", "open", "other"];
const rank = (p: Problem) => ORDER.indexOf(p.id.split("-")[0]);

const idOf = (ref: string) => ref.split(".")[0];
const isRouter = (n: NetworkNode) => n.type === "router" || n.type === "firewall";
const isFibre = (ref: string, node: NetworkNode) => node.type === "internet" || ref.endsWith(".wan");
const toNumber = (ip: string) => ip.split(".").reduce((total, x) => total * 256 + Number(x), 0);
const toText = (ip: number) => [24, 16, 8, 0].map((shift) => Math.floor(ip / 2 ** shift) % 256).join(".");
const isSet = (kind: "ip" | "prefix", value: string) => value !== "" && isFieldValue(kind, value);
/** Indirizzo che si può dare a un apparato: non il primo né l'ultimo della rete, né quelli riservati. */
function usableIp(ip: string, prefix: string): number | null {
  if (!isSet("ip", ip) || !isSet("prefix", prefix)) return null;
  const n = toNumber(ip), size = 2 ** (32 - Number(prefix)), first = Number(ip.split(".")[0]);
  return first === 0 || first === 127 || first > 223 || n % size === 0 || n % size === size - 1 ? null : n;
}
const netOf = (s: Seat, ip: number) => Math.floor(ip / 2 ** (32 - s.prefix));
/** b è dentro la rete vista da a */
const sees = (a: Seat, b: Seat) => a.ip !== null && b.ip !== null && netOf(a, a.ip) === netOf(a, b.ip);
/** "da 192.168.44.1 a 192.168.44.254" */
const range = (s: Seat): [string, string] => {
  const size = 2 ** (32 - s.prefix), start = netOf(s, s.ip!) * size;
  return [toText(start + 1), toText(start + size - 2)];
};

export function explainLan(data: NetworkData, { links, config }: Pick<Build, "links" | "config">, lang: Lang): Problem[] {
  const { nodes } = data;
  const failed = (data.tests ?? []).filter((t) => ping(nodes, links, config, t.from, t.to).ok !== t.ok);
  if (!failed.length) return [];

  const say = sayIn(lang);
  const node = (ref: string) => nodes.find((n) => n.id === idOf(ref))!;
  const quoted = (text: string) => say(`«${text}»`, `“${text}”`);
  const name = (n: NetworkNode) => quoted(nodeName(data, n));
  const portName = (ref: string) => node(ref).terminals.find((t) => `${idOf(ref)}.${t.id}` === ref)!.label;
  const list = (names: string[]) => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} ${say("e", "and")} ${names.at(-1)}`);
  /** Valore di un campo adesso; "" se non c'è */
  const text = (n: NetworkNode, id: string) => {
    const f = n.fields?.find((x) => x.id === id);
    return (f?.locked ? undefined : config[n.id]?.[id]) ?? f?.value ?? "";
  };

  // ---------------------------------------------------------------- Cavi
  const busy = new Set<string>();
  const cables = links.filter((l) => {
    if (l.from === l.to || busy.has(l.from) || busy.has(l.to) || !node(l.from) || !node(l.to)) return false;
    busy.add(l.from).add(l.to);
    return true;
  });
  const fibreEnds = (l: NetworkLink) => [l.from, l.to].filter((ref) => isFibre(ref, node(ref)));
  const fault = (l: NetworkLink): "port" | "cable" | null => {
    const ends = fibreEnds(l).length;
    if (ends === 1) return "port";
    return (ends ? l.material === "fibra" : l.material.startsWith("cat6")) ? null : "cable";
  };
  /** Strada tra due apparati: in mezzo ci possono stare solo switch. */
  function path(from: NetworkNode, to: NetworkNode, working: boolean): Hop[] | null {
    const queue: { at: NetworkNode; hops: Hop[] }[] = [{ at: from, hops: [] }], seen = new Set([from.id]);
    for (const { at, hops } of queue) { // la coda si allunga mentre la si scorre
      if (at === to) return hops;
      if (at !== from && at.type !== "switch") continue;
      for (const link of cables) for (const [out, into] of [[link.from, link.to], [link.to, link.from]]) {
        if (idOf(out) !== at.id || seen.has(idOf(into)) || (working && fault(link))) continue;
        seen.add(idOf(into));
        queue.push({ at: node(into), hops: [...hops, { link, out, into }] });
      }
    }
    return null;
  }

  function badCable(link: NetworkLink): Problem {
    const refs = [link.from, link.to].sort(), id = `${fault(link)}-${refs.join("-")}`;
    const both = list(refs.map((r) => name(node(r)))), fibre = fibreEnds(link);
    if (fault(link) === "cable") {
      return {
        id,
        what: say(`Il cavo tra ${both} non è del tipo giusto: la porta resta spenta.`, `The cable between ${both} is the wrong type: the port stays dark.`),
        why: fibre.length
          ? say("La linea internet arriva con la luce. Un cavo di rame non la può portare.", "The internet line arrives as light. A copper cable cannot carry it.")
          : say("Computer, switch e porte LAN usano il cavo di rete in rame. Fibra e cavo telefonico qui non funzionano.", "Computers, switches and LAN ports use copper network cable. Fibre and telephone cable do not work here."),
        look: fibre.length
          ? say("Togli il cavo e metti la fibra ottica.", "Remove the cable and use the fibre optic cable.")
          : say("Togli il cavo e metti un cavo di rete Cat 6.", "Remove the cable and use a Cat 6 network cable."),
      };
    }
    const line = node(fibre[0]).type === "internet";
    return {
      id,
      what: say(`Il cavo tra ${both} è nella porta sbagliata.`, `The cable between ${both} is in the wrong port.`),
      why: line
        ? say("La linea internet entra nella porta WAN del router: è l'unica fatta per la fibra.", "The internet line goes into the router's WAN port: it is the only one made for fibre.")
        : say("La porta WAN del router serve solo per la linea internet. I tuoi apparati vanno su una porta LAN.", "The router's WAN port is only for the internet line. Your devices go on a LAN port."),
      look: line
        ? say("Sposta il cavo sulla porta WAN.", "Move the cable to the WAN port.")
        : say(`Togli il cavo dalla porta WAN di ${name(node(fibre[0]))} e usa una porta LAN.`, `Take the cable out of the WAN port of ${name(node(fibre[0]))} and use a LAN port.`),
    };
  }

  /** La linea internet fino al router */
  function lineCable(router: NetworkNode, net: NetworkNode): Problem[] {
    if (path(router, net, true)) return [];
    const bad = path(router, net, false)?.map((h) => h.link).filter(fault);
    // la porta WAN o la linea possono essere occupate da un cavo che va altrove
    const wrong = bad ?? cables.filter((l) => fault(l) && [l.from, l.to].some((r) => r === `${router.id}.wan` || idOf(r) === net.id));
    if (wrong.length) return wrong.map(badCable);
    return [{
      id: "fibre",
      what: say("La linea internet non arriva al router.", "The internet line does not reach the router."),
      why: say("Manca la fibra tra la linea e la porta WAN, la porta del router che guarda fuori.", "The fibre is missing between the line and the WAN port, the router port that faces outside."),
      look: say(`Porta la fibra da ${name(net)} alla porta WAN di ${name(router)}.`, `Run the fibre from ${name(net)} to the WAN port of ${name(router)}.`),
    }];
  }

  const isPlugged = (n: NetworkNode) => cables.some((l) => [l.from, l.to].some((r) => idOf(r) === n.id && !isFibre(r, n)));
  function unplugged(n: NetworkNode): Problem {
    const router = isRouter(n);
    return {
      id: `unplugged-${n.id}`,
      what: router ? say(`${name(n)} non è collegato alla tua rete.`, `${name(n)} is not connected to your network.`) : say(`${name(n)} è senza cavo.`, `${name(n)} has no cable.`),
      why: say("Senza un cavo tra le porte non passa nessun segnale, anche se gli indirizzi sono giusti.", "Without a cable between the ports no signal gets through, even if the addresses are right."),
      look: router
        ? say("Unisci una sua porta LAN a una porta libera dello switch con un cavo di rete.", "Join one of its LAN ports to a free switch port with a network cable.")
        : say("Metti un cavo di rete dalla sua porta a una porta libera dello switch.", "Run a network cable from its port to a free port on the switch."),
    };
  }
  /** Fin dove arriva il cavo di un apparato: il primo switch, oppure l'apparato stesso */
  const hub = (n: NetworkNode) => nodes.find((x) => x.type === "switch" && path(n, x, false)) ?? n;

  /** Perché due apparati non stanno sulla stessa rete locale */
  function apart(a: NetworkNode, b: NetworkNode): Problem[] {
    const good = path(a, b, true);
    if (good) return [vlan(good)];
    const all = path(a, b, false);
    if (all) return all.map((h) => h.link).filter(fault).map(badCable);
    const alone = [a, b].filter((n) => !isPlugged(n));
    if (alone.length) return alone.map(unplugged);
    const ends = [hub(a), hub(b)].sort((x, y) => (x.id < y.id ? -1 : 1));
    return [{
      id: `gap-${ends.map((n) => n.id).join("-")}`,
      what: say(`Tra ${list(ends.map(name))} manca un cavo.`, `There is no cable between ${list(ends.map(name))}.`),
      why: say("Sono due gruppi di apparati separati: da uno all'altro il segnale non passa.", "They are two separate groups of devices: the signal cannot cross from one to the other."),
      look: say("Unisci i due gruppi con un cavo di rete.", "Join the two groups with a network cable."),
    }];
  }

  // ---------------------------------------------------------------- VLAN
  const vlanOf = (ref: string) => text(node(ref), `vlan.${ref.split(".")[1]}`);
  function vlan(hops: Hop[]): Problem {
    const crossed = hops.slice(1).map((h, i) => [hops[i].into, h.out]).find(([p, q]) => (vlanOf(p) || "1") !== (vlanOf(q) || "1"));
    const why = say("Le VLAN dividono uno switch in reti separate: chi è in una non raggiunge chi è nell'altra, anche con i cavi a posto.",
      "VLANs split a switch into separate networks: devices in one cannot reach the other, even with the cables in place.");
    if (!crossed) {
      const tagged = hops.flatMap((h) => [h.out, h.into]).find((r) => isRouter(node(r)) && vlanOf(r));
      return {
        id: `vlan-${tagged ?? [hops[0].out, hops.at(-1)!.into].sort().join("-")}`, why,
        what: say("I due capi di un cavo usano VLAN diverse.", "The two ends of a cable use different VLANs."),
        look: say("Confronta le VLAN scritte sulle porte lungo la strada: devono essere uguali.", "Compare the VLANs set on the ports along the way: they must match."),
      };
    }
    // è fuori posto la porta con la VLAN meno usata su quello switch; a parità quella diversa dalla 1 di fabbrica
    const weight = (ref: string) => cables.flatMap((l) => [l.from, l.to]).filter((r) => idOf(r) === idOf(ref) && vlanOf(r) === vlanOf(ref)).length + (vlanOf(ref) === "1" ? 0.5 : 0);
    const [odd, other] = weight(crossed[0]) < weight(crossed[1]) ? crossed : [crossed[1], crossed[0]];
    return {
      id: `vlan-${odd}`, why,
      what: say(`${quoted(portName(odd))} di ${name(node(odd))} è in un'altra VLAN: ha la ${vlanOf(odd)}, mentre ${quoted(portName(other))} ha la ${vlanOf(other)}.`,
        `${quoted(portName(odd))} on ${name(node(odd))} is in another VLAN: it has ${vlanOf(odd)}, while ${quoted(portName(other))} has ${vlanOf(other)}.`),
      look: say(`Nella scheda di ${name(node(odd))} metti la stessa VLAN sulle due porte.`, `In the settings of ${name(node(odd))} set the same VLAN on both ports.`),
    };
  }

  // ---------------------------------------------------------------- Indirizzi
  const seats = nodes.filter((n) => n.type !== "switch" && n.type !== "internet").flatMap((n) => n.terminals.filter((t) => t.id !== "wan").map(({ id }): Seat => {
    const own = (field: string) => text(n, isRouter(n) ? `${field}.${id}` : field);
    const ip = isRouter(n) || own("mode") === "static" ? usableIp(own("ip"), own("prefix")) : null;
    return { ref: `${n.id}.${id}`, node: n, ip, prefix: Number(own("prefix")), gateway: isRouter(n) ? "" : own("gateway") };
  }));
  const isAuto = (s: Seat) => !isRouter(s.node) && text(s.node, "mode") === "dhcp";

  /** Stessa rete locale? Lo dice il ping, con due indirizzi di prova al posto di quelli scritti: contano solo cavi e VLAN. */
  const known = new Map<string, boolean>();
  function joined(a: Seat, b: Seat): boolean {
    if (a.node === b.node) return false;
    const key = [a.ref, b.ref].sort().join();
    if (!known.has(key)) {
      const probe = nodes.map((n) => ({
        ...n, fields: n.fields?.map(({ id }) => {
          const [kind, port = n.terminals[0].id] = id.split("."), ref = `${n.id}.${port}`;
          const mine = ref === a.ref ? "10.0.0.1" : ref === b.ref ? "10.0.0.2" : "";
          return { id, value: kind === "vlan" ? text(n, id) : kind === "mode" ? "static" : kind === "ip" ? mine : kind === "prefix" ? "24" : "" };
        }),
      }));
      known.set(key, ping(probe, links, {}, a.node.id, b.node.id).ok);
    }
    return known.get(key)!;
  }
  const lan = (s: Seat) => seats.filter((x) => x === s || joined(s, x));
  const routerPorts = (s: Seat) => lan(s).filter((x) => isRouter(x.node));
  const givesDhcp = (s: Seat) => isRouter(s.node) && text(s.node, `dhcp.${s.ref.split(".")[1]}`) === "si";

  // il DHCP dà il primo indirizzo libero della rete del router, come in lan.ts
  for (const s of seats.filter(isAuto)) {
    const from = routerPorts(s).find((x) => givesDhcp(x) && x.ip !== null);
    if (!from) continue;
    const size = 2 ** (32 - from.prefix), start = netOf(from, from.ip!) * size, used = new Set(lan(s).map((x) => x.ip));
    let ip = start + 1;
    while (used.has(ip)) ip++;
    if (ip < start + size - 1) Object.assign(s, { ip, prefix: from.prefix, gateway: toText(from.ip!) });
  }

  const inCard = (s: Seat) => say(`Nella scheda di ${name(s.node)}`, `In the settings of ${name(s.node)}`);

  /** Porta LAN del router senza indirizzo: spesso è la porta sbagliata */
  function emptyPort(s: Seat): Problem {
    const ready = seats.find((x) => x.node === s.node && x.ip !== null);
    return {
      id: `lan-${s.ref}`,
      what: ready ? say(`Il cavo è nella porta ${portName(s.ref)} del router, che non è configurata.`, `The cable is in the router's ${portName(s.ref)} port, which is not set up.`)
        : say(`La porta ${portName(s.ref)} del router non ha un indirizzo valido.`, `The router's ${portName(s.ref)} port has no valid address.`),
      why: say("Ogni porta LAN del router è una rete a sé, con il suo indirizzo. Senza indirizzo il router lì non risponde.", "Each LAN port of the router is its own network, with its own address. Without an address the router does not answer there."),
      look: ready ? say(`Sposta il cavo nella porta ${portName(ready.ref)}, che un indirizzo ce l'ha.`, `Move the cable to the ${portName(ready.ref)} port, which does have an address.`)
        : say(`${inCard(s)} scrivi indirizzo e maschera di quella porta.`, `${inCard(s)} enter the address and mask of that port.`),
    };
  }

  /** Che cosa manca a un apparato per avere un indirizzo solo suo */
  function address(s: Seat): Problem[] {
    if (s.ip !== null) {
      const same = lan(s).filter((x) => x.ip === s.ip);
      if (same.length < 2) return [];
      const ip = toText(s.ip);
      return [{
        id: `duplicate-${ip}`,
        what: say(`${list(same.map((x) => name(x.node)))} hanno lo stesso indirizzo, ${ip}.`, `${list(same.map((x) => name(x.node)))} have the same address, ${ip}.`),
        why: say("È come avere due case con lo stesso numero civico: la rete non sa a chi consegnare (conflitto di indirizzi IP).", "It is like two houses with the same number: the network cannot tell where to deliver (IP address conflict)."),
        look: say("Dai a uno dei due un indirizzo che nella rete non usa nessuno.", "Give one of them an address nobody else on the network is using."),
      }];
    }
    if (isRouter(s.node)) return [emptyPort(s)];
    if (isAuto(s)) {
      const ports = routerPorts(s), router = nodes.find((n) => seats.some((x) => x.node === n && givesDhcp(x)));
      if (!ports.length && router) return apart(s.node, router); // il DHCP c'è, ma non ci si arriva
      if (ports.length && ports.every((x) => x.ip === null)) return [emptyPort(ports[0])];
      // ponytail: un DHCP attivo che ha finito gli indirizzi prende la stessa spiegazione; con le reti /24 delle lezioni non capita
      const all = lan(s).filter((x) => isAuto(x) && x.ip === null);
      const fixable = nodes.some((n) => isRouter(n) && n.fields?.some((f) => f.id.startsWith("dhcp.") && !f.locked));
      return [{
        id: "dhcp",
        what: all.length > 1 ? say(`${list(all.map((x) => name(x.node)))} non hanno un indirizzo.`, `${list(all.map((x) => name(x.node)))} have no address.`)
          : say(`${name(s.node)} non ha un indirizzo.`, `${name(s.node)} has no address.`),
        why: say("In automatico (DHCP) l'indirizzo lo dà la rete, ma qui non lo assegna nessuno: non c'è un server DHCP attivo.", "With automatic addressing (DHCP) the network provides the address, but nobody hands them out here: there is no active DHCP server."),
        look: fixable
          ? say("Attiva il server DHCP sulla porta LAN del router, oppure scegli «Fisso» e scrivi tu l'indirizzo.", "Turn on the DHCP server on the router's LAN port, or choose “Static” and enter the address yourself.")
          : say("Apri la scheda dell'apparato, scegli «Fisso» e scrivi tu indirizzo e maschera.", "Open the device's settings, choose “Static” and enter the address and mask yourself."),
      }];
    }
    if (!isSet("ip", text(s.node, "ip"))) {
      return [{
        id: `address-${s.node.id}`,
        what: say(`${name(s.node)} non ha un indirizzo.`, `${name(s.node)} has no address.`),
        why: say("L'indirizzo IP dice agli altri dove trovarlo. Con «Fisso» lo devi scrivere tu.", "The IP address tells the others where to find it. With “Static” you have to enter it."),
        look: say(`${inCard(s)} scrivi un indirizzo libero della tua rete.`, `${inCard(s)} enter a free address from your network.`),
      }];
    }
    if (!isSet("prefix", text(s.node, "prefix"))) {
      return [{
        id: `mask-${s.node.id}`,
        what: say(`A ${name(s.node)} manca la maschera.`, `${name(s.node)} has no subnet mask.`),
        why: say("La maschera dice quale parte dell'indirizzo è il nome della rete. Senza, l'apparato non sa chi sono i suoi vicini.", "The mask says which part of the address is the network. Without it the device cannot tell who its neighbours are."),
        look: say(`${inCard(s)} scegli la stessa maschera degli altri apparati.`, `${inCard(s)} choose the same mask as the other devices.`),
      }];
    }
    return [{
      id: `reserved-${s.node.id}`,
      what: say(`${name(s.node)} ha un indirizzo che non si può usare: ${text(s.node, "ip")}.`, `${name(s.node)} has an address that cannot be used: ${text(s.node, "ip")}.`),
      why: say("Il primo indirizzo di una rete è il nome della rete, l'ultimo serve per parlare a tutti (broadcast). Anche quelli che iniziano con 0, 127 o da 224 in su hanno altri usi.",
        "The first address of a network is the name of the network, the last one is for talking to everybody (broadcast). Those starting with 0, 127, or 224 and above also have other uses."),
      look: say(`${inCard(s)} scegli un numero in mezzo, che non usa nessuno.`, `${inCard(s)} choose a number in between that nobody is using.`),
    }];
  }

  /** Con chi si confronta un indirizzo (s ne ha uno): la porta del router o, se non c'è, l'apparato che va d'accordo con più vicini */
  function reference(s: Seat): Seat {
    const all = lan(s).filter((x) => x.ip !== null), friends = (x: Seat) => all.filter((y) => sees(x, y) && sees(y, x)).length;
    return all.find((x) => isRouter(x.node)) ?? all.reduce((best, x) => (friends(x) > friends(best) ? x : best));
  }
  /** Stanno nella stessa rete anche come indirizzi? */
  function subnet(s: Seat, ref: Seat): Problem[] {
    if (s === ref || (sees(s, ref) && sees(ref, s))) return [];
    const [first, last] = range(sees(ref, s) ? s : ref), card = `${toText(s.ip!)} /${s.prefix}`;
    if (!sees(ref, s)) {
      return [{
        id: `outside-${s.node.id}`,
        what: say(`${name(s.node)} è in un'altra rete rispetto a ${name(ref.node)}.`, `${name(s.node)} is on a different network from ${name(ref.node)}.`),
        why: say(`Il suo indirizzo è ${card}, ma la rete di ${name(ref.node)} va da ${first} a ${last} (sottorete).`, `Its address is ${card}, but the network of ${name(ref.node)} runs from ${first} to ${last} (subnet).`),
        look: say(`${inCard(s)} controlla la prima parte dell'indirizzo: dev'essere uguale a quella degli altri.`, `${inCard(s)} check the first part of the address: it must match the others.`),
      }];
    }
    return [{
      id: `narrow-${s.node.id}`,
      what: say(`${name(s.node)} ha la maschera sbagliata.`, `${name(s.node)} has the wrong subnet mask.`),
      why: say(`Con la maschera /${s.prefix} crede che la sua rete vada solo da ${first} a ${last}. ${name(ref.node)} è ${toText(ref.ip!)}: sta fuori, quindi non gli risponde.`,
        `With mask /${s.prefix} it believes its network only runs from ${first} to ${last}. ${name(ref.node)} is ${toText(ref.ip!)}: that is outside, so it does not answer.`),
      look: say(`Confronta la sua maschera con quella di ${name(ref.node)}, che è /${ref.prefix}.`, `Compare its mask with the one on ${name(ref.node)}, which is /${ref.prefix}.`),
    }];
  }

  /** Per uscire dalla propria rete serve l'indirizzo del router */
  function exit(s: Seat, port: Seat): Problem[] {
    const { gateway } = s;
    if (gateway === toText(port.ip!)) return [];
    const look = say(`Apri la scheda di ${name(port.node)} e leggi l'indirizzo della porta ${portName(port.ref)}: il gateway è quello.`, `Open the settings of ${name(port.node)} and read the address of the ${portName(port.ref)} port: that is the gateway.`);
    if (!isSet("ip", gateway)) {
      return [{
        id: `gateway-${s.node.id}`, look,
        what: say(`${name(s.node)} non sa da dove uscire: manca il gateway.`, `${name(s.node)} does not know the way out: the gateway is missing.`),
        why: say("Con i vicini parla da solo. Per tutto il resto, internet compreso, deve passare dal router (gateway).", "It talks to its neighbours directly. For everything else, internet included, it has to go through the router (gateway)."),
      }];
    }
    const owner = lan(s).find((x) => x.ip !== null && toText(x.ip) === gateway);
    return [{
      id: `gateway-${s.node.id}`, look,
      what: say(`${name(s.node)} ha il gateway sbagliato: ${gateway}.`, `${name(s.node)} has the wrong gateway: ${gateway}.`),
      why: owner
        ? say(`Quello è l'indirizzo di ${name(owner.node)}, che non porta i dati fuori dalla rete. Lo fa solo il router.`, `That is the address of ${name(owner.node)}, which does not carry data out of the network. Only the router does.`)
        : say("A quell'indirizzo non c'è il router: i dati diretti fuori non trovano l'uscita.", "The router is not at that address: data going outside cannot find the exit."),
    }];
  }

  // ---------------------------------------------------------------- Dalla richiesta alla causa
  /** La prima lista non vuota: finché c'è un problema più in basso, quelli sopra non si vedono ancora */
  const firstOf = (...steps: (() => Problem[])[]): Problem[] => steps.reduce<Problem[]>((found, step) => (found.length ? found : step()), []);
  /** Dall'apparato alla sua porta del router */
  const toRouter = (s: Seat, port: Seat) => firstOf(
    () => (port.ip === null ? [emptyPort(port)] : []), () => address(s), () => address(port), () => subnet(s, port), () => exit(s, port));

  function open(t: NetworkTest): Problem {
    const [a, b] = [name(node(t.from)), name(node(t.to))], [s, d] = [t.from, t.to].map((id) => seats.find((x) => x.node.id === id));
    const direct = s && d && joined(s, d);
    return {
      id: `open-${[t.from, t.to].sort().join("-")}`,
      what: say(`${a} raggiunge ${b}, ma non dovrebbe.`, `${a} can reach ${b}, but it should not.`),
      why: direct ? say("Stanno nella stessa rete locale: niente li separa.", "They are on the same local network: nothing separates them.")
        : say("Il router fa passare i dati tra le loro due reti.", "The router lets data through between their networks."),
      look: direct ? say("Mettili in due VLAN diverse, o su due switch separati.", "Put them in two different VLANs, or on two separate switches.")
        : say("Controlla le regole del firewall tra le due porte LAN: quella direzione va bloccata.", "Check the firewall rules between the two LAN ports: that direction must be blocked."),
    };
  }

  function causes(t: NetworkTest): Problem[] {
    if (!t.ok) return [open(t)];
    const from = node(t.from), to = node(t.to), s = seats.find((x) => x.node === from), d = seats.find((x) => x.node === to);
    if (!s) return [];
    if (to.type === "internet") {
      const port = isRouter(from) ? undefined : routerPorts(s).sort((a, b) => Number(a.ip === null) - Number(b.ip === null))[0];
      const router = port?.node ?? (isRouter(from) ? from : nodes.find(isRouter));
      if (!router) return [];
      return [...lineCable(router, to), ...(port ? toRouter(s, port) : router === from ? [] : apart(from, router))];
    }
    if (!d) return [];
    if (isRouter(from) || isRouter(to)) { // il ping al router o dal router
      const [host, router] = isRouter(to) ? [s, to] : [d, from], port = routerPorts(host).find((x) => x.node === router);
      return port ? toRouter(host, port) : apart(from, to);
    }
    if (joined(s, d)) {
      return firstOf(() => [...address(s), ...address(d)], () => [...subnet(s, reference(s)), ...subnet(d, reference(d))], () => subnet(d, s));
    }
    // due reti dello stesso router
    const [ports, others] = [routerPorts(s), routerPorts(d)];
    const pair = ports.flatMap((p) => others.filter((q) => q.node === p.node).map((q) => [p, q]))[0];
    if (!pair) return apart(from, to);
    const [p, q] = pair;
    return firstOf(() => [...toRouter(s, p), ...toRouter(d, q)], () => (p.node.type !== "firewall" ? [] : [{
      id: `rule-${p.ref}-${q.ref}`,
      what: say(`Il firewall ferma i dati da ${name(from)} a ${name(to)}.`, `The firewall stops data from ${name(from)} to ${name(to)}.`),
      why: say(`La regola da ${portName(p.ref)} a ${portName(q.ref)} è su «Blocca».`, `The rule from ${portName(p.ref)} to ${portName(q.ref)} is set to “Block”.`),
      look: say(`Nella scheda di ${name(p.node)} controlla quella regola.`, `Check that rule in the settings of ${name(p.node)}.`),
    }]));
  }

  const found = failed.flatMap((t) => {
    const list = causes(t);
    // rete più strana delle lezioni: almeno il sintomo e da dove cominciare
    return list.length ? list : [{
      id: `other-${t.id}`,
      what: say(`${name(node(t.from))} non riceve risposta da ${name(node(t.to))}.`, `${name(node(t.from))} gets no reply from ${name(node(t.to))}.`),
      why: say("I dati si fermano lungo la strada, all'andata o al ritorno.", "The data stops along the way, going or coming back."),
      look: say("Segui la strada un pezzo alla volta: cavi, VLAN, indirizzi, gateway.", "Follow the path one piece at a time: cables, VLANs, addresses, gateway."),
    }];
  });
  return [...new Map(found.map((p) => [p.id, p])).values()].sort((a, b) => rank(a) - rank(b));
}
