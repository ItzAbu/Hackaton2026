import type { RoomSummary } from "../types/api";
import { gameMinutes, puzzlesText } from "./roomsText";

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
      <p className="gm-soft">Totale: {rooms.length} {rooms.length === 1 ? "stanza" : "stanze"}, {puzzlesText(total)}.</p>
      <p><strong>Si fa in una volta sola: al massimo {play} minuti di gioco.</strong> La partita si chiude comunque {max} minuti dopo l'avvio, anche a pagina chiusa.</p>
    </>
  );
}
