// La partita di esempio in inglese: stessi numeri, titoli e domande tradotti. L'area aziende resta in italiano.
import type { CandidateDetail } from "../types";
import { EXAMPLE } from "./example";

export const TITLES_EN: Record<string, string> = {
  "Il totale del carrello": "The cart total", "Tre interruttori, una porta": "Three switches, one door", "Cosa stampa il ciclo": "What the loop prints",
  "Il login che non risponde": "The login that never answers", "L'ordine dei turni": "The shift order", "La funzione senza nome": "The nameless function",
  "Lo sconto applicato due volte": "The discount applied twice", "Ordini senza cliente": "Orders with no customer", "Il report delle vendite": "The sales report",
  "Due rami in conflitto": "Two conflicting branches", "Il modulo che accetta tutto": "The form that accepts anything", "L'errore delle tre di notte": "The 3 a.m. error",
  "Il commit da annullare": "The commit to undo", "La password nei log": "The password in the logs", "Un servizio da dividere": "A service to split",
  "La query lenta": "The slow query", "La coda dei pagamenti": "The payment queue", "Permessi troppo larghi": "Permissions that are too broad",
  Stagista: "Intern",
};
export const AREAS_EN: Record<string, string> = {
  "Leggere e correggere codice": "Reading and fixing code", "Logica e algoritmi": "Logic and algorithms",
  "Sistemi: dati, servizi, sicurezza, progetto": "Systems: data, services, security, design",
};
const title = (t: string) => TITLES_EN[t] ?? t;

export const EXAMPLE_EN: CandidateDetail = {
  ...EXAMPLE,
  candidate: { ...EXAMPLE.candidate, name: "Candidate A" },
  puzzles: EXAMPLE.puzzles!.map((p) => ({ ...p, title: title(p.title) })),
  rooms: EXAMPLE.rooms!.map((r) => ({ ...r, title: title(r.title) })),
};

/** Le prime tre domande di buildInterview(EXAMPLE).personal, tradotte (il test controlla che siano ancora quelle). */
export const QUESTIONS_EN = [
  { text: "You did not solve the Mid Developer room: what made it hard, and how would you have tackled it with more time?", link: "Rooms solved" },
  { text: "Here is a request about some data: how do you build the query, and how do you check the result?", link: "Puzzle 'The sales report' (SQL)" },
  { text: "Two people changed the same files: how do you merge the work without losing anything?", link: "Puzzle 'Two conflicting branches' (Git)" },
];
