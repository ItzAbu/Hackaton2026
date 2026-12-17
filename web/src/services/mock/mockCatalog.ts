// Catalogo di PROVA per lo sviluppo senza server: 5 stanze, ognuna con un pool di enigmi.
// Testi e soluzioni definitivi stanno solo in server/. Caricato solo in sviluppo (vedi services/index.ts).
import type { Answer, LayoutId, Puzzle, RoomProp } from "../../types/api";

export interface MockSecret {
  hints: string[];
  check: (a: Answer) => boolean;
  /** una risposta giusta, per i test */
  solution: Answer;
}

export type CatalogProp = RoomProp & { slot?: boolean };

export interface CatalogRoom {
  id: string;
  level: number;
  title: string;
  layout: LayoutId;
  timeLimitSec: number;
  pick: number;
  skills: string[];
  props: CatalogProp[];
  pool: Puzzle[];
}

const norm = (s: string) => s.replace(/\s+/g, "").replace(/;$/, "").replace(/"/g, "'");
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
function scramble<T>(xs: T[]): T[] {
  const step = [3, 5, 7].find((k) => gcd(k, xs.length) === 1) ?? 1;
  return xs.map((_, i) => xs[(i * step) % xs.length]);
}

export const mockSecrets: Record<string, MockSecret> = {};

const base = { hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0 };
type Head = { id: string; level: number; skill: string; title: string; prompt: string; hints: [string, string] };
const head = (h: Head) => ({ id: h.id, level: h.level, skill: h.skill, title: h.title, prompt: h.prompt, ...base });

function choice(h: Head, options: string[], correct: number, code?: string[]): Puzzle {
  const ids = options.map((_, i) => String.fromCharCode(97 + i));
  mockSecrets[h.id] = {
    hints: h.hints,
    solution: { optionId: ids[correct] },
    check: (a) => "optionId" in a && a.optionId === ids[correct],
  };
  return { ...head(h), type: "choice", data: { code, options: options.map((text, i) => ({ id: ids[i], text })) } };
}

function codeFix(h: Head, code: string[], line: number, example: string, accept: (normText: string) => boolean): Puzzle {
  mockSecrets[h.id] = {
    hints: h.hints,
    solution: { line, text: example },
    check: (a) => "line" in a && a.line === line && accept(norm(a.text ?? "")),
  };
  return { ...head(h), type: "code-fix", data: { code, expects: "line+text" } };
}

function sequence(h: Head, steps: string[]): Puzzle {
  const items = steps.map((text, i) => ({ id: `s${i + 1}`, text }));
  const order = items.map((i) => i.id);
  mockSecrets[h.id] = { hints: h.hints, solution: { order }, check: (a) => "order" in a && a.order.join() === order.join() };
  return { ...head(h), type: "sequence", data: { items: scramble(items) } };
}

function numeric(h: Head, value: number, code?: string[], unit?: string): Puzzle {
  mockSecrets[h.id] = { hints: h.hints, solution: { value }, check: (a) => "value" in a && a.value === value };
  return { ...head(h), type: "numeric", data: { code, unit } };
}

function match(h: Head, pairs: [string, string][]): Puzzle {
  const left = pairs.map(([text], i) => ({ id: `l${i + 1}`, text }));
  const right = pairs.map(([, text], i) => ({ id: `r${i + 1}`, text }));
  const good = left.map((l, i) => [l.id, right[i].id] as [string, string]);
  mockSecrets[h.id] = {
    hints: h.hints,
    solution: { pairs: good },
    check: (a) => "pairs" in a && a.pairs.length === good.length && a.pairs.every(([l, r]) => good.some(([gl, gr]) => gl === l && gr === r)),
  };
  return { ...head(h), type: "match", data: { left, right: scramble(right) } };
}

const H = (id: string, level: number, skill: string, title: string, prompt: string, ...hints: [string, string]): Head => ({
  id, level, skill, title, prompt, hints,
});

// ---------------------------------------------------------------- Livello 1: Stagista
const stagista: Puzzle[] = [
  choice(H("st-01", 1, "lettura-codice", "Cosa stampa?", "Cosa stampa questo codice?", "Segui le righe una alla volta.", "b vale 7, poi si moltiplica per 2."),
    ["12", "14", "16"], 1, ["let a = 5", "let b = a + 2", "console.log(b * 2)"]),
  numeric(H("st-02", 1, "lettura-codice", "Operatori", "Quanto vale n alla fine? Scrivi il numero.", "Applica le righe in ordine.", "10 - 4 = 6, poi 6 * 3."),
    18, ["let n = 10", "n -= 4", "n *= 3", "console.log(n)"]),
  choice(H("st-03", 1, "logica", "Il controllo if", "Cosa stampa questo codice?", "17 è maggiore o uguale a 18?", "La condizione è falsa: si entra nell'else."),
    ["adulto", "minorenne", "niente"], 1,
    ["let eta = 17", "if (eta >= 18) {", "  console.log(\"adulto\")", "} else {", "  console.log(\"minorenne\")", "}"]),
  codeFix(H("st-04", 1, "debug", "Lo sconto sbagliato", "Il programma dovrebbe stampare il totale scontato (8) ma stampa 12. Clicca la riga sbagliata e scrivi come va corretta.",
      "Lo sconto va tolto, non sommato.", "Cambia l'operatore + della riga 3."),
    ["let totale = 10", "let sconto = 2", "console.log(totale + sconto)"], 3, "console.log(totale - sconto)",
    (t) => t === "console.log(totale-sconto)" || t === "totale-sconto"),
  match(H("st-05", 1, "lettura-codice", "Gli operatori", "Collega ogni operatore al suo significato.", "&& vuol dire \"e\".", "% non è una percentuale: è il resto."),
    [["===", "Uguaglianza stretta"], ["&&", "E logico"], ["%", "Resto della divisione"]]),
  sequence(H("st-06", 1, "logica", "Dal codice al risultato", "Metti in ordine i passi per provare un programma JavaScript.", "Prima si scrive, poi si lancia.", "L'output si legge per ultimo."),
    ["Scrivi il codice", "Salva il file", "Esegui il programma con node", "Leggi l'output"]),
];

// ---------------------------------------------------------------- Livello 2: Junior Developer
const junior: Puzzle[] = [
  numeric(H("jd-01", 2, "lettura-codice", "Somma con il ciclo", "Quanto vale somma alla fine?", "Il ciclo va da 1 a 5 compreso.", "1 + 2 + 3 + 4 + 5"),
    15, ["let somma = 0", "for (let i = 1; i <= 5; i++) {", "  somma += i", "}", "console.log(somma)"]),
  choice(H("jd-02", 2, "lettura-codice", "Indici dell'array", "Cosa stampa questo codice?", "Gli indici partono da 0.", "a[2] è 15, la lunghezza è 4."),
    ["19", "20", "12"], 0, ["const a = [4, 8, 15, 16]", "console.log(a[2] + a.length)"]),
  codeFix(H("jd-03", 2, "debug", "Un giro di troppo", "Il ciclo legge un elemento oltre la fine dell'array e la somma diventa NaN. Clicca la riga sbagliata e scrivi come va corretta.",
      "L'ultimo indice valido è lunghezza - 1.", "Guarda la condizione del for."),
    ["const nums = [1, 2, 3, 4]", "let somma = 0", "for (let i = 0; i <= nums.length; i++) {", "  somma += nums[i]", "}", "console.log(somma)"],
    3, "for (let i = 0; i < nums.length; i++) {", (t) => t.includes("i<nums.length;") || t.includes("i<=nums.length-1")),
  choice(H("jd-04", 2, "lettura-codice", "Le stringhe", "Cosa stampa questo codice?", "Prima tutto maiuscolo, poi si tagliano i primi caratteri.", "slice(0, 2) tiene i primi due caratteri."),
    ["CI", "ci", "Ci"], 0, ["const s = \"Ciao\"", "console.log(s.toUpperCase().slice(0, 2))"]),
  numeric(H("jd-05", 2, "lettura-codice", "Il ciclo while", "Quanto vale passi alla fine?", "Scrivi i valori di n a ogni giro: 100, 50, ...", "Si esce quando n non è più maggiore di 10 (dopo 6.25)."),
    4, ["let n = 100", "let passi = 0", "while (n > 10) {", "  n = n / 2", "  passi++", "}", "console.log(passi)"]),
  match(H("jd-06", 2, "lettura-codice", "Metodi degli array", "Collega ogni metodo di array a cosa fa.", "reduce produce un solo valore.", "filter scarta, map trasforma."),
    [["map", "Trasforma ogni elemento"], ["filter", "Tiene solo gli elementi che passano il test"], ["reduce", "Riduce l'array a un solo valore"], ["push", "Aggiunge un elemento in coda"]]),
];

// ---------------------------------------------------------------- Livello 3: Mid Developer
const mid: Puzzle[] = [
  choice(H("md-01", 3, "lettura-codice", "Parametri di default", "Cosa stampa questo codice?", "Se manca il secondo argomento vale 10.", "Prima chiamata: 5 + 10, seconda: 5 + 1."),
    ["15 6", "15 15", "NaN 6"], 0, ["function somma(a, b = 10) {", "  return a + b", "}", "console.log(somma(5), somma(5, 1))"]),
  choice(H("md-02", 3, "lettura-codice", "Destrutturazione", "Cosa stampa questo codice?", "Il + tra stringa e numero concatena.", "ruoli.length è 2."),
    ["Ada2", "Adaruoli", "undefined2"], 0, ["const u = { nome: \"Ada\", ruoli: [\"dev\", \"lead\"] }", "const { nome } = u", "console.log(nome + u.ruoli.length)"]),
  sequence(H("md-03", 3, "logica", "Ordinamento a bolle", "Metti in ordine i passi del bubble sort.", "Si confrontano coppie vicine.", "Si finisce quando un giro intero non scambia nulla."),
    ["Parti dall'inizio dell'array", "Confronta due elementi adiacenti", "Scambiali se sono nell'ordine sbagliato", "Arrivato in fondo, ripeti dall'inizio", "Fermati quando un giro non fa scambi"]),
  choice(H("md-04", 3, "complessita", "Quanto costa?", "Cerchi un valore in un array ORDINATO di 1 milione di elementi con la ricerca binaria. Qual è la complessità?", "Ad ogni passo si scarta metà dell'array.", "log2 di un milione è circa 20."),
    ["O(n)", "O(log n)", "O(n^2)"], 1),
  numeric(H("md-05", 3, "complessita", "Cicli annidati", "Quante volte viene eseguita la riga c++ ?", "Il ciclo interno gira i volte.", "0 + 1 + 2 + 3 + 4 + 5"),
    15, ["let c = 0", "for (let i = 0; i < 6; i++) {", "  for (let j = 0; j < i; j++) {", "    c++", "  }", "}"]),
  codeFix(H("md-06", 3, "debug", "L'ordine sbagliato", "Il programma deve stampare [1, 9, 10, 100] ma sort() senza argomenti ordina come testo. Clicca la riga sbagliata e scrivi come va corretta.",
      "Serve una funzione di confronto.", "a - b ordina i numeri in modo crescente."),
    ["const nums = [10, 9, 1, 100]", "nums.sort()", "console.log(nums)"], 2, "nums.sort((a, b) => a - b)",
    (t) => t.includes("sort((a,b)=>a-b)") || t.includes("sort(function(a,b){returna-b")),
  match(H("md-07", 3, "git", "I comandi git", "Collega ogni comando git a cosa fa.", "stash vuol dire \"mettere da parte\".", "merge unisce due rami."),
    [["git commit", "Salva le modifiche nella cronologia"], ["git branch", "Crea o elenca i rami"], ["git merge", "Unisce un ramo in un altro"], ["git stash", "Mette da parte le modifiche non salvate"]]),
  choice(H("md-08", 3, "lettura-codice", "Riferimenti", "Cosa stampa questo codice?", "c non è una copia di o.", "Gli oggetti si passano per riferimento."),
    ["1", "2", "undefined"], 1, ["const o = { a: 1 }", "const c = o", "c.a = 2", "console.log(o.a)"]),
];

// ---------------------------------------------------------------- Livello 4: Senior Developer
const senior: Puzzle[] = [
  choice(H("sd-01", 4, "asincrono", "L'ordine dei log", "In che ordine vengono stampate le lettere?", "Le promise (microtask) passano prima dei timer.", "Il codice sincrono viene sempre per primo."),
    ["A B C D", "A D C B", "A D B C"], 1,
    ["console.log(\"A\")", "setTimeout(() => console.log(\"B\"), 0)", "Promise.resolve().then(() => console.log(\"C\"))", "console.log(\"D\")"]),
  choice(H("sd-02", 4, "closure", "Closure nel ciclo", "Cosa stampa questo codice?", "var ha una sola variabile per tutto il ciclo.", "Quando i timer scattano, il ciclo è già finito."),
    ["0 1 2", "3 3 3", "2 2 2"], 1, ["for (var i = 0; i < 3; i++) {", "  setTimeout(() => console.log(i), 0)", "}"]),
  codeFix(H("sd-03", 4, "asincrono", "La promise dimenticata", "La funzione va in errore perché res è una Promise e non la risposta. Clicca la riga sbagliata e scrivi come va corretta.",
      "fetch restituisce una Promise.", "Manca una parola prima di fetch."),
    ["async function carica() {", "  const res = fetch('/api/utenti')", "  const dati = await res.json()", "  return dati", "}"],
    2, "const res = await fetch('/api/utenti')", (t) => t.includes("awaitfetch(")),
  numeric(H("sd-04", 4, "ricorsione", "Ricorsione", "Quanto vale f(6)?", "Calcola prima f(2), f(3), f(4)...", "Valori: 1, 1, 2, 3, 5, 8, 13."),
    13, ["function f(n) {", "  if (n <= 1) return 1", "  return f(n - 1) + f(n - 2)", "}", "console.log(f(6))"]),
  match(H("sd-05", 4, "http", "Codici HTTP", "Collega ogni codice di stato HTTP al suo significato.", "Il 4xx è un errore del client, il 5xx del server.", "401 e 403 non sono uguali: 401 = non sei autenticato."),
    [["201", "Risorsa creata"], ["401", "Non autenticato"], ["404", "Risorsa non trovata"], ["500", "Errore interno del server"]]),
  choice(H("sd-06", 4, "sql", "La query", "Cosa restituisce questa query?", "JOIN (senza LEFT) scarta i clienti senza ordini.", "GROUP BY raggruppa per nome, SUM somma i totali."),
    ["Il totale speso da ogni cliente che ha almeno un ordine", "Tutti i clienti, anche quelli senza ordini", "Il numero di ordini di ogni cliente"], 0,
    ["SELECT c.nome, SUM(o.totale)", "FROM clienti c", "JOIN ordini o ON o.cliente_id = c.id", "GROUP BY c.nome"]),
  codeFix(H("sd-07", 4, "debug", "La media vuota", "media([]) restituisce NaN, ma deve restituire 0. Clicca la riga sbagliata e scrivi come va corretta.",
      "0 diviso 0 dà NaN.", "Controlla la lunghezza prima di dividere."),
    ["function media(voti) {", "  let somma = 0", "  for (const v of voti) somma += v", "  return somma / voti.length", "}"],
    4, "return voti.length ? somma / voti.length : 0", (t) => t.includes("voti.length") && t.includes("0") && /\?|\|\|/.test(t)),
  sequence(H("sd-08", 4, "http", "Una richiesta web", "Metti in ordine cosa succede quando apri un indirizzo nel browser.", "Prima si trova il server, poi ci si collega.", "La pagina compare per ultima."),
    ["Il browser trova l'indirizzo del server con il DNS", "Apre la connessione TCP/TLS", "Invia la richiesta HTTP", "Il server elabora e risponde", "Il browser mostra la risposta"]),
];

// ---------------------------------------------------------------- Livello 5: Tech Lead
const lead: Puzzle[] = [
  choice(H("tl-01", 5, "sicurezza", "La query pericolosa", "Qual è il problema di questo codice e come lo risolvi?", "Cosa succede se nome contiene un apice e altro SQL?", "Si usano i parametri, mai la concatenazione."),
    ["SQL injection: usare query parametrizzate", "È lenta: aggiungere un indice", "Sintassi errata: usare le virgolette doppie"], 0,
    ["const q = \"SELECT * FROM utenti WHERE nome = '\" + nome + \"'\"", "db.query(q)"]),
  codeFix(H("tl-02", 5, "sicurezza", "Il commento pericoloso", "Il testo del commento arriva dagli utenti e può contenere <script>: è una falla XSS. Clicca la riga da correggere e scrivi come va corretta.",
      "innerHTML interpreta il testo come HTML.", "Esiste una proprietà che inserisce solo testo."),
    ["const commento = leggiCommento()", "const div = document.getElementById('commenti')", "div.innerHTML = commento"],
    3, "div.textContent = commento", (t) => t.includes("textContent")),
  choice(H("tl-03", 5, "concorrenza", "Il saldo negativo", "Due chiamate preleva(80) arrivano quasi insieme con saldo 100. Cosa può succedere e come lo eviti?", "Entrambe superano il controllo prima che una tocchi il saldo.", "Serve rendere controllo e scrittura un'operazione sola."),
    ["Race condition: il saldo va a -60; serve una transazione o un lock", "Nulla: JavaScript esegue sempre una chiamata alla volta", "Si risolve con un try/catch"], 0,
    ["let saldo = 100", "async function preleva(x) {", "  if (saldo >= x) {", "    await registraOperazione()", "    saldo -= x", "  }", "}"]),
  match(H("tl-04", 5, "incidenti", "Errori in produzione", "Collega ogni riga di log alla sua causa più probabile.", "exit 137 = processo ucciso per la memoria.", "Un certificato ha una data di scadenza."),
    [["OOMKilled: container terminated (exit 137)", "Memoria esaurita"], ["deadlock detected; transaction rolled back", "Due transazioni si bloccano a vicenda"],
      ["CERTIFICATE_VERIFY_FAILED: certificate has expired", "Certificato TLS scaduto"], ["429 Too Many Requests", "Superato il limite di richieste"]]),
  sequence(H("tl-05", 5, "incidenti", "Gestire un incidente", "Il sito è down. Metti in ordine i passi di gestione dell'incidente.", "Prima si ferma il danno, poi si cerca la causa.", "La post-mortem si scrive a cose finite."),
    ["Rileva l'allarme e dichiara l'incidente", "Limita il danno (rollback o funzione disattivata)", "Comunica lo stato a utenti e team", "Trova e correggi la causa", "Scrivi la post-mortem senza cercare colpevoli"]),
  choice(H("tl-06", 5, "architettura", "Servizi lenti", "Il servizio ordini chiama 3 servizi lenti uno dopo l'altro e a volte va in timeout. Cosa fai per prima cosa?", "Le chiamate indipendenti possono partire insieme.", "Un timeout enorme sposta solo il problema."),
    ["Chiami i servizi in parallelo, con timeout e retry con backoff", "Alzi il timeout a 10 minuti", "Riavvii il server ogni ora"], 0),
  numeric(H("tl-07", 5, "architettura", "Dimensionare", "Ogni istanza regge 250 richieste al secondo. Il picco è 900 al secondo e vuoi almeno il 20% di margine. Quante istanze servono?", "900 * 1,2 = 1080.", "1080 / 250 = 4,32: si arrotonda per eccesso."),
    5, undefined, "istanze"),
  choice(H("tl-08", 5, "incidenti", "Dopo il rilascio", "Leggi il log. Cosa fai per prima cosa?", "Il problema è comparso dopo il deploy.", "Prima si ripristina il servizio, poi si indaga."),
    ["Rollback alla v2.3, poi indaghi con calma", "Aggiungi server web", "Ignori: sono solo WARN"], 0,
    ["12:00:01 INFO  deploy v2.4 completato", "12:03:10 WARN  pool connessioni DB al 95%", "12:04:02 ERROR timeout DB su /checkout", "12:04:05 ERROR timeout DB su /checkout"]),
];

// ---------------------------------------------------------------- Stanze e prop
// Rotazione: 0 guarda verso +z (parete nord), PI/2 verso +x (parete ovest), -PI/2 verso -x (parete est), PI verso -z.
// Zona di partenza (z vicino a +depth/2, al centro) sempre libera.
const door = (depth: number): CatalogProp => ({ id: "porta", type: "door", position: [0, 0, -depth / 2 + 0.1], locked: true, label: "Porta" });
const slot = (p: CatalogProp): CatalogProp => ({ ...p, slot: true });

export const mockCatalog: CatalogRoom[] = [
  {
    id: "stagista", level: 1, title: "Stagista", layout: "reception", timeLimitSec: 360, pick: 3,
    skills: ["lettura-codice", "logica", "debug"], pool: stagista,
    props: [
      slot({ id: "pc-reception", type: "terminal", position: [-2.75, 0, -1], rotationY: Math.PI / 2, label: "Computer della reception" }),
      slot({ id: "lavagna", type: "whiteboard", position: [-3, 0, 2], rotationY: Math.PI / 2, label: "Lavagna del benvenuto" }),
      slot({ id: "schedario", type: "cabinet", position: [3, 0, -0.5], rotationY: -Math.PI / 2, label: "Schedario" }),
      { id: "banco", type: "desk", position: [2.5, 0, 1.75], rotationY: -Math.PI / 2, label: "Banco accoglienza" },
      { id: "pianta-1", type: "plant", position: [-4.25, 0, -1.5], rotationY: Math.PI / 2, label: "Pianta" },
      { id: "pianta-2", type: "plant", position: [4, 0, 2], rotationY: -Math.PI / 2, label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "junior-dev", level: 2, title: "Junior Developer", layout: "open-space", timeLimitSec: 480, pick: 3,
    skills: ["lettura-codice", "debug"], pool: junior,
    props: [
      slot({ id: "pc-anna", type: "terminal", position: [-3.25, 0, -1.5], rotationY: Math.PI / 2, label: "Postazione di Anna" }),
      slot({ id: "pc-luca", type: "terminal", position: [3.25, 0, -1.5], rotationY: -Math.PI / 2, label: "Postazione di Luca" }),
      slot({ id: "lavagna-kanban", type: "whiteboard", position: [-3.5, 0, 1.5], rotationY: Math.PI / 2, label: "Lavagna kanban" }),
      { id: "scrivania-1", type: "desk", position: [2.25, 0, 1.25], rotationY: -Math.PI / 2, label: "Scrivania" },
      { id: "pianta-1", type: "plant", position: [6.5, 0, -4.25], rotationY: -Math.PI / 2, label: "Pianta" },
      { id: "pianta-2", type: "plant", position: [-2.25, 0, 3.25], rotationY: Math.PI, label: "Pianta" },
      door(10),
    ],
  },
  {
    id: "mid-dev", level: 3, title: "Mid Developer", layout: "sala-riunioni", timeLimitSec: 600, pick: 4,
    skills: ["lettura-codice", "complessita", "git", "debug"], pool: mid,
    props: [
      slot({ id: "lavagna-piano", type: "whiteboard", position: [-4.25, 0, -1], rotationY: Math.PI / 2, label: "Lavagna del piano" }),
      slot({ id: "pc-sala-1", type: "terminal", position: [-4.25, 0, 2], rotationY: Math.PI / 2, label: "Terminale della sala" }),
      slot({ id: "pc-sala-2", type: "terminal", position: [4.5, 0, -1], rotationY: -Math.PI / 2, label: "Terminale demo" }),
      slot({ id: "armadio", type: "cabinet", position: [4.25, 0, 1.75], rotationY: -Math.PI / 2, label: "Armadio dei documenti" }),
      { id: "tavolo", type: "desk", position: [2.75, 0, -3], label: "Tavolo riunioni" },
      { id: "pianta-1", type: "plant", position: [-3, 0, -3], rotationY: Math.PI / 2, label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "senior-dev", level: 4, title: "Senior Developer", layout: "sala-server", timeLimitSec: 720, pick: 4,
    skills: ["asincrono", "sql", "http", "debug"], pool: senior,
    props: [
      slot({ id: "rack-a", type: "server-rack", position: [-3.5, 0, -1.5], rotationY: Math.PI / 2, label: "Rack A" }),
      slot({ id: "rack-b", type: "server-rack", position: [-5.25, 0, 2.75], rotationY: Math.PI / 2, label: "Rack B" }),
      slot({ id: "monitor-log", type: "log-monitor", position: [3, 0, -4], label: "Monitor dei log" }),
      slot({ id: "console", type: "terminal", position: [3.5, 0, 0], rotationY: -Math.PI / 2, label: "Console di servizio" }),
      { id: "rack-spento-1", type: "server-rack", position: [3.5, 0, -2.25], rotationY: -Math.PI / 2, label: "Rack spento" },
      { id: "rack-spento-2", type: "server-rack", position: [5.25, 0, 2.75], rotationY: -Math.PI / 2, label: "Rack spento" },
      { id: "armadio", type: "cabinet", position: [-3, 0, -4], label: "Armadio dei cavi" },
      { id: "scrivania", type: "desk", position: [-2.25, 0, 1], rotationY: Math.PI / 2, label: "Scrivania tecnica" },
      door(10),
    ],
  },
  {
    id: "tech-lead", level: 5, title: "Tech Lead", layout: "ufficio-direzione", timeLimitSec: 840, pick: 4,
    skills: ["sicurezza", "concorrenza", "architettura", "incidenti"], pool: lead,
    props: [
      slot({ id: "pc-direzione", type: "terminal", position: [-2.5, 0, -4], label: "Computer della direzione" }),
      slot({ id: "lavagna-architettura", type: "whiteboard", position: [-3.5, 0, -1], rotationY: Math.PI / 2, label: "Lavagna dell'architettura" }),
      slot({ id: "monitor-incidenti", type: "log-monitor", position: [4.25, 0, -1], rotationY: -Math.PI / 2, label: "Monitor degli incidenti" }),
      slot({ id: "cassaforte", type: "cabinet", position: [2, 0, 2], rotationY: -Math.PI / 2, label: "Archivio riservato" }),
      { id: "scrivania-dir", type: "desk", position: [2.25, 0, -1], rotationY: -Math.PI / 2, label: "Scrivania della direzione" },
      { id: "pianta-1", type: "plant", position: [-2.25, 0, -2.5], label: "Pianta" },
      { id: "pianta-2", type: "plant", position: [-3.5, 0, 3], rotationY: Math.PI / 2, label: "Pianta" },
      door(10),
    ],
  },
];
