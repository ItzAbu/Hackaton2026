import type { FinishResult } from "../types/api";
import { Centered } from "../pages/Centered";

function mmss(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function EndScreen({ result }: { result: FinishResult }) {
  return (
    <Centered>
      <h1 style={{ marginTop: 0, fontSize: 24 }}>Partita conclusa</h1>
      <p>{result.message}</p>
      <ul style={{ paddingLeft: 20 }}>
        <li>Enigmi risolti: <strong>{result.solvedCount} su {result.totalPuzzles}</strong></li>
        <li>Durata: <strong>{mmss(result.durationSec)}</strong></li>
      </ul>
      <p style={{ color: "var(--muted)" }}>Puoi chiudere questa pagina.</p>
    </Centered>
  );
}
