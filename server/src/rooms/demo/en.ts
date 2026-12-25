// Inglese delle tre demo pubbliche e dei giochi completi (role-*/en.ts), accanto all'italiano. La chiave è il testo
// italiano: così id, forma e ordine dei dati restano quelli veri. Solo server: contiene anche gli aiuti.
import { config } from "../../config.js";
import { gameRole, getRoom, roleRoomIds } from "../catalog.js";
import { EN as SVILUPPATORE } from "../role-dev/en.js";
import { EN as ELETTRICISTA } from "../role-elettricista/en.js";
import { EN as SISTEMISTA } from "../role-sistemista/en.js";
import type { PlayEn, RoomEn } from "../types.js";

/** Testi dei giochi completi; le parole comuni restano nel dizionario della demo. */
const ROLE_EN: Record<string, Record<string, string>> = { sviluppatore: SVILUPPATORE, elettricista: ELETTRICISTA, sistemista: SISTEMISTA };

/**
 * Il gioco (standard, composto o demo) ha l'inglese? Le demo sempre; gli altri solo con ENGLISH_GAMES=1
 * e se tutte le stanze sono nostre: una stanza scritta dall'azienda lascia in italiano tutta la partita.
 */
export function hasEnglish(game: string): boolean {
  if (game === "demo-sviluppatore" || game === "demo-elettricista" || game === "demo-sistemista") return true;
  const role = config.englishGames && gameRole(game);
  return !!role && Object.hasOwn(ROLE_EN, role) && roleRoomIds(game).every((id) => !getRoom(id)!.companyId);
}

const EN: Record<string, string> = {
  // Ruoli e stanze
  Sviluppatore: "Developer",
  Elettricista: "Electrician",
  "Sistemista di rete": "Network engineer",
  "Stagista (prova)": "Intern (demo)",
  "Junior Developer (prova)": "Junior Developer (demo)",
  "Apprendista (prova)": "Apprentice (demo)",
  "Aiuto elettricista (prova)": "Electrician's mate (demo)",
  "Tecnico di rete (prova)": "Network technician (demo)",

  // Oggetti nelle stanze
  "Computer della reception": "Reception computer",
  "Lavagna del benvenuto": "Welcome whiteboard",
  Schedario: "Filing cabinet",
  "Banco accoglienza": "Front desk",
  Pianta: "Plant",
  Porta: "Door",
  "Postazione di Anna": "Anna's workstation",
  "Postazione di Luca": "Luca's workstation",
  "Lavagna kanban": "Kanban board",
  Scrivania: "Desk",
  "Quadro provvisorio di cantiere": "Temporary site distribution board",
  "Scatola di derivazione": "Junction box",
  "Banco con il tester": "Bench with the tester",
  "Parete di montaggio": "Mounting wall",
  Scala: "Ladder",
  "Bobina di cavo": "Cable drum",
  "Faro da cantiere": "Site floodlight",
  "Quadro di piano": "Floor distribution board",
  "Banco con il multimetro": "Bench with the multimeter",
  "Scatola delle prese": "Socket wiring box",
  "Scrivania del capocantiere": "Site manager's desk",
  "Armadio di rete": "Network cabinet",
  "Lavagna della rete": "Network whiteboard",
  "Armadio dei cavi": "Cable cupboard",
  "Postazione dell'assistenza": "Help desk workstation",
  "Postazione delle prove": "Test workstation",
  "Lavagna dei guasti": "Fault board",

  // Sviluppatore
  "La cassa di prova": "The test till",
  "Il programma aggiorna la cassa due volte. Che numero stampa?": "The program updates the cash total twice. What number does it print?",
  "Prima si toglie, poi si moltiplica.": "First it subtracts, then it multiplies.",
  "I file di un sito": "The files of a website",
  "Collega ogni estensione a ciò che di solito contiene.": "Match each file extension to what it usually contains.",
  "Struttura della pagina": "Page structure",
  "Colori e impaginazione": "Colours and layout",
  "Interrogazioni alla banca dati": "Database queries",
  "Uno riguarda l'aspetto grafico.": "One of them is about how the page looks.",
  ".sql parla con la banca dati.": ".sql talks to the database.",
  "Il semaforo dei test": "The test gate",
  "Ogni rilascio richiede tutti i test verdi. Oggi il rilascio è stato fatto rispettando la regola. Cosa si può dire con certezza?":
    "Every release requires all tests to pass. Today's release was made following the rule. What can you say for certain?",
  "I test erano tutti verdi": "All the tests passed",
  "Almeno un test era rosso": "At least one test failed",
  "Non c'erano test": "There were no tests",
  "La regola non ammette eccezioni.": "The rule allows no exceptions.",
  "Se c'è stato il rilascio, la condizione era soddisfatta.": "If the release happened, the condition was met.",
  "La prima pagina online": "Your first page online",
  "Metti in ordine i passi per pubblicare una pagina.": "Put the steps for publishing a web page in order.",
  "Scrivi il file della pagina": "Write the page file",
  "Aprilo sul tuo computer e controllalo": "Open it on your computer and check it",
  "Carica il file sul server": "Upload the file to the server",
  "Controlla l'indirizzo pubblico": "Check the public URL",
  "Non si carica ciò che non si è provato.": "Never upload something you haven't tested.",
  "L'ultimo controllo si fa sull'indirizzo pubblico.": "The final check is done on the public URL.",
  "Accesso che non riesce": "The login that fails",
  "Il login funziona con «anna@sito.it» ma fallisce con «Anna@Sito.it». Qual è la causa più probabile?":
    "Login works with “anna@site.com” but fails with “Anna@Site.com”. What is the most likely cause?",
  "Il confronto distingue maiuscole e minuscole": "The comparison is case-sensitive",
  "La password è troppo lunga": "The password is too long",
  "Il server è spento": "The server is down",
  "Guarda cosa cambia tra i due testi.": "Look at what differs between the two strings.",
  "Maiuscole e minuscole.": "Upper and lower case.",
  "Richieste in arrivo": "Incoming requests",
  "Un server completa 5 richieste al secondo, sempre allo stesso ritmo. Quante ne completa in 2 minuti?":
    "A server completes 5 requests per second at a steady rate. How many does it complete in 2 minutes?",
  "Prima trasforma i minuti in secondi.": "Convert the minutes to seconds first.",
  "120 secondi per 5.": "120 seconds times 5.",

  // Elettricista
  "Due pile in fila": "Two cells in series",
  "Due pile da 1,5 V sono collegate in serie. Quanti volt legge il multimetro ai due estremi?":
    "Two 1.5 V cells are connected in series. How many volts does the multimeter read across the two ends?",
  "In serie le tensioni si sommano.": "In series, voltages add up.",
  "1,5 + 1,5.": "1.5 + 1.5.",
  "La prolunga rovinata": "The damaged extension lead",
  "Trovi in cantiere una prolunga con la guaina tagliata. Che cosa fai?": "On site you find an extension lead with a cut in its outer sheath. What do you do?",
  "La tolgo dal servizio e lo segnalo": "Take it out of service and report it",
  "La uso stando attento": "Use it, but carefully",
  "La copro con un pezzo di cartone": "Cover it with a piece of cardboard",
  "Un cavo scoperto non si usa.": "A damaged cable must not be used.",
  "Va tolta dal servizio e segnalata.": "It has to be taken out of service and reported.",
  "La spia spenta": "The unlit indicator",
  "Se la spia è accesa, sulla linea c'è tensione. La spia è spenta. Cosa si può dire con certezza?":
    "If the indicator lamp is lit, the line is live. The lamp is not lit. What can you say for certain?",
  "Non si può sapere se c'è tensione": "You cannot tell whether the line is live",
  "Sulla linea non c'è tensione": "The line is not live",
  "Sulla linea c'è sicuramente tensione": "The line is definitely live",
  "La spia potrebbe anche essere guasta.": "The lamp itself could be faulty.",
  "La regola parla solo del caso in cui è accesa.": "The rule only covers the case where the lamp is lit.",
  "La luce del ripostiglio": "The storeroom light",
  "Collega la lampada del ripostiglio: l'interruttore la accende e la spegne interrompendo la fase. Usa il blu per il neutro e il giallo-verde per la terra.":
    "Wire up the storeroom light: the switch turns it on and off by breaking the line conductor. Use blue for the neutral and green-and-yellow for the protective earth.",
  "Il filo marrone va dal quadro all'interruttore, poi dall'interruttore alla lampada.":
    "The brown wire runs from the distribution board to the switch, then from the switch to the lamp.",
  "Blu e giallo-verde vanno dritti dal quadro alla lampada.": "Blue and green-and-yellow go straight from the distribution board to the lamp.",
  Quadro: "Distribution board",
  Interruttore: "Switch",
  Lampada: "Lamp",
  "Filo marrone da 1,5 mm²": "Brown wire, 1.5 mm²",
  "Filo blu da 1,5 mm²": "Blue wire, 1.5 mm²",
  "Filo giallo-verde da 1,5 mm²": "Green-and-yellow wire, 1.5 mm²",
  "Il campanello di casa": "The doorbell",
  "Collega ogni componente del campanello a ciò che fa.": "Match each part of the doorbell circuit to what it does.",
  Pulsante: "Push button",
  Trasformatore: "Transformer",
  Suoneria: "Chime",
  "Chiude il circuito solo finché è premuto": "Closes the circuit only while it is held down",
  "Abbassa la tensione di rete": "Steps down the mains voltage",
  "Produce il suono": "Makes the sound",
  "Il pulsante torna su da solo.": "A push button springs back on its own.",
  "Il trasformatore lavora sulla tensione.": "A transformer acts on voltage.",
  "Il faro da lavoro": "The work light",
  "Un faro da 460 W è collegato a 230 V. Quanta corrente legge il multimetro?": "A 460 W work light is connected to 230 V. What current does the multimeter read?",
  "460 diviso 230.": "460 divided by 230.",
  "Le luci del deposito": "The warehouse lights",
  "Tre lampade LED da 10 W restano accese 5 ore. Quanti wattora consumano in tutto?":
    "Three 10 W LED lamps stay on for 5 hours. How many watt-hours do they use in total?",
  "Prima somma le potenze.": "Add up the power ratings first.",
  "30 W per 5 ore.": "30 W for 5 hours.",

  // Sistemista
  "Lo switch piccolo": "The small switch",
  "Uno switch ha 8 porte. Una va al router e 5 vanno ai computer. Quante porte sono ancora libere?":
    "A switch has 8 ports. One goes to the router and 5 go to computers. How many ports are still free?",
  porte: "ports",
  "Conta anche il cavo che va al router.": "Remember to count the cable to the router.",
  "Togli dalle porte dello switch quelle già occupate.": "Subtract the ports in use from the ports on the switch.",
  "La mail che ha fretta": "The urgent email",
  "Una mail dice che la tua casella sarà chiusa oggi se non scrivi subito la password in una pagina. Che cosa fai?":
    "An email says your mailbox will be closed today unless you enter your password on a web page right away. What do you do?",
  "Non apro la pagina e segnalo la mail": "Don't open the page, and report the email",
  "Scrivo la password, poi la cambio": "Enter the password, then change it",
  "Rispondo alla mail per chiedere se è vera": "Reply to the email to ask whether it is genuine",
  "Chi gestisce la posta non ha bisogno della tua password.": "Whoever runs the mail system doesn't need your password.",
  "La fretta serve a non farti pensare.": "The urgency is there to stop you thinking.",
  "Il router e il video": "The router and the video",
  "Se il router è spento, nessun computer dell'ufficio va su internet. Adesso Anna guarda un video su internet dal computer dell'ufficio. Che cosa è certo?":
    "If the router is off, no computer in the office can get online. Right now Anna is watching an online video on an office computer. What is certain?",
  "Il router è acceso": "The router is on",
  "Il router è spento": "The router is off",
  "Tutti i computer dell'ufficio sono accesi": "All the office computers are on",
  "Con il router spento Anna potrebbe guardare il video?": "Could Anna watch the video if the router were off?",
  "La regola non parla degli altri computer accesi.": "The rule says nothing about whether the other computers are on.",
  "Internet in sala d'attesa": "Internet in the waiting room",
  "Porta internet al computer e all'access point della sala d'attesa. Il router è già configurato sulla LAN 1: mancano solo i cavi. La fibra va dalla linea alla porta WAN, poi si passa dallo switch.":
    "Get the waiting room's computer and access point online. The router is already configured on LAN 1: only the cables are missing. The fibre runs from the incoming line to the WAN port, then everything goes through the switch.",
  "Parti dalla linea in arrivo e segui la strada fino al computer.": "Start at the incoming line and follow the path to the computer.",
  "La fibra serve una volta sola: gli altri collegamenti usano il cavo di rete.": "You only need the fibre once: the other links use network cable.",
  "Arrivo fibra": "Fibre inlet",
  "Uscita fibra": "Fibre output",
  Computer: "Computer",
  "Porta di rete": "Network port",
  Indirizzo: "Address mode",
  "Automatico (DHCP)": "Automatic (DHCP)",
  Fisso: "Static",
  "Indirizzo IP": "IP address",
  Maschera: "Subnet mask",
  Attivo: "On",
  Spento: "Off",
  "Cavo di rete Cat 6": "Cat 6 network cable",
  "Cavo in fibra ottica": "Fibre optic cable",
  "Da Computer a internet: deve rispondere": "From Computer to the internet: must reply",
  "Da Access point a internet: deve rispondere": "From Access point to the internet: must reply",
  "Tre sigle di rete": "Three network acronyms",
  "Collega ogni sigla al suo significato.": "Match each acronym to its meaning.",
  "La rete dentro casa o ufficio": "The network inside a home or office",
  "Il collegamento verso reti lontane, come internet": "The connection to distant networks, such as the internet",
  "Un passaggio protetto che attraversa internet": "A protected tunnel across the internet",
  "La L di LAN sta per «locale».": "The L in LAN stands for “local”.",
  "La VPN si usa spesso per lavorare da casa.": "A VPN is often used for working from home.",
  "I metri del cavo": "Cable length",
  "Un collegamento di rete in rame può essere lungo al massimo 100 metri. Nel muro ci sono già 80 metri di cavo e nell'armadio altri 5. Quanti metri restano per il cavo fino al computer?":
    "A copper network link can be at most 100 metres long. There are already 80 metres of cable in the wall and another 5 in the cabinet. How many metres are left for the cable to the computer?",
  metri: "metres",
  "I tre pezzi di cavo si sommano.": "The three lengths of cable add up.",
  "Togli dal massimo i metri già usati.": "Subtract the metres already used from the maximum.",
  "Riavviare il router": "Restarting the router",
  "Il router si è bloccato e va riavviato staccando la spina. Metti in ordine i passi.":
    "The router has frozen and needs a power cycle: unplug it to restart it. Put the steps in order.",
  "Avvisa chi sta usando la rete": "Warn the people using the network",
  "Stacca la spina del router": "Unplug the router",
  "Aspetta mezzo minuto": "Wait half a minute",
  "Riattacca la spina e aspetta le spie": "Plug it back in and wait for the lights",
  "Prova ad aprire un sito": "Try opening a website",
  "Un riavvio fa cadere la rete a tutti: chi lavora deve saperlo.": "A restart takes the network down for everyone: people working need to know.",
  "Prima di provare un sito aspetta che le spie siano ferme.": "Wait for the lights to settle before trying a website.",

  // Campi e porte ripetuti di router e switch
  ...Object.fromEntries([1, 2, 3].flatMap((n) => [
    [`LAN ${n}: indirizzo IP`, `LAN ${n}: IP address`],
    [`LAN ${n}: maschera`, `LAN ${n}: subnet mask`],
    [`LAN ${n}: server DHCP`, `LAN ${n}: DHCP server`],
    [`LAN ${n}: VLAN (vuoto = senza etichetta)`, `LAN ${n}: VLAN (blank = untagged)`],
  ])),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => [[`Porta ${n}`, `Port ${n}`], [`Porta ${n}: VLAN`, `Port ${n}: VLAN`]])),
};

/** Traduzione di un testo: prima quella del ruolo, poi quella della demo (l'unica, se il ruolo non è indicato). */
const find = (text: string, role: string): string | undefined =>
  [ROLE_EN[role] ?? {}, EN].find((dict) => Object.hasOwn(dict, text))?.[text];
/** Inglese di un testo italiano; sigle, unità e nomi di file restano come sono. */
export const toEnglish = (text: string, role = ""): string => find(text, role) ?? text;
export const isTranslated = (text: string, role = ""): boolean => find(text, role) !== undefined;

const TEXT_KEYS = ["title", "prompt", "text", "label", "unit"];
/** Copia dei dati pubblici con i soli testi in inglese; nel codice della demo `cassa` diventa `cash`, l'altro codice non cambia. */
function translate(value: unknown, role: string, key = ""): unknown {
  if (typeof value === "string") {
    if (key === "code") return value.replaceAll("cassa", "cash");
    return TEXT_KEYS.includes(key) ? toEnglish(value, role) : value;
  }
  if (Array.isArray(value)) return value.map((v) => translate(v, role, key));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translate(v, role, k)]));
  return value;
}

interface PublicTexts {
  role: string;
  title: string;
  scene: { props: { id: string; label?: string }[] };
  puzzles: { id: string; title: string; prompt: string; data: Record<string, unknown> }[];
}

/** Si parte dalla vista pubblica: stesso linguaggio di programmazione, stesso ordine, nessuna soluzione. */
export const englishRoom = (room: PublicTexts): RoomEn => ({
  title: toEnglish(room.title, room.role),
  props: Object.fromEntries(room.scene.props.flatMap((p) => (p.label ? [[p.id, toEnglish(p.label, room.role)]] : []))),
  puzzles: Object.fromEntries(room.puzzles.map((p) => [p.id, {
    title: toEnglish(p.title, room.role), prompt: toEnglish(p.prompt, room.role), data: translate(p.data, room.role) as Record<string, unknown>,
  }])),
});

export const englishPlay = (role: { id: string; title: string }, rooms: { id: string; title: string }[]): PlayEn => ({
  roleTitle: toEnglish(role.title, role.id),
  rooms: Object.fromEntries(rooms.map((r) => [r.id, toEnglish(r.title, role.id)])),
});
