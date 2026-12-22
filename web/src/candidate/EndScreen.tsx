import type { FinishResult } from "../types/api";
import { Centered } from "../pages/Centered";
import type { GameApi } from "../services";
import { FeedbackForm } from "./FeedbackForm";
import { pxTitle } from "./pixelStyle";

function mmss(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Mai il punteggio: il candidato vede solo enigmi, stanze e durata.
export function EndScreen({ api, token, result, languageName, fullscreenClosed }: {
  api: GameApi; token: string; result: FinishResult; languageName?: string; fullscreenClosed?: boolean;
}) {
  return (
    <Centered>
      <h1 style={pxTitle}>Grazie per aver partecipato</h1>
      {fullscreenClosed && (
        <p role="status" style={{ fontWeight: 700, border: "3px solid currentColor", padding: "8px 12px" }}>
          La prova si è chiusa perché sei rimasto fuori dallo schermo intero.
        </p>
      )}
      <p style={{ marginTop: 0 }}>{result.message}</p>
      <ul style={{ paddingLeft: 20 }}>
        <li>Stanze superate: <strong>{result.roomsSolved} su {result.roomsTotal}</strong></li>
        <li>Enigmi risolti: <strong>{result.solvedCount} su {result.totalPuzzles}</strong></li>
        <li>Durata: <strong>{mmss(result.durationSec)}</strong></li>
        {languageName && <li>Linguaggio: <strong>{languageName}</strong></li>}
      </ul>
      <h2 style={{ fontSize: 16, margin: "16px 0 6px" }}>Cosa succede adesso</h2>
      <ul style={{ paddingLeft: 20, margin: 0 }}>
        <li>L'azienda valuta la tua prova e ti contatterà.</li>
        <li>Puoi chiedere all'azienda spiegazioni sul risultato e una revisione fatta da una persona.</li>
        <li>Puoi chiedere la cancellazione dei tuoi dati in qualsiasi momento; altrimenti vengono cancellati dopo 180 giorni.</li>
      </ul>
      <FeedbackForm api={api} token={token} />
      <p style={{ color: "var(--muted)", marginBottom: 0 }}>Puoi chiudere questa pagina.</p>
    </Centered>
  );
}
