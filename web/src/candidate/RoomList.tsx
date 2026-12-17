import type { RoomSummary } from "../types/api";
import { OFFICE } from "./OfficeShell";
import { MONO, SANS } from "./pixelStyle";

/** Elenco delle stanze come "cartellini": livello, ruolo, tempo, numero di enigmi. */
export function RoomList({ rooms }: { rooms: RoomSummary[] }) {
  const total = rooms.reduce((n, r) => n + r.puzzleCount, 0);
  return (
    <div style={{ fontFamily: SANS }}>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {rooms.map((r) => (
          <li
            key={r.id}
            style={{
              display: "grid", gridTemplateColumns: "76px 1fr auto", alignItems: "stretch",
              background: OFFICE.cream, border: `2px solid ${OFFICE.ink}`, boxShadow: `3px 3px 0 ${OFFICE.rule}`,
            }}
          >
            <span
              style={{
                background: OFFICE.ink, color: OFFICE.cream, fontFamily: MONO, fontWeight: 700, fontSize: 14,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "6px 4px",
              }}
            >
              <span style={{ fontSize: 11, letterSpacing: 1 }}>LIV.</span>
              <span style={{ fontSize: 24, lineHeight: 1 }}>{r.level}</span>
            </span>
            <span style={{ padding: "8px 12px", fontWeight: 700, fontSize: 17, alignSelf: "center", color: OFFICE.ink }}>{r.title}</span>
            <span style={{ padding: "8px 12px", textAlign: "right", color: OFFICE.soft, fontSize: 14, alignSelf: "center", whiteSpace: "nowrap" }}>
              <strong style={{ color: OFFICE.ink }}>{Math.round(r.timeLimitSec / 60)} min</strong>
              <br />
              {r.puzzleCount} enigmi
            </span>
          </li>
        ))}
      </ol>
      <p style={{ margin: "10px 0 0", color: OFFICE.soft }}>
        Totale: {rooms.length} stanze, {total} enigmi.
      </p>
    </div>
  );
}
