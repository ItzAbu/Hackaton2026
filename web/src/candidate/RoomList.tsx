import type { RoomSummary } from "../types/api";
import { SANS } from "./pixelStyle";

/** Elenco delle stanze: livello, titolo-ruolo, tempo. */
export function RoomList({ rooms }: { rooms: RoomSummary[] }) {
  const total = rooms.reduce((n, r) => n + r.puzzleCount, 0);
  return (
    <div style={{ fontFamily: SANS }}>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {rooms.map((r) => (
          <li
            key={r.id}
            style={{ display: "flex", gap: 10, padding: "6px 8px", borderBottom: "2px solid #22304d", alignItems: "baseline" }}
          >
            <span style={{ color: "#f29a4a", minWidth: 70, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 14 }}>LIV. {r.level}</span>
            <span style={{ flex: 1 }}>{r.title}</span>
            <span style={{ color: "#9aa8c0" }}>{r.puzzleCount} enigmi</span>
            <span style={{ color: "#9aa8c0", minWidth: 56, textAlign: "right" }}>{Math.round(r.timeLimitSec / 60)} min</span>
          </li>
        ))}
      </ol>
      <p style={{ margin: "8px 0 0", color: "#9aa8c0" }}>
        Totale: {rooms.length} stanze, {total} enigmi.
      </p>
    </div>
  );
}
