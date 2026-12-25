// Partita in inglese (demo o gioco intero): i testi inglesi arrivano già dal server accanto a quelli italiani (types/api.ts, campo `en`).
// Qui prendono il loro posto, così le schermate non sanno quale lingua stanno mostrando.
import { tr, trKey } from "../game/text";
import { ApiError, type ApiErrorCode, type PlayInfo, type Puzzle, type Room } from "../types/api";
import type { GameApi } from "./gameApi";

export function englishPlay(info: PlayInfo): PlayInfo {
  const { en } = info;
  if (!en) return info;
  return {
    ...info,
    consent: { ...info.consent, text: info.consent.en ?? info.consent.text },
    role: info.role && { ...info.role, title: en.roleTitle },
    rooms: info.rooms.map((r) => ({ ...r, title: en.rooms[r.id] ?? r.title })),
  };
}

export function englishRoom(room: Room): Room {
  const { en } = room;
  if (!en) return room;
  return {
    ...room,
    title: en.title,
    scene: { ...room.scene, props: room.scene.props.map((p) => ({ ...p, label: en.props[p.id] ?? p.label })) },
    puzzles: room.puzzles.map((p) => ({ ...p, ...en.puzzles[p.id] }) as Puzzle),
  };
}

/** I messaggi del server sono in italiano: in inglese si riscrivono dal codice. */
const ERRORS: Partial<Record<ApiErrorCode, string>> = {
  network_error: trKey("Connessione al server non riuscita."),
  rate_limited: trKey("Attendi un attimo"),
  session_closed: trKey("La sessione è chiusa."),
  room_closed: trKey("Questa stanza è già chiusa."),
  room_locked: trKey("Questa stanza non è ancora aperta."),
  conflict: trKey("Questa azione non è più possibile."),
  not_found: trKey("Questa partita non c'è più."),
};

const inEnglish = <A extends unknown[], T>(call: (...args: A) => Promise<T>, map = (value: T): T => value) =>
  (...args: A): Promise<T> => call(...args).then(map, (e: unknown) => {
    if (!(e instanceof ApiError)) throw e;
    throw new ApiError(e.status, e.code, tr(ERRORS[e.code] ?? trKey("Si è verificato un errore, riprova.")), e.retryAfterSec);
  });

export const englishApi = (api: GameApi): GameApi => ({
  ...api,
  getPlay: inEnglish(api.getPlay, englishPlay),
  consent: inEnglish(api.consent),
  start: inEnglish(api.start),
  getRoom: inEnglish(api.getRoom, englishRoom),
  answer: inEnglish(api.answer),
  hint: inEnglish(api.hint, (h) => ({ ...h, hint: h.en ?? h.hint })),
  // il saluto del server è in italiano
  finish: inEnglish(api.finish, (r) => ({ ...r, message: tr("Grazie, abbiamo ricevuto le tue risposte.") })),
  feedback: inEnglish(api.feedback),
});
