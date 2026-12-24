// Le 5 stanze del ruolo "sistemista" (prove pratiche = reti da costruire o data.view, teoriche = senza view).
// Riferimenti: IEEE 802.1Q (VLAN), 802.1D (STP), 802.3; TIA-568 (cablaggio); RFC 791, 1918, 2131, 3927, 4632; GDPR art. 33.
// I contenuti vanno ricontrollati da un sistemista prima dell'uso con candidati veri.
// Le soluzioni e gli aiuti stanno SOLO qui: toPublicRoom (catalog.ts) non li copia mai nella vista del candidato.
import type { NetworkRule, Puzzle, Room, SceneProp } from "../types.js";
import { E, H, W, choice, door, expectedSec, lan, match, numeric, sequence, slot } from "../build.js";
import { NETWORK_ENABLED } from "../network/enabled.js";

const CABLES = ["cat6", "telefono", "fibra"];
const FIBRE: [string, string, string] = ["net.out", "r.wan", "fibra"];
const fixed = (...nodes: string[]): NetworkRule[] => nodes.map((node) => ({ kind: "static", node }));
const DHCP = { mode: "dhcp" };
const still = (ip: string, prefix: string, gateway: string) => ({ mode: "static", ip, prefix, gateway });
const lanOf = (n: number, ip: string, dhcp: "si" | "no", vlan = "") => ({ [`ip.lan${n}`]: ip, [`prefix.lan${n}`]: ip && "24", [`dhcp.lan${n}`]: dhcp, [`vlan.lan${n}`]: vlan });
/** LAN che il testo dice di non usare */
const UNUSED_LAN3 = lanOf(3, "", "no");
const RULES = ["lan1.lan2", "lan1.lan3", "lan2.lan1", "lan2.lan3", "lan3.lan1", "lan3.lan2"].map((r) => `rule.${r}`);
const CLOSED = Object.fromEntries(RULES.map((r) => [r, "blocca"]));
const ports = (vlan: string, ...list: number[]) => Object.fromEntries(list.map((n) => [`vlan.${n}`, vlan]));
/** VLAN senza nessuno: porte spente */
const OFF = "999";

// ---------------------------------------------------------------- Livello 1: Apprendista
const apprendista: Puzzle[] = [
  // RETI
  lan(H("si-1-01", 1, "reti", "La rete del nuovo ufficio", "Porta internet a due computer. La linea arriva in fibra ottica ed entra nella porta WAN del router. Router e computer si uniscono con lo switch. I computer aspettano un indirizzo automatico: il router ha già il suo sulla LAN 1, ma il server DHCP è spento.", "Segui la linea: fibra, router, switch, computer.", "Apri la scheda del router e guarda le voci della LAN 1."),
    { net: ["internet", 0], r: ["router", 1, "Router", {}, { "ip.lan1": "192.168.1.1", "prefix.lan1": "24" }], s: ["switch", 5], a: ["pc", 6, "Computer di Anna", {}, DHCP], b: ["pc", 7, "Computer di Luca", {}, DHCP] },
    CABLES, [["a", "net", true], ["b", "net", true], ["a", "b", true]], [],
    { cables: [FIBRE, ["r.lan1", "s.1", "cat6"], ["a.lan", "s.2", "cat6"], ["b.lan", "s.3", "cat6"]], config: { r: { "dhcp.lan1": "si" } } }),
  lan(H("si-1-02", 1, "reti", "Il negozio apre domani", "Metti in rete la cassa, la stampante e l'access point del negozio. La rete è già pronta sulla LAN 2 del router, con il DHCP attivo. La stampante è rimasta su un indirizzo fisso vuoto: mettila in automatico. Tutti devono andare su internet.", "Conta gli apparati: una porta del router non basta, serve lo switch.", "Conta anche quale porta LAN del router usi."),
    { net: ["internet", 0], r: ["router", 1, "Router", {}, lanOf(2, "192.168.8.1", "si")], s: ["switch", 5], c: ["pc", 4, "Cassa", {}, DHCP], t: ["stampante", 6, "Stampante", { mode: "static" }], w: ["access-point", 7, "Access point", {}, DHCP] },
    CABLES, [["c", "net", true], ["t", "net", true], ["w", "net", true], ["c", "t", true]], [],
    { cables: [FIBRE, ["r.lan2", "s.1", "cat6"], ["c.lan", "s.2", "cat6"], ["t.lan", "s.3", "cat6"], ["w.lan", "s.4", "cat6"]], config: { t: DHCP } }),
  // PRATICHE
  match(H("si-1-03", 1, "reti", "Ogni cavo al suo posto", "Collega ogni cavo al collegamento per cui si usa.", "Il monitor non si collega alla rete.", "La linea veloce dell'operatore arriva con la luce, non con il rame."),
    [["Cavo di rete Cat 6", "Dal computer allo switch"], ["Cavo in fibra ottica", "Dalla linea dell'operatore al router"], ["Cavo HDMI", "Dal computer al monitor"], ["Cavo telefonico", "Dalla presa del telefono a un telefono analogico"]], "ledger"),
  sequence(H("si-1-04", 1, "reti", "Cambiare uno switch guasto", "Devi sostituire uno switch guasto con uno uguale. Metti in ordine i passi.", "Prima di staccare i cavi devi sapere dove rimetterli.", "Le spie si guardano quando tutto è di nuovo collegato."),
    ["Segna a quale porta va ogni cavo", "Spegni lo switch guasto e stacca i cavi", "Monta lo switch nuovo e rimetti i cavi nelle stesse porte", "Accendi lo switch nuovo e controlla le spie", "Prova la rete da un computer"], "procedure"),
  // Cat 6: 1 Gbit/s fino a 100 m (1000BASE-T); Cat 3 e coassiale da antenna non sono cavi per questo uso.
  choice(H("si-1-05", 1, "reti", "Il cavo per l'ufficio in fondo", "Devi collegare un computer allo switch con un percorso di 60 metri e una velocità di 1 Gbit/s. In magazzino leggi le etichette. Quale cavo prendi?", "Serve un cavo di rete adatto a velocità e distanza.", "Scarta i cavi per telefono, antenna e corrente."),
    ["Cat 6 - rete, 1 Gbit/s fino a 100 metri", "Cat 3 - telefonia, 10 Mbit/s fino a 100 metri", "Coassiale RG6 - antenna TV e satellite", "Cavo elettrico 3 x 1,5 mm² - 230 V"], 0, "documents"),
  // si-1-06: 24 - (15 + 3 + 2 + 1) = 3.
  numeric(H("si-1-06", 1, "calcolo", "Le porte che restano", "Uno switch ha 24 porte. Ci colleghi 15 computer, 3 stampanti, 2 access point e il router, con un cavo ciascuno. Quante porte restano libere?", "Anche il router occupa una porta.", "Somma i cavi e toglili dal numero delle porte."),
    3, "porte", "calculator"),
  // TEORICHE
  match(H("si-1-07", 1, "reti", "Chi fa che cosa", "Collega ogni apparato al suo compito.", "Lo switch lavora dentro una sola rete, il router tra reti diverse.", "Uno di questi apparati usa le onde radio."),
    [["Switch", "Unisce con i cavi gli apparati della stessa rete"], ["Router", "Collega reti diverse, per esempio l'ufficio e internet"], ["Access point", "Porta la rete senza fili a telefoni e portatili"], ["Firewall", "Decide quale traffico può passare"]]),
  choice(H("si-1-08", 1, "reti", "Il compito del DHCP", "In quasi tutte le reti c'è un servizio DHCP. A che cosa serve?", "Senza DHCP bisogna aprire la scheda di ogni computer.", "Pensa a che cosa succede quando un portatile entra in rete."),
    ["Dà da solo l'indirizzo IP agli apparati che entrano in rete", "Traduce i nomi dei siti, come www.example.com, nei loro indirizzi IP", "Blocca il traffico pericoloso"], 0),
  // RFC 1918: 192.168.0.0/16 è privata; gli altri tre sono indirizzi pubblici (8.8.8.8 e 1.1.1.1 sono DNS pubblici, 151.1.0.0 è fuori da 10/8, 172.16/12 e 192.168/16).
  choice(H("si-1-09", 1, "reti", "Un indirizzo privato", "Gli indirizzi privati si usano dentro case e uffici e non girano su internet. Quale di questi è privato?", "Lo stesso indirizzo privato si trova in tante case diverse.", "È dello stesso tipo di quello che di solito ha il router di casa."),
    ["192.168.1.20", "8.8.8.8", "1.1.1.1", "151.1.10.20"], 0),
  choice(H("si-1-10", 1, "sicurezza", "La password di fabbrica", "Accendi un router nuovo. Si entra con utente «admin» e password «admin», scritti anche nel manuale su internet. Che cosa fai?", "Quella password la conosce chiunque abbia letto il manuale.", "La sicurezza si sistema prima di mettere il router in servizio."),
    ["La cambio subito con una password lunga e diversa dalle altre", "La lascio così, tanto il router è chiuso a chiave dentro un armadio", "La cambio solo se succede qualcosa"], 0),
  // Contronominale: spia spenta -> niente rete; il computer è in rete -> spia accesa.
  choice(H("si-1-11", 1, "logica", "La spia dello switch", "Se la spia della porta è spenta, il computer collegato a quella porta non è in rete. Il computer di Marta è in rete. Che cosa è certo?", "Immagina la spia spenta: Marta potrebbe essere in rete?", "La regola non parla della velocità della linea."),
    ["La spia della sua porta è accesa", "La spia della sua porta è spenta", "Il computer di Marta naviga più veloce degli altri"], 0),
];

// ---------------------------------------------------------------- Livello 2: Tecnico di rete
const tecnico: Puzzle[] = [
  // RETI
  lan(H("si-2-01", 2, "reti", "Il server dei file", "La rete è 192.168.10.0/24, il router è 192.168.10.1 e dà gli indirizzi ai computer. Collega tutto. Dai al server un indirizzo fisso libero. La stampante ha già il suo e lo tiene fisso, ma non esce su internet: un valore è sbagliato, trovalo e correggilo.", "Il server ha bisogno di indirizzo, maschera e gateway.", "Confronta il gateway della stampante con l'indirizzo del router."),
    { net: ["internet", 0], r: ["router", 1, "Router", {}, lanOf(1, "192.168.10.1", "si")], s: ["switch", 5], v: ["server", 2, "Server dei file"], t: ["stampante", 6, "Stampante", still("192.168.10.50", "24", "192.168.1.1")], p: ["pc", 7, "Computer di Sara", {}, DHCP] },
    CABLES, [["p", "v", true], ["p", "t", true], ["v", "net", true], ["t", "net", true]], fixed("v", "t"),
    { cables: [FIBRE, ["r.lan1", "s.1", "cat6"], ["v.lan", "s.2", "cat6"], ["t.lan", "s.3", "cat6"], ["p.lan", "s.4", "cat6"]], config: { v: { ip: "192.168.10.10", prefix: "24", gateway: "192.168.10.1" }, t: { gateway: "192.168.10.1" } } }),
  // Con /25 l'archivio (.200) vede solo 128-255: né il router (.1) né i computer sono nella sua rete.
  lan(H("si-2-02", 2, "diagnosi", "L'archivio che non risponde", "La rete è 192.168.20.0/24 e il router è 192.168.20.1. I computer aspettano un indirizzo automatico, ma il DHCP del router è spento. L'archivio è un server con indirizzo fisso: chi l'ha installato ha sbagliato un valore. Collega tutto e fai rispondere l'archivio.", "Prima fai avere un indirizzo ai computer, poi pensa all'archivio.", "L'indirizzo dell'archivio va bene. Controlla gli altri due valori con i dati della rete."),
    { net: ["internet", 0], r: ["router", 1, "Router", {}, { "ip.lan1": "192.168.20.1", "prefix.lan1": "24" }], s: ["switch", 5], a: ["pc", 4, "Computer 1", {}, DHCP], b: ["pc", 6, "Computer 2", {}, DHCP], v: ["server", 7, "Archivio", { prefix: "25", gateway: "192.168.20.1" }, { mode: "static", ip: "192.168.20.200" }] },
    CABLES, [["a", "v", true], ["b", "v", true], ["b", "net", true], ["v", "net", true]], [],
    { cables: [FIBRE, ["r.lan1", "s.1", "cat6"], ["a.lan", "s.2", "cat6"], ["b.lan", "s.3", "cat6"], ["v.lan", "s.4", "cat6"]], config: { r: { "dhcp.lan1": "si" }, v: { prefix: "24" } } }),
  // PRATICHE
  // TIA-568, schema B: 1 bianco-arancio, 2 arancio, 3 bianco-verde, 4 blu, 5 bianco-blu, 6 verde, 7 bianco-marrone, 8 marrone.
  match(H("si-2-03", 2, "reti", "Il connettore T568B", "Prepari un connettore di rete RJ45 con lo schema T568B. Collega questi quattro fili al loro contatto.", "Nello schema B si parte dalla coppia arancione, prima il filo chiaro.", "I due fili della coppia verde non sono vicini: in mezzo ci sono i blu."),
    [["Filo bianco-arancio", "Contatto 1"], ["Filo arancio", "Contatto 2"], ["Filo bianco-verde", "Contatto 3"], ["Filo verde", "Contatto 6"]], "wiring"),
  sequence(H("si-2-04", 2, "reti", "Un cavo fatto a mano", "Devi montare un connettore RJ45 su un cavo di rete. Metti in ordine i passi.", "I fili si tagliano pari quando sono già in ordine.", "Dopo la pinza non si torna indietro: prima controlla che i fili arrivino in fondo."),
    ["Togli un pezzo di guaina esterna", "Metti i fili nell'ordine dello schema", "Taglia i fili tutti alla stessa lunghezza", "Infila i fili fino in fondo al connettore", "Stringi il connettore con la pinza", "Controlla il cavo con il tester"], "procedure"),
  // B: gateway fuori dalla rete; C: 192.168.50 è un'altra rete, il gateway non è raggiungibile; D: .255 è il broadcast.
  choice(H("si-2-05", 2, "diagnosi", "Quattro schede, una giusta", "Il router di un ufficio è 192.168.5.1 e la rete è 192.168.5.0/24. Quattro computer hanno un indirizzo fisso. Quale di loro va su internet?", "Computer e gateway devono stare nella stessa rete, e il gateway è il router.", "L'ultimo indirizzo di una rete non si può dare a un computer."),
    ["Computer A - indirizzo 192.168.5.20 /24, gateway 192.168.5.1", "Computer B - indirizzo 192.168.5.21 /24, gateway 192.168.1.1", "Computer C - indirizzo 192.168.50.22 /24, gateway 192.168.5.1", "Computer D - indirizzo 192.168.5.255 /24, gateway 192.168.5.1"], 0, "documents"),
  // si-2-06: 3 GB = 3.000 MB = 24.000 megabit; / 100 = 240 s.
  numeric(H("si-2-06", 2, "calcolo", "Quanto dura la copia", "Devi copiare un file da 3 GB su una linea da 100 megabit al secondo, tutta libera. Conta 1 GB = 1.000 MB e 1 byte = 8 bit. Quanti secondi servono?", "Il file è in byte, la linea in bit: usa la stessa unità.", "Trasforma il file in megabit, poi dividi per la velocità della linea."),
    240, "secondi", "calculator"),
  // TEORICHE
  choice(H("si-2-07", 2, "diagnosi", "I siti non si aprono", "Da un computer il ping a 1.1.1.1 risponde, ma nessun sito si apre scrivendo il suo nome. Qual è la causa più probabile?", "Se risponde un indirizzo su internet, cavo e router funzionano.", "Chi trasforma il nome di un sito in un indirizzo?"),
    ["Il DNS non risponde o è impostato male", "Il cavo di rete del computer è scollegato", "Il gateway del computer è sbagliato", "Lo switch dell'ufficio è spento"], 0),
  match(H("si-2-08", 2, "reti", "Servizi e porte", "Collega ogni servizio alla sua porta standard.", "HTTPS è la versione protetta di HTTP.", "Per amministrare un server a distanza si usa la porta più bassa delle quattro."),
    [["HTTP, siti senza protezione", "Porta 80"], ["HTTPS, siti protetti", "Porta 443"], ["SSH, comandi a distanza", "Porta 22"], ["DNS, nomi dei siti", "Porta 53"]]),
  // si-2-09: 2^8 - 2 = 254.
  numeric(H("si-2-09", 2, "calcolo", "Quanti apparati ci stanno", "Nella rete 192.168.5.0/24 il primo e l'ultimo indirizzo non si danno agli apparati. Quanti indirizzi restano in tutto, compreso quello del router?", "Con /24 cambia solo l'ultimo dei quattro numeri.", "L'ultimo numero va da 0 a 255: quanti valori sono? Togline due."),
    254, "indirizzi"),
  choice(H("si-2-10", 2, "sicurezza", "La chiavetta trovata", "Nel parcheggio dell'azienda trovi una chiavetta USB con scritto «stipendi». Che cosa fai?", "Chi lascia una chiavetta così spera che qualcuno sia curioso.", "Anche solo collegarla a un computer può fare danni."),
    ["La consegno a chi segue la sicurezza, senza collegarla", "La apro sul mio computer per capire a chi restituirla", "La collego a un computer vecchio che non usa più nessuno, così non rischio"], 0),
  choice(H("si-2-11", 2, "logica", "Uno solo non naviga", "Dieci computer sono sullo stesso switch. Nove vanno su internet, uno no. Da dove cominci a cercare?", "Quello che serve a tutti e dieci sta funzionando.", "Che cosa ha di suo il computer che non naviga?"),
    ["Dal cavo e dalle impostazioni di quel computer", "Dal router, perché è lui che porta internet a tutto l'ufficio", "Dalla linea dell'operatore"], 0),
];

// ---------------------------------------------------------------- Livello 3: Sistemista
const FIREWALL = "Router con firewall";
const sistemista: Puzzle[] = [
  // RETI. Due gruppi da due apparati, uno switch solo e la LAN 3 fuori uso: per separarli servono le VLAN.
  lan(H("si-3-01", 3, "reti", "Uffici e ospiti", "Con uno switch solo fai due reti separate: uffici sulla LAN 1, ospiti sulla LAN 2. Tutti vanno su internet, ma gli ospiti non raggiungono gli uffici. Il firewall è già pronto e blocca il traffico tra le due LAN. La LAN 3 non si usa. I numeri delle VLAN li scegli tu.", "Le porte dello switch con la stessa VLAN formano una rete.", "Dallo switch partono due cavi verso il router, uno per ogni VLAN."),
    { net: ["internet", 0], r: ["firewall", 1, FIREWALL, {}, { ...lanOf(1, "192.168.10.1", "si"), ...lanOf(2, "192.168.20.1", "si"), ...UNUSED_LAN3, ...CLOSED }], s: ["switch", 5], u: ["pc", 2, "Computer ufficio", {}, DHCP], v: ["server", 3, "Server", {}, still("192.168.10.10", "24", "192.168.10.1")], w: ["access-point", 6, "Access point ospiti", {}, DHCP], g: ["pc", 7, "Computer ospiti", {}, DHCP] },
    CABLES, [["u", "v", true], ["u", "net", true], ["v", "net", true], ["w", "net", true], ["g", "net", true], ["w", "v", false], ["g", "v", false], ["g", "u", false]], [],
    { cables: [FIBRE, ["r.lan1", "s.1", "cat6"], ["u.lan", "s.2", "cat6"], ["v.lan", "s.3", "cat6"], ["r.lan2", "s.5", "cat6"], ["w.lan", "s.6", "cat6"], ["g.lan", "s.7", "cat6"]], config: { s: ports("20", 5, 6, 7) } }),
  lan(H("si-3-02", 3, "reti", "La sala corsi", "Gli uffici usano già la LAN 1, rete 192.168.10.0/24. Per la sala corsi crea sulla LAN 2 un'altra rete, a tua scelta, con il DHCP. C'è uno switch solo: separa le due reti con le VLAN. Tutti vanno su internet. Il firewall blocca già il traffico tra le due LAN. La LAN 3 non si usa.", "Alla LAN 2 servono indirizzo, maschera e DHCP.", "La sala corsi va su una VLAN diversa, compreso il cavo che va alla LAN 2."),
    { net: ["internet", 0], r: ["firewall", 1, FIREWALL, {}, { ...lanOf(1, "192.168.10.1", "si"), ...UNUSED_LAN3, ...CLOSED }], s: ["switch", 5], v: ["server", 2, "Server contabilità", {}, still("192.168.10.10", "24", "192.168.10.1")], u: ["pc", 3, "Computer contabilità", {}, DHCP], c: ["pc", 6, "Computer corso 1", {}, DHCP], d: ["pc", 7, "Computer corso 2", {}, DHCP] },
    CABLES, [["u", "v", true], ["u", "net", true], ["v", "net", true], ["c", "net", true], ["d", "net", true], ["c", "d", true], ["c", "v", false], ["d", "u", false], ["u", "c", false]], [],
    { cables: [FIBRE, ["r.lan1", "s.1", "cat6"], ["v.lan", "s.2", "cat6"], ["u.lan", "s.3", "cat6"], ["r.lan2", "s.5", "cat6"], ["c.lan", "s.6", "cat6"], ["d.lan", "s.7", "cat6"]], config: { r: { "ip.lan2": "192.168.30.1", "prefix.lan2": "24", "dhcp.lan2": "si" }, s: ports("30", 5, 6, 7) } }),
  // PRATICHE
  sequence(H("si-3-03", 3, "diagnosi", "Dal cavo al sito", "Un computer non apre nessun sito. Metti in ordine i controlli, dal più vicino al computer al più lontano. Il nome dei siti si controlla per ultimo.", "Senza un indirizzo è inutile fare un ping.", "Prima il router dell'ufficio, poi un indirizzo su internet."),
    ["Controlla il cavo e la spia della porta", "Controlla l'indirizzo IP del computer", "Fai un ping al gateway", "Fai un ping a un indirizzo IP su internet", "Controlla che il DNS traduca il nome di un sito"], "procedure"),
  // si-3-04: 2^(32-26) - 2 = 62.
  numeric(H("si-3-04", 3, "calcolo", "Una rete più piccola", "Per un magazzino usi la rete 10.20.30.0/26. Quanti indirizzi puoi dare agli apparati, tolti quello di rete e quello di broadcast?", "Un indirizzo ha 32 bit: quanti ne restano per gli apparati?", "Ogni bit in più raddoppia gli indirizzi. Alla fine togline due."),
    62, "indirizzi", "calculator"),
  // si-3-05: /28 = 14, /27 = 30, /26 = 62, /25 = 126.
  choice(H("si-3-05", 3, "calcolo", "La sottorete che basta", "Una sala macchine avrà 25 apparati, router compreso. Vuoi sprecare meno indirizzi possibile. Quale rete scegli?", "Calcola quanti indirizzi utili ha ogni rete.", "Parti dalla più piccola e fermati alla prima che basta."),
    ["10.9.0.0 /28", "10.9.0.0 /27", "10.9.0.0 /26", "10.9.0.0 /25"], 1, "documents"),
  // 169.254.0.0/16: indirizzo che il computer si dà da solo senza DHCP (RFC 3927).
  match(H("si-3-06", 3, "diagnosi", "Il sintomo e la causa", "Collega quello che vedi alla causa più probabile.", "Un indirizzo che comincia per 169.254 il computer se lo dà da solo.", "Il ping al gateway divide i guasti dell'ufficio da quelli fuori."),
    [["Il computer ha un indirizzo 169.254.10.8", "Nessun server DHCP ha risposto"], ["La spia della porta è spenta", "Cavo scollegato o rotto"], ["Il gateway risponde, internet no", "Guasto tra il router e l'operatore"], ["Gli indirizzi rispondono, i nomi no", "DNS spento o impostato male"]], "ledger"),
  // TEORICHE
  choice(H("si-3-07", 3, "reti", "A che cosa serve una VLAN", "Su uno switch configuri due VLAN. Che cosa ottieni?", "I cavi e lo switch restano gli stessi.", "Due computer in VLAN diverse si comportano come se avessero due switch diversi."),
    ["Due reti separate sullo stesso switch", "Una linea internet due volte più veloce per tutti gli uffici", "Dati cifrati su tutti i cavi dello switch"], 0),
  // si-3-08: 192.168.4.70/26 -> blocco 64-127.
  choice(H("si-3-08", 3, "calcolo", "Vicini di rete", "Un computer ha indirizzo 192.168.4.70 con maschera /26. Quale di questi indirizzi è nella sua stessa rete?", "Una rete /26 contiene 64 indirizzi in fila.", "Le reti cominciano da 0, 64, 128 e 192: in quale blocco cade il computer?"),
    ["192.168.4.30", "192.168.4.100", "192.168.4.130", "192.168.5.70"], 1),
  // RFC 1035 (A, MX, CNAME), RFC 3596 (AAAA).
  match(H("si-3-09", 3, "reti", "I record del DNS", "Collega ogni record DNS a quello che indica.", "Un indirizzo IPv6 è lungo quattro volte un indirizzo IPv4.", "MX sta per «mail exchange»."),
    [["A", "L'indirizzo IPv4 di un nome"], ["AAAA", "L'indirizzo IPv6 di un nome"], ["MX", "Il server che riceve la posta del dominio"], ["CNAME", "Un altro nome a cui questo rimanda"]]),
  choice(H("si-3-10", 3, "sicurezza", "Lo switch a distanza", "Devi configurare uno switch dal tuo computer. Lo switch offre questi servizi. Quale usi?", "La password dello switch viaggia sulla rete.", "Solo uno di questi servizi cifra quello che scrivi."),
    ["SSH, porta 22", "Telnet, porta 23", "HTTP, porta 80"], 0),
  // si-3-11: porta 3 = 20; porta 1 non 10 e non 20 -> 30; resta porta 2 = 10.
  choice(H("si-3-11", 3, "logica", "Tre porte, tre VLAN", "Le porte 1, 2 e 3 di uno switch sono in tre VLAN diverse: 10, 20 e 30. La porta 3 è nella VLAN 20. La porta 1 non è nella VLAN 10. Quale porta è nella VLAN 10?", "Parti dalla porta di cui sai già la VLAN.", "Che cosa resta alla porta 1?"),
    ["La porta 1", "La porta 2", "La porta 3"], 1),
];

// ---------------------------------------------------------------- Livello 4: Sistemista specializzato
const specializzato: Puzzle[] = [
  // RETI. Porte già assegnate: a ogni VLAN ne servono 3 e lo switch al piano terra ne ha 2, quindi tutte e due passano dal trunk.
  lan(H("si-4-01", 4, "reti", "Le telecamere a parte", "Due piani, due switch, un solo cavo giallo tra i due, sulle porte 8. Porte in VLAN 10: uffici, LAN 1. Porte in VLAN 20: telecamere, LAN 2, con indirizzo fisso nella rete 192.168.20.0/24. Le porte in VLAN 999 e la LAN 3 non si usano. Tutti vanno su internet.", "Il cavo tra gli switch deve portare tutte e due le VLAN.", "Le telecamere hanno come gateway la LAN 2, che è 192.168.20.1."),
    {
      net: ["internet", 0], r: ["firewall", 1, FIREWALL, {}, { ...lanOf(1, "192.168.10.1", "si"), ...lanOf(2, "192.168.20.1", "no"), ...UNUSED_LAN3, ...CLOSED }],
      s: ["switch", 5, "Switch piano terra", {}, { ...ports("10", 1, 2), ...ports("20", 3, 4), ...ports(OFF, 5, 6, 7) }], t: ["switch", 6, "Switch primo piano", {}, { ...ports("10", 1), ...ports("20", 2), ...ports(OFF, 3, 4, 5, 6, 7) }],
      a: ["pc", 4, "Computer piano terra", {}, DHCP], c: ["telecamera", 2, "Telecamera ingresso", {}, { mode: "static" }], b: ["pc", 7, "Computer primo piano", {}, DHCP], d: ["telecamera", 3, "Telecamera scale", {}, { mode: "static" }],
    },
    ["cat6", "cat6-giallo", "fibra"], [["a", "b", true], ["a", "net", true], ["b", "net", true], ["c", "d", true], ["c", "net", true], ["d", "net", true], ["a", "c", false], ["b", "d", false], ["d", "b", false]],
    [{ kind: "material", from: "switch", to: "switch", material: "cat6-giallo" }],
    {
      cables: [FIBRE, ["r.lan1", "s.1", "cat6"], ["a.lan", "s.2", "cat6"], ["r.lan2", "s.3", "cat6"], ["c.lan", "s.4", "cat6"], ["s.8", "t.8", "cat6-giallo"], ["b.lan", "t.1", "cat6"], ["d.lan", "t.2", "cat6"]],
      config: { s: ports("trunk", 8), t: ports("trunk", 8), c: { ip: "192.168.20.11", prefix: "24", gateway: "192.168.20.1" }, d: { ip: "192.168.20.12", prefix: "24", gateway: "192.168.20.1" } },
    }),
  lan(H("si-4-02", 4, "reti", "Etichette dal router", "Il router manda già il traffico con l'etichetta: VLAN 10 sulla LAN 1 (uffici), VLAN 20 sulla LAN 2 (telecamere). Gli switch sono due e si uniscono con un cavo. Le porte in VLAN 999 e la LAN 3 non si usano. Tutti vanno su internet; le telecamere restano separate dagli uffici.", "Una porta che riceve traffico con l'etichetta non può essere una porta normale.", "Le porte da impostare sono quattro: tre su uno switch e una sull'altro."),
    {
      net: ["internet", 0], r: ["firewall", 1, FIREWALL, {}, { ...lanOf(1, "192.168.10.1", "si", "10"), ...lanOf(2, "192.168.20.1", "si", "20"), ...UNUSED_LAN3, ...CLOSED }],
      s: ["switch", 5, "Switch sede", {}, { ...ports("10", 1), ...ports("20", 2), ...ports(OFF, 3, 4, 5) }], t: ["switch", 6, "Switch magazzino", {}, { ...ports("10", 1), ...ports("20", 2), ...ports(OFF, 3, 4, 5, 6, 7) }],
      a: ["pc", 4, "Computer sede", {}, DHCP], c: ["telecamera", 2, "Telecamera cortile", {}, DHCP], b: ["pc", 7, "Computer magazzino", {}, DHCP], d: ["telecamera", 3, "Telecamera magazzino", {}, DHCP],
    },
    ["cat6", "fibra", "telefono"], [["a", "b", true], ["a", "net", true], ["b", "net", true], ["c", "net", true], ["d", "net", true], ["a", "c", false], ["b", "d", false], ["c", "b", false]], [],
    {
      cables: [FIBRE, ["r.lan1", "s.6", "cat6"], ["r.lan2", "s.7", "cat6"], ["a.lan", "s.1", "cat6"], ["c.lan", "s.2", "cat6"], ["s.8", "t.8", "cat6"], ["b.lan", "t.1", "cat6"], ["d.lan", "t.2", "cat6"]],
      config: { s: ports("trunk", 6, 7, 8), t: ports("trunk", 8) },
    }),
  // PRATICHE
  match(H("si-4-03", 4, "diagnosi", "Il cavo che va piano", "Un cavo si ferma a 100 Mbit/s. Il tester trova guasti i contatti 4, 5, 7 e 8. Rifai il connettore con lo schema T568B: collega ogni filo al suo contatto.", "Nella coppia blu viene prima il filo a tinta unita.", "Nella coppia marrone viene prima il filo chiaro."),
    [["Filo blu", "Contatto 4"], ["Filo bianco-blu", "Contatto 5"], ["Filo bianco-marrone", "Contatto 7"], ["Filo marrone", "Contatto 8"]], "wiring"),
  sequence(H("si-4-04", 4, "incidenti", "Aggiornare il firewall", "Devi aggiornare il software del firewall dell'azienda. Durante il riavvio internet si ferma. Metti in ordine i passi.", "Chi lavora deve saperlo prima, non dopo.", "Se l'aggiornamento va male, che cosa ti serve per tornare indietro?"),
    ["Concorda l'orario e avvisa gli utenti", "Salva una copia della configurazione", "Installa l'aggiornamento e riavvia", "Prova internet, accessi e regole principali", "Comunica che il lavoro è finito"], "procedure"),
  // si-4-05: 120 - 3 × 25 = 45 W; 45 / 12 = 3,75 -> 3.
  numeric(H("si-4-05", 4, "calcolo", "La corrente dello switch", "Uno switch PoE alimenta gli apparati attraverso il cavo di rete e può dare in tutto 120 W. Ha già 3 access point da 25 W ciascuno. Quante telecamere da 12 W puoi aggiungere al massimo?", "Calcola prima quanti watt restano.", "Una telecamera non si può alimentare a metà."),
    3, "telecamere", "calculator"),
  // Vince la rotta più precisa (prefisso più lungo), RFC 4632.
  choice(H("si-4-06", 4, "reti", "La strada del pacchetto", "Un router ha queste quattro rotte. Arriva un pacchetto per 10.2.3.7. Quale rotta usa?", "Più rotte vanno bene: vince la più precisa.", "Più grande è il numero dopo la barra, più piccola è la rete."),
    ["10.0.0.0 /8 - verso la sede A", "10.2.0.0 /16 - verso la sede B", "10.2.3.0 /24 - verso la sede C", "0.0.0.0 /0 - verso internet"], 2, "documents"),
  // TEORICHE
  choice(H("si-4-07", 4, "diagnosi", "Un cavo di troppo", "Qualcuno unisce due switch con un secondo cavo. Sugli switch lo Spanning Tree (STP) è spento. In pochi secondi tutta la rete si blocca. Perché?", "I due cavi formano un cerchio.", "Un messaggio mandato a tutti viene ripetuto da ogni switch."),
    ["I messaggi broadcast girano in tondo e riempiono la rete", "I computer si ritrovano tutti con lo stesso indirizzo IP e si disturbano", "Il secondo cavo consuma troppa corrente"], 0),
  match(H("si-4-08", 4, "reti", "Porte da ufficio", "Scrivi le regole del firewall. Collega ogni servizio alla porta che usa di solito.", "La posta tra server usa un numero a due cifre.", "Il desktop remoto di Windows ha il numero più alto."),
    [["SMTP, posta tra server", "Porta 25"], ["SNMP, controllo degli apparati", "Porta 161"], ["LDAPS, elenco utenti cifrato", "Porta 636"], ["RDP, desktop remoto", "Porta 3389"]]),
  // si-4-09: 2^(26-24) = 4.
  numeric(H("si-4-09", 4, "calcolo", "Dividere una rete", "Dividi la rete 192.168.8.0/24 in reti più piccole, tutte /26. Quante ne ottieni?", "Confronta quanti indirizzi ha una /24 e quanti una /26.", "Ogni bit in più nella maschera divide la rete in due."),
    4, "reti"),
  choice(H("si-4-10", 4, "incidenti", "Un riscatto sullo schermo", "Un computer dell'ufficio mostra una richiesta di riscatto e i suoi file non si aprono più. Il virus può passare agli altri dalla rete. Che cosa fai per prima cosa?", "Prima si ferma il danno, poi si ripara.", "Il computer infetto vede ancora le cartelle condivise?"),
    ["Lo stacco dalla rete e avviso chi gestisce gli incidenti", "Collego il disco dei backup per rimettere subito a posto i suoi file", "Pago, così i file tornano prima"], 0),
  // Vale la prima regola che corrisponde: la stampante non è il server, quindi si passa alla regola 2.
  choice(H("si-4-11", 4, "logica", "La prima regola che vale", "Un firewall legge le regole dall'alto e usa la prima adatta. 1: gli ospiti verso il server, blocca. 2: gli ospiti verso la stampante, consenti. 3: tutto il resto, blocca. Un ospite manda una stampa. Che cosa succede?", "Per ogni regola guarda chi parte e dove va.", "Trovata la regola giusta, le successive non si leggono."),
    ["Passa, per la regola 2", "È bloccata, per la regola 1", "È bloccata, per la regola 3"], 0),
];

// ---------------------------------------------------------------- Livello 5: Responsabile IT
const responsabile: Puzzle[] = [
  // RETI
  lan(H("si-5-01", 5, "reti", "Tre zone da zero", "Il firewall è vuoto. Crea tre reti private diverse: uffici, server e ospiti, una per ogni LAN. Uffici e ospiti usano il DHCP, il server ha un indirizzo fisso. Tutti vanno su internet. Tra le zone apri solo quello che serve: gli uffici raggiungono il server.", "Fai una zona per volta: indirizzo, maschera, DHCP, cavo.", "Basta una regola sola. Il verso conta: chi comincia la richiesta?"),
    { net: ["internet", 0], r: ["firewall", 1, "Firewall"], s: ["switch", 5], v: ["server", 2, "Server"], w: ["access-point", 3, "Access point ospiti", {}, DHCP], a: ["pc", 6, "Computer ufficio 1", {}, DHCP], b: ["pc", 7, "Computer ufficio 2", {}, DHCP] },
    CABLES, [["a", "v", true], ["b", "v", true], ["a", "net", true], ["v", "net", true], ["w", "net", true], ["v", "a", false], ["v", "w", false], ["w", "v", false], ["w", "a", false], ["a", "w", false]], fixed("v"),
    {
      cables: [FIBRE, ["r.lan1", "s.1", "cat6"], ["a.lan", "s.2", "cat6"], ["b.lan", "s.3", "cat6"], ["r.lan2", "v.lan", "cat6"], ["r.lan3", "w.lan", "cat6"]],
      config: {
        r: { "ip.lan1": "10.0.10.1", "prefix.lan1": "24", "dhcp.lan1": "si", "ip.lan2": "10.0.20.1", "prefix.lan2": "24", "ip.lan3": "10.0.30.1", "prefix.lan3": "24", "dhcp.lan3": "si", "rule.lan1.lan2": "consenti" },
        v: { ip: "10.0.20.10", prefix: "24", gateway: "10.0.20.1" },
      },
    }),
  lan(H("si-5-02", 5, "sicurezza", "Il firewall ereditato", "Rimetti in ordine il lavoro di un altro. Zone: LAN 1 uffici, LAN 2 server, LAN 3 ospiti. Gli uffici devono raggiungere i server; tra le zone nient'altro deve passare. Tutti vanno su internet, ma agli ospiti manca un indirizzo e il server ha un valore sbagliato. Collega e correggi.", "Scrivi quali passaggi servono davvero, poi confrontali con le regole una per una.", "Gli ospiti aspettano un indirizzo automatico. Il gateway del server deve stare nella sua rete."),
    {
      net: ["internet", 0], s: ["switch", 6],
      r: ["firewall", 1, "Firewall", { "dhcp.lan3": "no", ...Object.fromEntries(RULES.map((x) => [x, "consenti"])), "rule.lan1.lan2": "blocca" },
        Object.fromEntries(Object.entries({ ...lanOf(1, "10.0.10.1", "si"), ...lanOf(2, "10.0.20.1", "no"), ...lanOf(3, "10.0.30.1", "no") }).filter(([k]) => k !== "dhcp.lan3"))],
      a: ["pc", 4, "Computer ufficio", {}, DHCP], w: ["access-point", 5, "Access point ospiti", {}, DHCP],
      v: ["server", 3, "Server", { gateway: "10.0.10.1" }, { mode: "static", ip: "10.0.20.10", prefix: "24" }], k: ["server", 7, "Server di backup", {}, still("10.0.20.11", "24", "10.0.20.1")],
    },
    CABLES, [["a", "v", true], ["a", "k", true], ["v", "k", true], ["a", "net", true], ["v", "net", true], ["k", "net", true], ["w", "net", true], ["w", "v", false], ["w", "a", false], ["v", "a", false], ["a", "w", false], ["k", "w", false]], [],
    {
      cables: [FIBRE, ["r.lan1", "a.lan", "cat6"], ["r.lan2", "s.1", "cat6"], ["v.lan", "s.2", "cat6"], ["k.lan", "s.3", "cat6"], ["r.lan3", "w.lan", "cat6"]],
      config: { r: { ...CLOSED, "dhcp.lan3": "si", "rule.lan1.lan2": "consenti" }, v: { gateway: "10.0.20.1" } },
    }),
  // PRATICHE
  sequence(H("si-5-03", 5, "incidenti", "Il backup funziona davvero?", "Un backup mai provato non dà garanzie. Metti in ordine i passi di una prova di ripristino.", "Il ripristino non si prova sui dati che gli utenti stanno usando.", "Il risultato si scrive dopo aver controllato i dati."),
    ["Scegli il backup da provare", "Prepara un server di prova separato", "Ripristina il backup sul server di prova", "Controlla che i dati ci siano tutti e si aprano", "Annota tempi ed esito della prova"], "procedure"),
  choice(H("si-5-04", 5, "sicurezza", "Pubblicare un sito", "Il server web dell'azienda deve essere raggiungibile da internet solo in HTTPS. Si amministra solo dagli uffici, in SSH. Quale foglio di regole approvi?", "Da internet si apre una porta sola.", "Controlla da dove parte ogni regola, non solo la porta."),
    ["Internet: solo 443. Uffici: anche 22. Tutto il resto: blocca", "Internet: 443 e 22. Uffici: anche 22. Tutto il resto: blocca", "Internet: tutte le porte. Uffici: anche 22. Il resto: blocca", "Internet: solo 22. Uffici: solo 443. Tutto il resto: blocca"], 0, "documents"),
  // si-5-05: 30 × 24 × 60 = 43.200 minuti; 0,5% = 216.
  numeric(H("si-5-05", 5, "calcolo", "La promessa dell'operatore", "Il contratto promette una linea attiva per il 99,5% del tempo. In un mese di 30 giorni, quanti minuti di fermo sono ancora dentro la promessa?", "Calcola quanti minuti ci sono in 30 giorni.", "Il fermo permesso è la parte che manca per arrivare al 100%."),
    216, "minuti", "calculator"),
  match(H("si-5-06", 5, "sicurezza", "La regola 3-2-1", "Per i backup si usa spesso la regola 3-2-1. Collega ogni numero al suo significato.", "Se brucia l'ufficio, almeno una copia si deve salvare.", "Il numero più alto conta anche i dati originali."),
    [["3", "Copie dei dati in tutto, originale compreso"], ["2", "Supporti o sistemi diversi su cui tenerle"], ["1", "Copia conservata lontano dalla sede"]], "ledger"),
  // TEORICHE
  choice(H("si-5-07", 5, "sicurezza", "Lavorare da casa", "Venti persone devono aprire da casa i file del server aziendale. Quale soluzione scegli?", "Il server non deve essere visibile a tutta internet.", "Una password rubata da sola non deve bastare per entrare."),
    ["Una VPN con verifica in due passaggi", "Il desktop remoto del server aperto su internet, con una password lunga", "Una copia dei file su chiavette USB personali"], 0),
  choice(H("si-5-08", 5, "priorita", "Tre richieste insieme", "Alle 9 arrivano tre richieste insieme e in ufficio ci sei solo tu. Quale fai per prima?", "Guarda quante persone sono ferme adesso.", "Per quali richieste c'è già un'alternativa o più tempo?"),
    ["Il programma del magazzino è fermo e i camion aspettano", "Un collega chiede un secondo monitor per la prossima settimana", "Una stampante è rotta, ma quella accanto funziona e la usano tutti"], 0),
  // GDPR, art. 33: senza ingiustificato ritardo e, ove possibile, entro 72 ore da quando se ne viene a conoscenza.
  numeric(H("si-5-09", 5, "normativa", "Dati rubati", "Qualcuno ha copiato l'archivio dei clienti e per loro c'è un rischio. Secondo il GDPR, di norma entro quante ore da quando lo scopri devi avvisare il Garante della privacy?", "Il termine è scritto nell'articolo 33 del regolamento.", "Sono tre giorni interi, festivi compresi."),
    72, "ore"),
  // si-5-10: 10.1.0.0-10.1.3.255 = 4 reti /24 = 1.024 indirizzi = /22.
  choice(H("si-5-10", 5, "calcolo", "Una rotta al posto di quattro", "Una sede usa le reti 10.1.0.0/24, 10.1.1.0/24, 10.1.2.0/24 e 10.1.3.0/24. Quale rete unica le comprende tutte e quattro, senza indirizzi in più?", "Ogni volta che togli un bit alla maschera, la rete raddoppia.", "Da una rete a quattro reti: quante volte raddoppi?"),
    ["10.1.0.0/23", "10.1.0.0/22", "10.1.0.0/21", "10.1.0.0/16"], 1),
  // si-5-11: 5 × 4 / 2 = 10.
  numeric(H("si-5-11", 5, "logica", "Ogni sede con le altre", "Un'azienda ha 5 sedi. Ogni sede deve avere un collegamento VPN diretto con ciascuna delle altre. Un collegamento unisce due sedi e vale nei due versi. Quanti collegamenti servono?", "Conta quanti ne servono alla prima sede, poi quanti ne mancano alla seconda.", "Il collegamento tra Roma e Milano è lo stesso di quello tra Milano e Roma."),
    10, "collegamenti"),
];

// ---------------------------------------------------------------- Stanze e prop
// Rotazione: 0 guarda verso +z (parete nord), PI/2 verso +x (parete ovest), -PI/2 verso -x (parete est), PI verso -z (parete sud).
// Zona di partenza (centro, z = +depth/2 - 1.2) e corridoio centrale sempre liberi.
type RoomDef = { id: string; level: number; title: string; layout: string; timeLimitSec: number; pick: number; pool: Puzzle[]; props: SceneProp[] };
/** L'armadio di rete aperto, con il retro contro la parete sud. */
const rackWall = (x: number, z: number): SceneProp => slot({ id: "parete-montaggio", type: "install-wall", position: [x, 0, z], rotationY: Math.PI, label: "Armadio di rete" });

const DEFS: RoomDef[] = [
  {
    id: "si-apprendista", level: 1, title: "Apprendista", layout: "reception", timeLimitSec: 360, pick: 3, pool: apprendista,
    props: [
      rackWall(2.3, 3.85),
      slot({ id: "pc-reception", type: "terminal", position: [-2.75, 0, -1], rotationY: W, label: "Computer della reception" }),
      slot({ id: "lavagna-rete", type: "whiteboard", position: [-3, 0, 2], rotationY: W, label: "Lavagna della rete" }),
      slot({ id: "armadio-cavi", type: "cabinet", position: [3, 0, -0.5], rotationY: E, label: "Armadio dei cavi" }),
      { id: "pianta", type: "plant", position: [-4.25, 0, -1.5], label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "si-tecnico", level: 2, title: "Tecnico di rete", layout: "open-space", timeLimitSec: 480, pick: 3, pool: tecnico,
    props: [
      rackWall(3, 4.85),
      slot({ id: "pc-assistenza", type: "terminal", position: [-3.25, 0, -1.5], rotationY: W, label: "Postazione dell'assistenza" }),
      slot({ id: "pc-prove", type: "terminal", position: [3.25, 0, -1.5], rotationY: E, label: "Postazione delle prove" }),
      slot({ id: "lavagna-guasti", type: "whiteboard", position: [-3.5, 0, 1.5], rotationY: W, label: "Lavagna dei guasti" }),
      { id: "pianta", type: "plant", position: [6.5, 0, -4.25], label: "Pianta" },
      door(10),
    ],
  },
  {
    id: "si-sistemista", level: 3, title: "Sistemista", layout: "sala-riunioni", timeLimitSec: 600, pick: 4, pool: sistemista,
    props: [
      rackWall(2.2, 3.85),
      slot({ id: "lavagna-schema", type: "whiteboard", position: [-4.25, 0, -1], rotationY: W, label: "Schema della rete" }),
      slot({ id: "pc-sala", type: "terminal", position: [-4.25, 0, 2], rotationY: W, label: "Terminale della sala" }),
      slot({ id: "pc-controllo", type: "terminal", position: [4.5, 0, -1], rotationY: E, label: "Terminale di controllo" }),
      slot({ id: "armadio-ricambi", type: "cabinet", position: [4.25, 0, 1.75], rotationY: E, label: "Armadio dei ricambi" }),
      { id: "pianta", type: "plant", position: [-3, 0, -3], label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "si-specializzato", level: 4, title: "Sistemista specializzato", layout: "sala-server", timeLimitSec: 720, pick: 4, pool: specializzato,
    props: [
      rackWall(2.6, 4.85),
      slot({ id: "rack-core", type: "server-rack", position: [-3.5, 0, -1.5], rotationY: W, label: "Rack principale" }),
      slot({ id: "rack-piani", type: "server-rack", position: [-5.25, 0, 2.75], rotationY: W, label: "Rack dei piani" }),
      slot({ id: "monitor-rete", type: "log-monitor", position: [3, 0, -4], label: "Monitor della rete" }),
      slot({ id: "console", type: "terminal", position: [3.5, 0, 0], rotationY: E, label: "Console di servizio" }),
      { id: "rack-spento", type: "server-rack", position: [3.5, 0, -2.25], rotationY: E, label: "Rack spento" },
      { id: "armadio-cavi", type: "cabinet", position: [-3, 0, -4], label: "Armadio dei cavi" },
      door(10),
    ],
  },
  {
    id: "si-responsabile", level: 5, title: "Responsabile IT", layout: "ufficio-direzione", timeLimitSec: 840, pick: 4, pool: responsabile,
    props: [
      rackWall(-2.2, 4.85),
      slot({ id: "pc-direzione", type: "terminal", position: [-2.5, 0, -4], label: "Computer della direzione" }),
      slot({ id: "lavagna-progetto", type: "whiteboard", position: [-3.5, 0, -1], rotationY: W, label: "Lavagna del progetto" }),
      slot({ id: "monitor-allarmi", type: "log-monitor", position: [4.25, 0, -1], rotationY: E, label: "Monitor degli allarmi" }),
      slot({ id: "archivio-contratti", type: "cabinet", position: [2, 0, 2], rotationY: E, label: "Archivio dei contratti" }),
      { id: "pianta", type: "plant", position: [-2.25, 0, -2.5], label: "Pianta" },
      door(10),
    ],
  },
];

/** Secondi in più che chiede una rete rispetto agli altri enigmi del livello. */
const extraSec = (p: Puzzle) => p.expectedSec - expectedSec(p.level);

// Con gli impianti spenti restano fuori sia le reti da costruire sia il loro armadio.
export const ROLE_SISTEMISTA_ROOMS: Room[] = DEFS.map(({ layout, props, pool, ...d }) => {
  const puzzles = NETWORK_ENABLED ? pool : pool.filter((p) => p.type !== "network");
  return {
    ...d, role: "sistemista", skills: [...new Set(puzzles.map((p) => p.skill))], puzzles,
    // si estrae una rete sola: basta la più lunga
    timeLimitSec: d.timeLimitSec + Math.max(...puzzles.map(extraSec)),
    scene: { layout, props: NETWORK_ENABLED ? props : props.filter((p) => p.type !== "install-wall") },
  };
});

/** Tutte le reti, anche quando sono spente: i test le controllano sempre. */
export const SYSADMIN_NETWORK_PUZZLES: Puzzle[] = DEFS.flatMap((d) => d.pool.filter((p) => p.type === "network"));
