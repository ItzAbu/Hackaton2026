import type { RoomSummary } from "../types/api";
import { gameMinutes, puzzlesText } from "./roomsText";
import { tr } from "../game/text";

/** Le stanze come fermate di una linea: nome, tempo massimo e numero di enigmi. */
export function RoomList({ rooms }: { rooms: RoomSummary[] }) {
  const total = rooms.reduce((n, r) => n + r.puzzleCount, 0);
  const { play, max } = gameMinutes(rooms);
  return (
    <>
      <ol className="gm-rooms">
        {rooms.map((r) => (
          <li key={r.id}>
            <span className="gm-node" aria-hidden />
            <b>{r.title}</b>
            <span className="gm-soft">{puzzlesText(r.puzzleCount)}</span>
            <span className="gm-num">{Math.round(r.timeLimitSec / 60)} min</span>
          </li>
        ))}
      </ol>
      <p className="gm-soft">{tr("Totale: {0} {1}, {2}.", rooms.length, rooms.length === 1 ? tr("stanza") : tr("stanze"), puzzlesText(total))}</p>
      <p><strong>{tr("Si fa in una volta sola: al massimo {0} minuti di gioco.", play)}</strong> {tr("La partita si chiude comunque {0} minuti dopo l'avvio, anche a pagina chiusa.", max)}</p>
    </>
  );
}
