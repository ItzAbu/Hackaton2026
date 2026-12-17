import { useState } from "react";
import { ApiError, type PlayInfo, type StartResult } from "../types/api";
import type { GameApi } from "../services";
import { Centered } from "../pages/Centered";

export function IntroScreen({ api, token, info, onStarted }: {
  api: GameApi; token: string; info: PlayInfo; onStarted: (s: StartResult) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const minutes = Math.round(info.room.timeLimitSec / 60);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      onStarted(await api.start(token));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Impossibile avviare la partita. Riprova.");
      setBusy(false);
    }
  }

  return (
    <Centered>
      <h1 style={{ marginTop: 0, fontSize: 24 }}>{info.room.title}</h1>
      <p>Prima di iniziare, ecco come funziona.</p>
      <ul style={{ paddingLeft: 20 }}>
        <li>Hai <strong>{minutes} minuti</strong>. Il tempo parte quando premi Inizia.</li>
        <li>Ci sono <strong>{info.room.puzzleCount} enigmi</strong> di difficoltà crescente.</li>
        <li>Clicca gli oggetti della stanza per aprire gli enigmi.</li>
        <li>I tentativi sono illimitati, ma gli errori e gli aiuti richiesti contano nella valutazione.</li>
        <li>Se ricarichi la pagina, la partita riprende da dove eri.</li>
      </ul>
      {error && <p role="alert" style={{ color: "var(--err)" }}>{error}</p>}
      <button onClick={start} disabled={busy}>{busy ? "Avvio..." : "Inizia"}</button>
    </Centered>
  );
}
