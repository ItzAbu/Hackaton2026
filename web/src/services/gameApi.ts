import type {
  Answer, AnswerResult, EventsResult, Feedback, FinishResult, GameEvent, HintResult, LanguageId, PauseResult, PlayInfo, Room, StartResult,
} from "../types/api";

// Interfaccia unica verso il server, una funzione per endpoint candidato del contratto.
// Implementazioni: httpApi (server vero) e, solo in sviluppo, mockApi.
export interface GameApi {
  getPlay(token: string): Promise<PlayInfo>;
  consent(token: string, version: string): Promise<void>;
  /** language richiesto solo se role.usesLanguages */
  start(token: string, language?: LanguageId): Promise<StartResult>;
  getRoom(token: string, roomId: string): Promise<Room>;
  answer(token: string, roomId: string, puzzleId: string, answer: Answer): Promise<AnswerResult>;
  hint(token: string, roomId: string, puzzleId: string): Promise<HintResult>;
  pause(token: string, roomId: string): Promise<PauseResult>;
  resume(token: string, roomId: string): Promise<PauseResult>;
  sendEvents(token: string, sessionId: string, events: GameEvent[]): Promise<EventsResult>;
  finish(token: string): Promise<FinishResult>;
  feedback(token: string, votes: Feedback): Promise<void>;
  /** SOLO sviluppo (server finto): risolve l'enigma come una risposta corretta. Il server vero non lo offre. */
  devSolve?(token: string, roomId: string, puzzleId: string): Promise<AnswerResult>;
}
