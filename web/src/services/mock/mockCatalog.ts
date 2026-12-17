// Catalogo di PROVA per lo sviluppo senza server: 5 stanze, ognuna con un pool di enigmi.
// Gli enigmi con codice hanno una variante per ognuno dei 15 linguaggi (mockCode.ts).
// Testi e soluzioni definitivi stanno solo in server/. Caricato solo in sviluppo (vedi services/index.ts).
import type { Answer, LanguageId, LayoutId, Puzzle, RoomProp } from "../../types/api";
import {
  JD01, JD02, JD03, JD03_FIX, JD04, LANGUAGES, MD01, MD02, MD03, MD04, MD04_ACCEPT, MD04_FIX, SD01, SD02, SD03, SD03_ACCEPT,
  SD03_FIX, ST01, ST02, ST03, ST04, ST04_FIX, TL01, TL02, TL02_ACCEPT, TL02_FIX, build, type Snippets,
} from "./mockCode";
import { codeMatches } from "./mockCheck";

export { LANGUAGES };

export interface MockSecret {
  hints: string[];
  /** language serve solo agli enigmi con varianti */
  check: (a: Answer, language?: LanguageId) => boolean;
  /** una risposta giusta, per i test */
  solutionFor: (language?: LanguageId) => Answer;
}

export type CatalogProp = RoomProp & { slot?: boolean };

export interface Variant {
  data: Puzzle["data"];
  solution: Answer;
  /** solo code-fix a modifica libera: soluzioni accettate, la prima è la versione corretta */
  accepted?: string[][];
}

/** Enigma del catalogo: con `variants` (tutti i linguaggi) `data` è solo il valore di riserva. */
export type CatalogPuzzle = Puzzle & { variants?: Record<LanguageId, Variant> };

export interface CatalogRoom {
  id: string;
  level: number;
  title: string;
  layout: LayoutId;
  /** assente = sviluppatore */
  role?: string;
  timeLimitSec: number;
  pick: number;
  skills: string[];
  props: CatalogProp[];
  pool: CatalogPuzzle[];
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

const langs = LANGUAGES.map((l) => l.id);
function perLanguage<T>(f: (lang: LanguageId) => T): Record<LanguageId, T> {
  return Object.fromEntries(langs.map((l) => [l, f(l)])) as Record<LanguageId, T>;
}

function choice(h: Head, options: string[], correct: number, code?: string[]): CatalogPuzzle {
  const ids = options.map((_, i) => String.fromCharCode(97 + i));
  mockSecrets[h.id] = {
    hints: h.hints,
    solutionFor: () => ({ optionId: ids[correct] }),
    check: (a) => "optionId" in a && a.optionId === ids[correct],
  };
  return { ...head(h), type: "choice", data: { code, options: options.map((text, i) => ({ id: ids[i], text })) } };
}

/** choice con codice diverso per linguaggio; le opzioni e la risposta restano uguali */
function choiceV(h: Head, options: string[], correct: number, snippets: Snippets): CatalogPuzzle {
  const ids = options.map((_, i) => String.fromCharCode(97 + i));
  const opts = options.map((text, i) => ({ id: ids[i], text }));
  const variants = perLanguage<Variant>((language) => ({
    data: { code: build(language, snippets[language]), language, options: opts },
    solution: { optionId: ids[correct] },
  }));
  mockSecrets[h.id] = {
    hints: h.hints,
    solutionFor: () => ({ optionId: ids[correct] }),
    check: (a) => "optionId" in a && a.optionId === ids[correct],
  };
  return { ...head(h), type: "choice", data: variants.python.data as never, variants };
}

function numericV(h: Head, value: number, snippets: Snippets): CatalogPuzzle {
  const variants = perLanguage<Variant>((language) => ({
    data: { code: build(language, snippets[language]), language },
    solution: { value },
  }));
  mockSecrets[h.id] = { hints: h.hints, solutionFor: () => ({ value }), check: (a) => "value" in a && a.value === value };
  return { ...head(h), type: "numeric", data: variants.python.data as never, variants };
}

/**
 * code-fix a modifica libera: il candidato riscrive tutto il codice. La riga sbagliata si trova per testo;
 * `alts` dà righe corrette equivalenti. Il vecchio formato { line, text } resta accettato.
 */
function codeFixV(
  h: Head,
  snippets: Snippets,
  fixOf: (lang: LanguageId) => { wrong: string; example: string; accept: RegExp; alts?: string[] },
): CatalogPuzzle {
  const checks = {} as Record<LanguageId, (a: Answer) => boolean>;
  const variants = perLanguage<Variant>((language) => {
    const code = build(language, snippets[language]);
    const { wrong, example, accept, alts = [] } = fixOf(language);
    const idx = code.findIndex((l) => l.trim() === wrong);
    if (idx < 0) throw new Error(`${h.id}/${language}: riga da correggere non trovata`);
    const line = idx + 1;
    const accepted = [example, ...alts.filter((x) => x !== example)].map((fixed) => code.map((l, i) => (i === idx ? l.replace(l.trim(), () => fixed) : l)));
    checks[language] = (a) =>
      "code" in a ? codeMatches(a.code, accepted) : "line" in a && a.line === line && accept.test(norm(a.text ?? ""));
    return { data: { code, language, expects: "code" }, solution: { code: accepted[0] }, accepted };
  });
  mockSecrets[h.id] = {
    hints: h.hints,
    solutionFor: (l = "python") => variants[l].solution,
    check: (a, l = "python") => checks[l](a),
  };
  return { ...head(h), type: "code-fix", data: variants.python.data as never, variants };
}

function sequence(h: Head, steps: string[]): CatalogPuzzle {
  const items = steps.map((text, i) => ({ id: `s${i + 1}`, text }));
  const order = items.map((i) => i.id);
  mockSecrets[h.id] = { hints: h.hints, solutionFor: () => ({ order }), check: (a) => "order" in a && a.order.join() === order.join() };
  return { ...head(h), type: "sequence", data: { items: scramble(items) } };
}

function numeric(h: Head, value: number, code?: string[], unit?: string): CatalogPuzzle {
  mockSecrets[h.id] = { hints: h.hints, solutionFor: () => ({ value }), check: (a) => "value" in a && a.value === value };
  return { ...head(h), type: "numeric", data: { code, unit } };
}

function match(h: Head, pairs: [string, string][]): CatalogPuzzle {
  const left = pairs.map(([text], i) => ({ id: `l${i + 1}`, text }));
  const right = pairs.map(([, text], i) => ({ id: `r${i + 1}`, text }));
  const good = left.map((l, i) => [l.id, right[i].id] as [string, string]);
  mockSecrets[h.id] = {
    hints: h.hints,
    solutionFor: () => ({ pairs: good }),
    check: (a) => "pairs" in a && a.pairs.length === good.length && a.pairs.every(([l, r]) => good.some(([gl, gr]) => gl === l && gr === r)),
  };
  return { ...head(h), type: "match", data: { left, right: scramble(right) } };
}

/** jd-03: forme equivalenti della riga corretta (`i < n` o `i <= n - 1`, `i++` o `i += 1` o `i = i + 1`) */
function jd03Alts(lang: LanguageId, fixed: string): string[] {
  const bases = [fixed];
  if (/ < [^;]+;/.test(fixed)) bases.push(fixed.replace(/ < ([^;]+);/, " <= $1 - 1;"));
  if (lang === "python") bases.push(fixed.replace("range(len(nums))", "range(0, len(nums))"));
  const out = new Set<string>(bases);
  for (const b of bases) {
    if (!/\+\+/.test(b)) continue;
    out.add(b.replace(/(\$?i)\+\+/, "$1 += 1"));
    out.add(b.replace(/(\$?i)\+\+/, "$1 = $1 + 1"));
  }
  out.delete(fixed);
  return [...out];
}

const H = (id: string, level: number, skill: string, title: string, prompt: string, ...hints: [string, string]): Head => ({
  id, level, skill, title, prompt, hints,
});

// ---------------------------------------------------------------- Livello 1: Stagista
const stagista: CatalogPuzzle[] = [
  choiceV(H("st-01", 1, "lettura-codice", "Cosa stampa?", "Cosa stampa questo codice?", "Segui le righe una alla volta.", "b vale 7, poi si moltiplica per 2."),
    ["12", "14", "16"], 1, ST01),
  numericV(H("st-02", 1, "lettura-codice", "Operatori", "Quanto vale n alla fine? Scrivi il numero.", "Applica le righe in ordine.", "10 - 4 = 6, poi 6 * 3."),
    18, ST02),
  choiceV(H("st-03", 1, "logica", "Il controllo if", "Cosa stampa questo codice?", "17 è maggiore o uguale a 18?", "La condizione è falsa: si entra nell'else."),
    ["adulto", "minorenne", "niente"], 1, ST03),
  codeFixV(H("st-04", 1, "debug", "Lo sconto sbagliato", "Il programma dovrebbe stampare il totale scontato (8) ma stampa 12. Clicca la riga sbagliata e scrivi come va corretta.",
      "Lo sconto va tolto, non sommato.", "Cambia l'operatore + nella riga che stampa."),
    ST04, (l) => ({ wrong: ST04_FIX[l][0], example: ST04_FIX[l][1], accept: /totale-\$?sconto/ })),
  match(H("st-05", 1, "lettura-codice", "Gli operatori", "Collega ogni operatore al suo significato.", "<= confronta due numeri.", "% non è una percentuale: è il resto."),
    [["!=", "Diverso da"], ["<=", "Minore o uguale a"], ["%", "Resto della divisione"]]),
  sequence(H("st-06", 1, "logica", "Dal codice al risultato", "Metti in ordine i passi per provare un programma.", "Prima si scrive, poi si lancia.", "L'output si legge per ultimo."),
    ["Scrivi il codice", "Salva il file", "Compila o avvia il programma", "Leggi l'output"]),
  // Logica (senza codice, valida per tutti i linguaggi)
  // lg-1-1: la differenza è sempre 3, quindi 10 + 3 = 13.
  numeric(H("lg-1-1", 1, "logica", "La successione", "Nella successione 1, 4, 7, 10, ... ogni numero si ottiene dal precedente aggiungendo sempre lo stesso valore. Qual è il numero che viene dopo il 10?", "Quanto aggiungi per passare da 1 a 4?", "Si aggiunge sempre 3."),
    13),
  choice(H("lg-1-2", 1, "logica", "Il portatile", "Tutti i programmatori della squadra usano un portatile. Marco è un programmatore della squadra. Cosa si può dire con certezza?", "Marco rientra nel gruppo dei programmatori della squadra.", "Quello che vale per tutto il gruppo vale per Marco."),
    ["Marco usa un portatile", "Marco non usa un portatile", "Chiunque usi un portatile è un programmatore della squadra"], 0),
  // lg-1-3: Anna > Bruno > Carla > Dario (Carla > Dario, Bruno > Carla, Anna > Bruno).
  sequence(H("lg-1-3", 1, "logica", "In fila per altezza", "Carla è più alta di Dario. Bruno è più alto di Carla. Anna è più alta di Bruno. Metti in fila i quattro colleghi dal più alto al più basso.", "Chi è più alto di tutti? Chi non ha nessuno sotto di sé?", "L'ordine è una catena: ogni persona è più alta della successiva."),
    ["Anna", "Bruno", "Carla", "Dario"]),
];

// ---------------------------------------------------------------- Livello 2: Junior Developer
const junior: CatalogPuzzle[] = [
  numericV(H("jd-01", 2, "lettura-codice", "Somma con il ciclo", "Quanto vale somma alla fine?", "Il ciclo va da 1 a 5 compreso.", "1 + 2 + 3 + 4 + 5"),
    15, JD01),
  choiceV(H("jd-02", 2, "lettura-codice", "Indici dell'array", "Cosa stampa questo codice?", "Gli indici partono da 0.", "a[2] è il terzo elemento (15), la lunghezza è 4."),
    ["19", "20", "12"], 0, JD02),
  codeFixV(H("jd-03", 2, "debug", "Un giro di troppo", "Il ciclo legge un elemento oltre la fine dell'array e il programma va in errore o dà un risultato sbagliato. Clicca la riga sbagliata e scrivi come va corretta.",
      "L'ultimo indice valido è lunghezza - 1.", "Guarda la condizione o l'intervallo del ciclo."),
    JD03, (l) => ({ wrong: JD03_FIX[l][0], example: JD03_FIX[l][1], accept: JD03_FIX[l][2], alts: jd03Alts(l, JD03_FIX[l][1]) })),
  numericV(H("jd-04", 2, "lettura-codice", "Il ciclo while", "Il ciclo while ripete il blocco finché la condizione è vera. Quanto vale passi alla fine? (Con i decimali o senza, il risultato non cambia.)",
      "Scrivi i valori di n a ogni giro: 100, 50, 25, ...", "Si esce quando n non è più maggiore di 10."),
    4, JD04),
  match(H("jd-05", 2, "lettura-codice", "Concetti base", "Collega ogni concetto alla sua definizione.", "Un array contiene tanti valori.", "Una funzione si scrive una volta e si chiama quando serve."),
    [["Variabile", "Nome che contiene un valore"], ["Array", "Elenco di elementi raggiungibili per posizione"], ["Ciclo for", "Ripete un blocco di codice più volte"], ["Funzione", "Blocco di codice riutilizzabile con un nome"]]),
  sequence(H("jd-06", 2, "debug", "Come si corregge un bug", "Metti in ordine i passi per correggere un bug.", "Prima serve vedere l'errore.", "Dopo la correzione si prova di nuovo."),
    ["Riproduci l'errore", "Individua la riga che lo causa", "Correggi il codice", "Riprova per verificare"]),
  // Logica (senza codice)
  // lg-2-1: con A vero e B falso: A AND NOT B = vero AND vero = vero; A AND B = falso; (NOT A) OR B = falso OR falso = falso.
  choice(H("lg-2-1", 2, "logica", "Vero o falso", "A è vero e B è falso. Quale di queste espressioni è vera?", "Calcola prima NOT B.", "Una AND è vera solo se tutte e due le parti sono vere."),
    ["A AND B", "(NOT A) OR B", "A AND (NOT B)"], 2),
  // lg-2-2: combinazioni (A,B): VV -> V; VF -> V; FV -> F OR F = F; FF -> F OR V = V. Tre vere.
  numeric(H("lg-2-2", 2, "logica", "Tabella di verità", "Considera l'espressione A OR (NOT B). Delle 4 combinazioni possibili di A e B (vero/falso), in quante l'espressione è vera?", "Scrivi tutte e 4 le combinazioni e calcola ognuna.", "L'unico caso falso è A falso e B vero."),
    3),
  // lg-2-3: Sara è prima, Teo subito dopo; restano i posti 3 e 4: Vera dopo Luca, quindi Luca 3 e Vera 4.
  sequence(H("lg-2-3", 2, "logica", "La coda del caffè", "Quattro colleghi sono in coda alla macchinetta: Luca, Sara, Teo e Vera. Sara è la prima. Teo è subito dopo Sara. Vera viene dopo Luca. Metti i colleghi nell'ordine della coda, dal primo all'ultimo.", "Parti da chi è per certo al primo posto.", "Restano due posti per Luca e Vera: chi sta prima?"),
    ["Sara", "Teo", "Luca", "Vera"]),
];

// ---------------------------------------------------------------- Livello 3: Mid Developer
const mid: CatalogPuzzle[] = [
  choiceV(H("md-01", 3, "lettura-codice", "Il valore restituito", "Cosa stampa questo codice?", "inc(n) restituisce un nuovo valore: n cambia?", "La funzione lavora su una copia di n."),
    ["6 5", "6 6", "5 5"], 0, MD01),
  choiceV(H("md-02", 3, "lettura-codice", "Il cortocircuito", "Cosa stampa questo codice?", "Con x uguale a 0 la prima condizione è falsa.", "Se la prima parte di && è falsa, la seconda non viene calcolata."),
    ["si", "no", "Errore: divisione per zero"], 1, MD02),
  numericV(H("md-03", 3, "complessita", "Cicli annidati", "Quante volte viene eseguito l'incremento di c? Scrivi il numero.", "Il ciclo interno gira i volte.", "0 + 1 + 2 + 3 + 4 + 5"),
    15, MD03),
  codeFixV(H("md-04", 3, "debug", "Il fattoriale a zero", "Il programma deve stampare 120 (il fattoriale di 5) ma stampa 0. Clicca la riga sbagliata e scrivi come va corretta.",
      "Qualsiasi numero moltiplicato per 0 fa 0.", "Il valore di partenza di un prodotto deve essere neutro."),
    MD04, (l) => ({ wrong: MD04_FIX[l][0], example: MD04_FIX[l][1], accept: MD04_ACCEPT })),
  choice(H("md-05", 3, "complessita", "Quanto costa?", "Cerchi un valore in un array ORDINATO di 1 milione di elementi con la ricerca binaria. Qual è la complessità?", "Ad ogni passo si scarta metà dell'array.", "log2 di un milione è circa 20."),
    ["O(n)", "O(log n)", "O(n^2)"], 1),
  sequence(H("md-06", 3, "logica", "Ordinamento a bolle", "Metti in ordine i passi del bubble sort.", "Si confrontano coppie vicine.", "Si finisce quando un giro intero non scambia nulla."),
    ["Parti dall'inizio dell'array", "Confronta due elementi adiacenti", "Scambiali se sono nell'ordine sbagliato", "Arrivato in fondo, ripeti dall'inizio", "Fermati quando un giro non fa scambi"]),
  match(H("md-07", 3, "git", "I comandi git", "Collega ogni comando git a cosa fa.", "stash vuol dire \"mettere da parte\".", "merge unisce due rami."),
    [["git commit", "Salva le modifiche nella cronologia"], ["git branch", "Crea o elenca i rami"], ["git merge", "Unisce un ramo in un altro"], ["git stash", "Mette da parte le modifiche non salvate"]]),
  choice(H("md-08", 3, "strutture-dati", "Annulla l'ultima azione", "Quale struttura dati serve per implementare il tasto \"annulla\" (si torna sempre all'ultima azione fatta)?", "L'ultima azione inserita è la prima a uscire.", "Si chiama LIFO."),
    ["Una pila (stack)", "Una coda (queue)", "Un albero"], 0),
  // Logica (senza codice)
  // lg-3-1: Anna non usa Java né Go quindi Python; Carla non usa Java quindi Go; resta Java a Bruno.
  match(H("lg-3-1", 3, "logica", "Tre colleghi, tre linguaggi", "Anna, Bruno e Carla usano ognuno un linguaggio diverso tra Python, Java e Go. Anna non usa né Java né Go. Carla non usa Java. Collega ogni persona al suo linguaggio.", "Parti da Anna: le rimane un solo linguaggio.", "Dopo Anna, a Carla restano Java e Go, ma Java è escluso."),
    [["Anna", "Python"], ["Bruno", "Java"], ["Carla", "Go"]]),
  // lg-3-2: si alternano +1 e x2: 2, 3, 6, 7, 14, 15, poi x2 = 30.
  numeric(H("lg-3-2", 3, "logica", "Due regole alternate", "Nella successione 2, 3, 6, 7, 14, 15, ... si alternano sempre due operazioni semplici, nello stesso ordine. Qual è il numero che viene dopo il 15?", "Da 2 a 3 e da 3 a 6 si usano due operazioni diverse.", "Si alterna +1 e per 2: dopo un +1 tocca al per 2."),
    30),
  choice(H("lg-3-3", 3, "logica", "Se il test fallisce", "Regola della squadra: se un test fallisce, il rilascio viene bloccato. Oggi il rilascio NON è stato bloccato. Cosa si può concludere con certezza?", "Se il test fosse fallito, cosa sarebbe successo al rilascio?", "Se la conseguenza non c'è, non c'è nemmeno la causa."),
    ["Nessun test è fallito", "Un test è fallito", "Non si può concludere nulla"], 0),
];

// ---------------------------------------------------------------- Livello 4: Senior Developer
const senior: CatalogPuzzle[] = [
  numericV(H("sd-01", 4, "ricorsione", "Ricorsione", "Quanto vale f(6)?", "Calcola prima f(2), f(3), f(4)...", "Valori: 1, 1, 2, 3, 5, 8, 13."),
    13, SD01),
  choiceV(H("sd-02", 4, "algoritmi", "L'algoritmo di Euclide", "Cosa stampa questo codice?", "Segui a e b a ogni giro: (48, 18), (18, 12), ...", "Si esce quando b vale 0: il risultato è a."),
    ["6", "12", "3"], 0, SD02),
  codeFixV(H("sd-03", 4, "debug", "Il massimo sbagliato", "Con i numeri -5, -2, -9 la funzione deve restituire -2, ma restituisce 0. Clicca la riga sbagliata e scrivi come va corretta.",
      "Nessun numero della lista è maggiore di 0.", "Il massimo deve partire da un elemento della lista."),
    SD03, (l) => ({ wrong: SD03_FIX[l][0], example: SD03_FIX[l][1], accept: SD03_ACCEPT })),
  choice(H("sd-04", 4, "sql", "La query", "Cosa restituisce questa query?", "JOIN (senza LEFT) scarta i clienti senza ordini.", "GROUP BY raggruppa per nome, SUM somma i totali."),
    ["Il totale speso da ogni cliente che ha almeno un ordine", "Tutti i clienti, anche quelli senza ordini", "Il numero di ordini di ogni cliente"], 0,
    ["SELECT c.nome, SUM(o.totale)", "FROM clienti c", "JOIN ordini o ON o.cliente_id = c.id", "GROUP BY c.nome"]),
  match(H("sd-05", 4, "http", "Codici HTTP", "Collega ogni codice di stato HTTP al suo significato.", "Il 4xx è un errore del client, il 5xx del server.", "401 e 403 non sono uguali: 401 = non sei autenticato."),
    [["201", "Risorsa creata"], ["401", "Non autenticato"], ["404", "Risorsa non trovata"], ["500", "Errore interno del server"]]),
  sequence(H("sd-06", 4, "http", "Una richiesta web", "Metti in ordine cosa succede quando apri un indirizzo nel browser.", "Prima si trova il server, poi ci si collega.", "La pagina compare per ultima."),
    ["Il browser trova l'indirizzo del server con il DNS", "Apre la connessione TCP/TLS", "Invia la richiesta HTTP", "Il server elabora e risponde", "Il browser mostra la risposta"]),
  choice(H("sd-07", 4, "sql", "Query lenta", "Una query che filtra su una colonna è lentissima su una tabella con 50 milioni di righe. Cosa fai per prima cosa?", "Il database sta leggendo tutte le righe.", "Un indice permette di trovare le righe senza leggerle tutte."),
    ["Crei un indice sulla colonna filtrata", "Aggiungi altre colonne alla tabella", "Elimini la tabella e la ricrei"], 0),
  choice(H("sd-08", 4, "ricorsione", "Senza caso base", "Una funzione ricorsiva non ha il caso base e si richiama sempre. Cosa succede?", "Ogni chiamata occupa spazio nello stack.", "Lo stack ha una dimensione limitata."),
    ["Stack overflow (pila esaurita)", "Il disco si riempie", "Il programma si ferma in silenzio ma senza errori"], 0),
  // Logica (senza codice)
  // lg-4-1: se A fosse cavaliere, "siamo entrambi furfanti" sarebbe vero e un cavaliere non lo direbbe: A è furfante.
  // La frase di A è quindi falsa: non sono entrambi furfanti, dunque B è cavaliere.
  choice(H("lg-4-1", 4, "logica", "Cavalieri e furfanti", "Su un'isola i cavalieri dicono sempre la verità e i furfanti mentono sempre. Incontri A e B. A dice: \"Siamo entrambi furfanti\". Cosa sono A e B?", "Può un cavaliere dire di essere un furfante?", "Se A è furfante, la sua frase è falsa: cosa dice questo su B?"),
    ["A è cavaliere e B è furfante", "A è furfante e B è cavaliere", "Sono entrambi furfanti", "Sono entrambi cavalieri"], 1),
  // lg-4-2: 8 monete: 3 contro 3. Se un piatto scende, la pesante è tra 3 e una seconda pesata (1 contro 1) la trova; se c'è equilibrio, restano 2 e basta 1 contro 1. Con 1 pesata sola (3 esiti) non si distinguono 8 monete: minimo 2.
  numeric(H("lg-4-2", 4, "logica", "Le monete", "Hai 8 monete identiche, ma una è più pesante delle altre. Hai una bilancia a due piatti (nessun peso). Qual è il numero minimo di pesate che ti garantisce di trovare sempre la moneta pesante?", "Ogni pesata ha 3 esiti possibili: sinistra, destra, equilibrio.", "Dividi le monete in tre gruppi, non in due."),
    2, undefined, "pesate"),
  // lg-4-3: Bea = Frontend; Dino non è DevOps né QA né Frontend, quindi Backend; Ada non è Frontend né QA e Backend è preso: DevOps; resta QA a Ciro.
  match(H("lg-4-3", 4, "logica", "Il team a quattro", "Ada, Bea, Ciro e Dino hanno quattro ruoli diversi: Frontend, Backend, DevOps, QA. Bea fa il Frontend. Dino non fa né il DevOps né il QA. Ada non fa né il Frontend né il QA. Collega ogni persona al suo ruolo.", "Bea è già sistemata: togli il Frontend dagli altri.", "A Dino resta un solo ruolo."),
    [["Ada", "DevOps"], ["Bea", "Frontend"], ["Ciro", "QA"], ["Dino", "Backend"]]),
];

// ---------------------------------------------------------------- Livello 5: Tech Lead
const lead: CatalogPuzzle[] = [
  choiceV(H("tl-01", 5, "sicurezza", "La query pericolosa", "Qual è il problema di questo codice e come lo risolvi?", "Cosa succede se nome contiene un apice e altro SQL?", "Si usano i parametri, mai la concatenazione."),
    ["SQL injection: usare query parametrizzate", "È lenta: aggiungere un indice", "Sintassi errata: usare le virgolette doppie"], 0, TL01),
  codeFixV(H("tl-02", 5, "sicurezza", "La password nei log", "Questo codice scrive nei log anche la password dell'utente: è una falla di sicurezza. Clicca la riga da correggere e scrivi come va corretta.",
      "Chi può leggere i file di log?", "Le password non si scrivono mai nei log: togli quella parte."),
    TL02, (l) => ({ wrong: TL02_FIX[l][0], example: TL02_FIX[l][1], accept: TL02_ACCEPT })),
  choice(H("tl-03", 5, "concorrenza", "Il saldo negativo", "Due richieste di prelievo di 80 euro arrivano quasi insieme su un conto con saldo 100: ognuna legge il saldo, controlla che basti e poi lo scrive. Cosa può succedere e come lo eviti?", "Entrambe superano il controllo prima che una tocchi il saldo.", "Serve rendere controllo e scrittura un'operazione sola."),
    ["Race condition: il saldo va a -60; serve una transazione o un lock", "Nulla: il database esegue sempre una richiesta alla volta", "Si risolve con un try/catch"], 0),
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
  // Logica (senza codice)
  // lg-5-1: catena di dipendenze: pull request -> review -> build -> test -> deploy.
  sequence(H("lg-5-1", 5, "logica", "Il piano di rilascio", "Ogni attività ha una sola dipendenza. Il deploy richiede che i test siano passati. I test richiedono che la build sia completata. La build richiede che la code review sia finita. La code review richiede che la pull request sia aperta. Metti le attività nell'ordine in cui vanno fatte.", "Chi non dipende da nulla va per primo.", "Il deploy è l'ultimo: dipende da tutto il resto."),
    ["Apri la pull request", "Fai la code review", "Completa la build", "Esegui i test", "Fai il deploy"]),
  // lg-5-2: totale 4+3+3+2+2 = 14 ore su 2 server: almeno 7 ore. Server 1: 4+3 = 7, server 2: 3+2+2 = 7. Quindi 7.
  numeric(H("lg-5-2", 5, "logica", "Due server, cinque job", "Hai 2 server e 5 job che durano 4, 3, 3, 2 e 2 ore. Ogni job occupa un server per tutta la sua durata, senza interruzioni, e i due server lavorano insieme. Qual è il tempo minimo per finirli tutti?", "Somma le ore e dividi per i server: è un limite minimo.", "Cerca due gruppi di job che sommino lo stesso numero di ore."),
    7, undefined, "ore"),
  // lg-5-3: Monty Hall: la scelta iniziale vince 1/3; il resto (2/3) passa alla porta rimasta perché il conduttore sa e apre una porta sbagliata.
  choice(H("lg-5-3", 5, "logica", "Le tre porte", "Dietro una di tre porte c'è un server funzionante, dietro le altre due uno guasto. Scegli la porta 1. Chi conduce il gioco sa dov'è il server funzionante, apre una porta guasta tra le due non scelte (la 3) e ti chiede se vuoi cambiare. Cosa conviene?", "Quanta probabilità aveva la tua porta all'inizio?", "Il conduttore non apre una porta a caso: la sua scelta ti dà un'informazione."),
    ["Cambiare: si vince con probabilità 2/3", "È indifferente: 1/2 e 1/2", "Restare: si vince con probabilità 2/3"], 0),
  // lg-5-4: B dice di aver ricevuto e risposto, A dice di non aver ricevuto risposta: la richiesta è arrivata, si è perso (o è tardato) il ritorno.
  choice(H("lg-5-4", 5, "logica", "Chi ha perso il messaggio?", "Nel log del nodo A: \"richiesta inviata a B, nessuna risposta dopo 5 secondi\". Nel log del nodo B: \"richiesta ricevuta da A, risposta inviata ad A\". Quale spiegazione è coerente con entrambi i log?", "B ha ricevuto la richiesta: quindi B è acceso e raggiungibile.", "A non riceve la risposta che B dice di aver mandato."),
    ["La risposta di B si è persa o è arrivata dopo il timeout", "Il nodo B è spento", "Il nodo A non ha mai inviato la richiesta"], 0),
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
    skills: ["lettura-codice", "debug", "logica"], pool: junior,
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
    skills: ["lettura-codice", "complessita", "git", "debug", "logica"], pool: mid,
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
    skills: ["asincrono", "sql", "http", "debug", "logica"], pool: senior,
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
    skills: ["sicurezza", "concorrenza", "architettura", "incidenti", "logica"], pool: lead,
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
