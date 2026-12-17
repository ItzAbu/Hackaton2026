// Stanza di PROVA per lo sviluppo senza server. Testi e soluzioni definitivi stanno solo in server/.
// Questo file è caricato solo in sviluppo (vedi services/index.ts).
import type { Answer, Room } from "../../types/api";

export interface MockSecret {
  hints: string[];
  check: (a: Answer) => boolean;
}

export const mockRoom: Omit<Room, "remainingSec"> = {
  id: "dev-1",
  title: "Sala server",
  timeLimitSec: 1200,
  role: "sviluppatore",
  skills: ["lettura-codice", "debug", "logica"],
  scene: {
    layout: "sala-server",
    props: [
      { id: "terminale-1", type: "terminal", position: [-3.5, 0, -4], puzzleId: "p1", label: "Terminale A" },
      { id: "terminale-2", type: "terminal", position: [3.5, 0, -4], puzzleId: "p2", label: "Terminale B" },
      { id: "lavagna", type: "whiteboard", position: [-5.8, 0, 0], rotationY: Math.PI / 2, puzzleId: "p3", label: "Lavagna" },
      { id: "rack-1", type: "server-rack", position: [5, 0, 0.5], rotationY: -Math.PI / 2, puzzleId: "p4", label: "Rack server" },
      { id: "monitor-log", type: "log-monitor", position: [0, 0, 2.5], puzzleId: "p5", label: "Monitor dei log" },
      { id: "scrivania", type: "desk", position: [-3, 0, 2], label: "Scrivania" },
      { id: "rack-2", type: "server-rack", position: [5, 0, -1.5], rotationY: -Math.PI / 2, label: "Rack spento" },
      { id: "armadio", type: "cabinet", position: [5.2, 0, -4.6], rotationY: -Math.PI / 2, label: "Armadio" },
      { id: "pianta", type: "plant", position: [-5.2, 0, -5.2], label: "Pianta" },
      { id: "porta", type: "door", position: [0, 0, -5.9], locked: true, label: "Porta" },
    ],
  },
  puzzles: [
    {
      id: "p1", level: 1, type: "choice", skill: "lettura-codice", title: "Cosa stampa?",
      prompt: "Cosa stampa questo codice?",
      data: {
        code: ["let x = 2", "x = x * 3 + 1", "console.log(x)"],
        options: [{ id: "a", text: "7" }, { id: "b", text: "8" }, { id: "c", text: "9" }],
      },
      hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0,
    },
    {
      id: "p2", level: 2, type: "code-fix", skill: "debug", title: "Il ciclo infinito",
      prompt: "Il ciclo non si ferma mai. Quale riga manca e cosa ci va scritto?",
      data: { code: ["let i = 0", "while (i < 10) {", "  console.log(i)", "}"], expects: "line+text" },
      hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0,
    },
    {
      id: "p3", level: 3, type: "sequence", skill: "logica", title: "Ricerca binaria",
      prompt: "Metti in ordine i passi della ricerca binaria su un array ordinato.",
      data: {
        items: [
          { id: "s3", text: "Confronta l'elemento centrale con il valore cercato" },
          { id: "s1", text: "Imposta inizio = 0 e fine = lunghezza - 1" },
          { id: "s4", text: "Scarta la metà in cui il valore non può essere" },
          { id: "s2", text: "Calcola l'indice centrale" },
          { id: "s5", text: "Ripeti finché inizio <= fine" },
        ],
      },
      hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0,
    },
    {
      id: "p4", level: 4, type: "numeric", skill: "lettura-codice", title: "Cicli annidati",
      prompt: "Quanto vale c alla fine?",
      data: { code: ["let c = 0", "for (let i = 0; i < 4; i++) {", "  for (let j = i; j < 4; j++) {", "    c += 1", "  }", "}"] },
      hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0,
    },
    {
      id: "p5", level: 5, type: "match", skill: "debug", title: "Il crash",
      prompt: "Collega ogni riga di log alla sua causa.",
      data: {
        left: [
          { id: "l1", text: "TypeError: cannot read properties of undefined" },
          { id: "l2", text: "RangeError: maximum call stack size exceeded" },
          { id: "l3", text: "ECONNREFUSED 127.0.0.1:5432" },
        ],
        right: [
          { id: "r1", text: "Ricorsione senza caso base" },
          { id: "r2", text: "Database non avviato" },
          { id: "r3", text: "Oggetto non inizializzato" },
        ],
      },
      hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0,
    },
  ],
};

const norm = (s: string) => s.replace(/\s+/g, "").replace(/;$/, "");

export const mockSecrets: Record<string, MockSecret> = {
  p1: { hints: ["Prima la moltiplicazione.", "2 * 3 = 6"], check: (a) => "optionId" in a && a.optionId === "a" },
  p2: {
    hints: ["Guarda cosa cambia a ogni giro.", "Serve una riga nuova dentro il ciclo, dopo la 3."],
    check: (a) => "line" in a && a.line === 4 && norm(a.text ?? "") === "i++",
  },
  p3: {
    hints: ["Si parte dagli estremi.", "Il confronto viene dopo il centro."],
    check: (a) => "order" in a && a.order.join() === "s1,s2,s3,s4,s5",
  },
  p4: { hints: ["Il ciclo interno parte da i.", "4 + 3 + 2 + 1"], check: (a) => "value" in a && a.value === 10 },
  p5: {
    hints: ["undefined = qualcosa non creato.", "5432 è la porta di PostgreSQL."],
    check: (a) =>
      "pairs" in a &&
      a.pairs.length === 3 &&
      a.pairs.every(([l, r]) => ({ l1: "r3", l2: "r1", l3: "r2" } as Record<string, string>)[l] === r),
  },
};
