// Che cosa si scrive al modello: regole, ambienti e la richiesta dell'azienda. Mai stanze esistenti, enigmi del catalogo o dati di candidati.
// Pensato per un modello piccolo: regole corte e numerate, un esempio per ogni forma. Punto e arredo li sceglie il codice (parse.ts).
import type { ChatMessage } from "../../agentic/types";
import { SKILL_LABEL } from "../format";
import { KINDS, MAX_HINTS, METER_UNITS, TEXT, toKind } from "../room-editor/draft";
import type { Activity, ActivityKind, RoomEnvironment } from "../room-editor/types";
import { envKinds } from "./schema";

export const LEVELS = {
  principiante: { label: "Principiante", levels: [1, 2], middle: 1 },
  intermedio: { label: "Intermedio", levels: [2, 3], middle: 3 },
  esperto: { label: "Esperto", levels: [4, 5], middle: 4 },
};
export type AiLevel = keyof typeof LEVELS;
export interface AiRequest { role: string; skills: string; level: AiLevel; minutes: number; count: number }

/** Limiti dichiarati un po' più stretti di quelli veri: i modelli contano male i caratteri. */
const tight = (n: number) => Math.floor(n * 0.85);

const rows = (kind: ActivityKind, name: string) => `da ${KINDS[kind].min} a ${KINDS[kind].max} ${name}, ognuno al massimo ${tight(KINDS[kind].chars)} caratteri`;
const SHAPES: Partial<Record<ActivityKind, string>> = {
  ledger: `il candidato abbina ogni voce alla sua registrazione. "pairs": ${rows("ledger", "abbinamenti giusti")} per lato.`,
  wiring: `il candidato collega ogni filo al suo morsetto. "pairs": ${rows("wiring", "abbinamenti giusti")} per lato. "left" è il filo, con il colore; "right" il morsetto.`,
  panel: `il candidato sceglie un interruttore del quadro elettrico. "options": ${rows("panel", "interruttori")}.`,
  documents: `il candidato confronta dei fogli e sceglie quello giusto. "options": ${rows("documents", "fogli")}.`,
  choice: `domanda a scelta. "options": ${rows("choice", "testi")}.`,
  calculator: `il candidato fa un conto. "unit": al massimo ${TEXT.unit[1]} caratteri, anche vuota.`,
  multimeter: `il candidato scrive che cosa deve segnare lo strumento. "unit": ${METER_UNITS.join(", ")}.`,
  procedure: `il candidato mette in ordine i passaggi. "steps": ${rows("procedure", "passaggi")}, nell'ordine giusto.`,
};

/** Un esempio per ogni forma di risposta: i test controllano che siano validi. */
export const EXAMPLES = [
  { kind: "ledger", title: "Dove va la merce", prompt: "È arrivata una consegna. Abbina ogni prodotto al reparto in cui va messo.", skill: "logica", level: 1, check: "Il latte va al freddo, i piselli surgelati nel congelatore, la pasta sullo scaffale asciutto.", pairs: [{ left: "Latte fresco", right: "Banco frigo" }, { left: "Piselli surgelati", right: "Congelatore" }, { left: "Pasta", right: "Scaffale asciutto" }], hints: ["Pensa alla temperatura di ogni prodotto."] },
  { kind: "choice", title: "La fattura da pagare", prompt: "Oggi è il 10 marzo e puoi pagare una sola fattura. La A scade il 12 marzo, la B il 30 marzo, la C il 15 aprile. Quale paghi?", skill: "priorita", level: 1, options: ["La fattura B", "La fattura A", "La fattura C"], check: "La A scade tra 2 giorni, le altre più tardi.", correct: "La fattura A", hints: ["Confronta le date di scadenza."] },
  { kind: "calculator", title: "Il preventivo", prompt: "Un lavoro richiede 3 ore a 25 euro l'ora e 40 euro di materiale. Quanto costa in tutto, in euro?", skill: "calcolo", level: 2, check: "3 × 25 + 40 = 115", value: 115, tolerance: 0, unit: "€", hints: ["Calcola prima il costo delle ore."] },
  { kind: "procedure", title: "Cambio della cartuccia", prompt: "La stampante segnala che la cartuccia è vuota. Metti in ordine i passaggi per cambiarla.", skill: "logica", level: 1, check: "Il coperchio va aperto prima di togliere la cartuccia, e la nuova entra solo se la vecchia è fuori.", steps: ["Apri il coperchio", "Togli la cartuccia vuota", "Inserisci quella nuova", "Chiudi il coperchio"], hints: ["Che cosa ti serve fare per arrivare alla cartuccia?"] },
];
const form = (kind: ActivityKind) => Object.keys(toKind(kind)).sort().join();

const RULES = `Regole:
1. Italiano semplice, frasi brevi. Solo testo: niente HTML, Markdown o simboli di minore e maggiore.
2. Solo il lavoro del ruolo. Mai dati personali, salute, famiglia, età, origine, religione, politica o sindacato.
3. "prompt" è il testo per il candidato e contiene tutti i dati che servono. Non citare immagini, allegati o regole interne dell'azienda.
4. Una sola risposta giusta. Quelle sbagliate sono credibili ma sicuramente sbagliate, e tutte diverse. Mai "tutte le precedenti".
5. "check" spiega in una frase perché la risposta è giusta. In un calcolo è il conto intero, che finisce con "= risultato".
6. "correct" è copiato identico da "options". "value" è il risultato scritto in "check". "tolerance" è 0 se vale solo il risultato esatto.
7. Nelle procedure esiste un solo ordine possibile.
8. "title", "prompt" e "hints" non dicono la risposta.
9. Lunghezze massime: "title" ${tight(TEXT.title[1])} caratteri, "prompt" ${tight(TEXT.prompt[1])}, ogni aiuto ${tight(TEXT.hint[1])}. Gli aiuti sono 1 o ${MAX_HINTS}.
10. "skill" è una tra: ${Object.keys(SKILL_LABEL).join(", ")}. "level" va da 1 (facile) a 5 (difficile).`;

const shapes = (kinds: ActivityKind[]) => `Tipi di attività ("kind"):\n${kinds.map((k) => `- ${k}: ${SHAPES[k]}`).join("\n")}`;
const examples = (list: object[]) => `Esempi: servono solo per la forma, non copiarne il contenuto.\n${list.map((e) => JSON.stringify(e)).join("\n")}`;

/** Tre attività nelle stanze brevi, quattro nelle altre. */
const perRoom = (minutes: number) => (minutes < 10 ? 3 : 4);

/** Una stanza per richiesta. Il primo messaggio è uguale per tutte; `used`: titoli già scritti, per non ripetersi. */
export function roomMessages(r: AiRequest, environments: RoomEnvironment[], n: number, used: string[]): ChatMessage[] {
  const system = `Scrivi una stanza per una prova di selezione. Un candidato risolve le attività da solo, in una stanza 3D, senza altro materiale.

${RULES}

${shapes([...new Set(environments.flatMap(envKinds))])}

Ambienti ("environment"), con i tipi di attività che accettano:
${environments.map((e) => `- ${e.id}: ${e.name}. ${e.description} Tipi: ${envKinds(e).join(", ")}.`).join("\n")}

${examples(EXAMPLES)}

Rispondi solo con un JSON fatto così, senza altro testo:
{"title": "nome della stanza, al massimo ${tight(TEXT.room[1])} caratteri", "environment": "un ambiente dell'elenco", "activities": [attività come negli esempi]}`;
  const { label, levels: [low, high] } = LEVELS[r.level];
  const level = r.count === 1 ? `${low} o ${high}` : n * 2 <= r.count ? low : high;
  const user = `Ruolo: ${r.role.trim()}
Che cosa provare: ${r.skills.trim() || "le competenze principali del ruolo"}
Livello del candidato: ${label.toLowerCase()}

Scrivi la stanza ${n} di ${r.count}: ${perRoom(r.minutes)} attività di tipi diversi, tutte con "level" ${level}, da finire in ${r.minutes} minuti.${used.length ? `\nArgomenti già usati nelle altre stanze, da non ripetere: ${used.join("; ")}.` : ""}`;
  return [{ role: "system", content: system }, { role: "user", content: user }];
}

/** Secondo e ultimo invio per una stanza con problemi. */
export function redoMessages(first: ChatMessage[], answer: string, lost: string[]): ChatMessage[] {
  const content = `Questa stanza non va bene:\n${lost.map((l) => `- ${l}`).join("\n")}\n\nRiscrivila intera, con tutte le attività. Rispondi solo con il JSON, nello stesso formato.`;
  return [...first, ...(answer.trim() ? [{ role: "assistant" as const, content: answer.slice(0, 60_000) }] : []), { role: "user", content }];
}

export type How = "easier" | "harder" | "another" | "hints";
const HOW: Record<How, string> = {
  easier: "Riscrivila più facile: meno passaggi, dati più chiari, stesso argomento.",
  harder: "Riscrivila più difficile: un passaggio di ragionamento in più, risposte sbagliate più credibili, stesso argomento.",
  another: "Scrivine un'altra versione: stessa competenza e stessa difficoltà, ma caso e dati diversi.",
  hints: `Scrivi ${MAX_HINTS} aiuti per il candidato: il primo generico, il secondo più preciso. Nessuno dei due dice la risposta. Rispondi solo con {"hints": ["...", "..."]}.`,
};

export function activityMessages(a: Activity, how: How): ChatMessage[] {
  const format = how === "hints" ? "" : `\nTieni "kind": "${a.kind}". Rispondi solo con il JSON dell'attività, con tutti i campi.`;
  const sent = "options" in a ? { ...a, correct: a.options[a.correct] } : a;
  const example = EXAMPLES.filter((e) => form(e.kind as ActivityKind) === form(a.kind));
  return [
    { role: "system", content: `Correggi un'attività di una prova di selezione.\n\n${RULES}\n\n${shapes([a.kind])}\n\n${examples(example)}` },
    { role: "user", content: `Questa è l'attività:\n${JSON.stringify(sent)}\n\n${HOW[how]}${format}` },
  ];
}
