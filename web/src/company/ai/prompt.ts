// Che cosa si scrive al modello: regole, ambienti e la richiesta dell'azienda. Mai stanze esistenti, enigmi del catalogo o dati di candidati.
import type { ChatMessage } from "../../agentic/types";
import { SKILL_LABEL } from "../format";
import { KINDS, MAX_HINTS, METER_UNITS, TEXT } from "../room-editor/draft";
import type { Activity, ActivityKind, RoomEnvironment } from "../room-editor/types";

export const LEVELS = {
  principiante: { label: "Principiante", levels: "1 e 2", middle: 1 },
  intermedio: { label: "Intermedio", levels: "2 e 3", middle: 3 },
  esperto: { label: "Esperto", levels: "4 e 5", middle: 4 },
};
export type AiLevel = keyof typeof LEVELS;
export interface AiRequest { role: string; skills: string; level: AiLevel; minutes: number; count: number }

/** Limiti dichiarati un po' più stretti di quelli veri: i modelli contano male i caratteri. */
const tight = (n: number) => Math.floor(n * 0.85);

const chars = (kind: ActivityKind) => `al massimo ${tight(KINDS[kind].chars)} caratteri l'una`;
const many = (kind: ActivityKind) => `da ${KINDS[kind].min} a ${KINDS[kind].max}`;
const SHAPES: Partial<Record<ActivityKind, string>> = {
  ledger: `"pairs": [["voce", "registrazione giusta"], ...] ${many("ledger")} coppie, voci ${chars("ledger")}. Il candidato abbina le due colonne.`,
  wiring: `"pairs": [["filo", "morsetto giusto"], ...] ${many("wiring")} coppie, voci ${chars("wiring")}. Metti il colore nel nome del filo.`,
  panel: `"options": [...] ${many("panel")} interruttori di un quadro elettrico, ${chars("panel")}, e "correct": testo identico di quello giusto.`,
  documents: `"options": [...] ${many("documents")} fogli da confrontare, ${chars("documents")}, e "correct": testo identico di quello giusto.`,
  choice: `"options": [...] ${many("choice")} risposte, ${chars("choice")}, e "correct": testo identico di quella giusta.`,
  calculator: `"value": numero, "tolerance": numero (0 se vale solo il risultato esatto), "unit": al massimo ${TEXT.unit[1]} caratteri, anche vuota.`,
  multimeter: `"value": numero, "tolerance": numero, "unit": una tra ${METER_UNITS.join(", ")}.`,
  procedure: `"steps": [...] ${many("procedure")} passaggi nell'ordine giusto, ${chars("procedure")}.`,
};

const RULES = `Scrivi attività per una prova di selezione: un candidato le risolve da solo, in una stanza 3D, senza altro materiale.
Regole:
- Italiano semplice, frasi brevi, tono neutro. Solo testo: niente HTML, niente Markdown, niente simboli di minore e maggiore.
- Ogni attività riguarda solo il lavoro. Mai chiedere o citare dati personali, salute, famiglia, età, origine, religione, politica o sindacato.
- Una sola risposta giusta, che si trova con i dati scritti nel testo o con conoscenze comuni del mestiere. Se servono dati, scrivili tutti nel testo.
- Le risposte sbagliate sono credibili ma sicuramente sbagliate. Le voci sono tutte diverse e arrivano mescolate: mai "tutte le precedenti".
- Nei calcoli usa numeri semplici e rifai il conto prima di scrivere il risultato.
- Nelle procedure deve esistere un solo ordine possibile.
- Non mettere la risposta nel titolo, nel testo o negli aiuti. Non citare immagini, allegati o regole interne dell'azienda.
Campi di ogni attività:
- "kind": il tipo. "title": da ${TEXT.title[0]} a ${tight(TEXT.title[1])} caratteri. "prompt": il testo per il candidato, al massimo ${tight(TEXT.prompt[1])} caratteri.
- "skill": una tra ${Object.keys(SKILL_LABEL).join(", ")}.
- "level": da 1 (facile) a 5 (difficile). "hints": da 1 a ${MAX_HINTS} aiuti, al massimo ${tight(TEXT.hint[1])} caratteri l'uno.
- in più, secondo il tipo:`;

const shapes = (kinds: ActivityKind[]) => kinds.map((k) => `  ${k}: ${SHAPES[k]}`).join("\n");

function catalog(environments: RoomEnvironment[]): string {
  const kinds = new Map<string, string>();
  const rooms = environments.map((e) => {
    const points = e.points.flatMap((p) => {
      const props = p.props.filter((x) => x.kinds.some((k) => k !== "network"));
      props.forEach((x) => kinds.set(x.type, `${x.type} (${x.name}): ${x.kinds.filter((k) => k !== "network").join(", ")}`));
      return props.length ? `  ${p.id}: ${props.map((x) => x.type).join(", ")}` : [];
    });
    return `${e.id} (${e.name}. ${e.description})\n${points.join("\n")}`;
  });
  return `Arredi e tipi di attività che accettano:\n${[...kinds.values()].join("\n")}\n\nAmbienti, con i punti e gli arredi che si possono mettere in ogni punto:\n${rooms.join("\n")}`;
}

/** Tre attività nelle stanze brevi, quattro nelle altre: di più, la risposta supera il tempo massimo del server. */
const perRoom = (minutes: number) => (minutes < 10 ? 3 : 4);

export function roomsMessages(r: AiRequest, environments: RoomEnvironment[]): ChatMessage[] {
  const system = `${RULES}
${shapes(Object.keys(SHAPES) as ActivityKind[])}

${catalog(environments)}

Ogni stanza usa un solo ambiente, e ogni punto una volta sola. L'arredo deve accettare il tipo di attività. Usa tipi di attività diversi.
Rispondi solo con questo JSON, senza altro testo:
{"rooms": [{"n": 1, "title": "nome della stanza, al massimo ${tight(TEXT.room[1])} caratteri", "environment": "id dell'ambiente", "activities": [{"point": "...", "prop": "...", "kind": "...", "title": "...", "prompt": "...", "skill": "...", "level": 1, "hints": ["..."], ...campi del tipo}]}]}`;
  const user = `Prepara ${r.count === 1 ? "1 stanza" : `${r.count} stanze, dalla più facile alla più difficile`}, con ${perRoom(r.minutes)} attività ${r.count === 1 ? "" : "ciascuna"}.
Livello del candidato: ${LEVELS[r.level].label.toLowerCase()}. Usa "level" ${LEVELS[r.level].levels}.
Tempo di ogni stanza: ${r.minutes} minuti.
Ruolo: ${r.role.trim()}
Che cosa provare: ${r.skills.trim() || "le competenze principali del ruolo"}`;
  return [{ role: "system", content: system }, { role: "user", content: user }];
}

/** Secondo e ultimo invio: solo le stanze con problemi. */
export function redoMessages(first: ChatMessage[], answer: string, problems: { n: number; lost: string[] }[]): ChatMessage[] {
  const list = problems.map((p) => `Stanza ${p.n}: ${p.lost.join(" ")}`).join("\n");
  const content = `Queste stanze non vanno bene:\n${list}\n\nRiscrivi solo ${problems.length === 1 ? "questa stanza, intera" : "queste stanze, intere"}, con lo stesso "n" e tutte le attività. Rispondi solo con il JSON, nello stesso formato.`;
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
  return [
    { role: "system", content: `${RULES}\n${shapes([a.kind])}` },
    { role: "user", content: `Questa è l'attività:\n${JSON.stringify(sent)}\n\n${HOW[how]}${format}` },
  ];
}
