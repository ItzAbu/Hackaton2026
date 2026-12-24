// "Impara giocando" (docs/impara.md): tipi comuni tra lezioni, controlli e pagina.
// Tutto gira nel browser: nessun server, nessun dato inviato, nessun contenuto delle stanze di valutazione.
import type { NetworkConfig, NetworkData, NetworkLink, NetworkMounted, Room } from "../types/api";
import type { Lang } from "../lang";

export interface Build { links: NetworkLink[]; mounted: NetworkMounted; config: NetworkConfig }
export const EMPTY_BUILD: Build = { links: [], mounted: {}, config: {} };

/** Un errore spiegato: che cosa succede, perché, che cosa controllare. */
export interface Problem { id: string; what: string; why: string; look: string }

export interface Quiz { id: string; question: string; options: { id: string; text: string }[]; answer: string; why: string }

/** Passo dell'esempio svolto. build è l'impianto intero dopo il passo, non solo la parte nuova. */
export interface ExampleStep { text: string; why: string; build: Build }

export interface Exercise {
  id: string;
  title: string;
  /** richiesta completa: tutto ciò che il controllo pretende è scritto qui */
  brief: string;
  data: NetworkData;
  /** lavoro già fatto (esercizio a metà) */
  start?: Build;
  /** indizi scritti da noi, dal più vago al più preciso; vuoto nelle varianti */
  hints: string[];
  /** elenco vuoto = riuscito. Prima i problemi da guardare per primi */
  check: (build: Build) => Problem[];
  /** una soluzione: la usano i test, e la pagina solo se chi impara chiede di vederla */
  solution: Build;
}

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  /** l'unico concetto nuovo */
  goal: string;
  minutes: number;
  /** stanza 3D: deve contenere una parete install-wall, il cui puzzleId lo mette la pagina */
  scene: Room["scene"];
  /** ruolo della stanza, per ambiente e luci ("elettricista" = cantiere) */
  role: string;
  /** 2 o 3 domande: chi le sa tutte può saltare l'esempio */
  entry: Quiz[];
  example: { data: NetworkData; steps: ExampleStep[] };
  /** esercizio a metà, poi intero */
  half: Exercise;
  full: Exercise;
  /** almeno 3: la prima chiude la lezione, le altre servono al ripasso dopo 2 e 7 giorni */
  variants: Exercise[];
  recap: string[];
}

export type LessonFactory = (lang: Lang) => Lesson;
