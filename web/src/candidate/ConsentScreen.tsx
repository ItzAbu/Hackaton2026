import { useState } from "react";
import { ApiError, type PlayInfo } from "../types/api";
import type { GameApi } from "../services";
import { Centered } from "../pages/Centered";
import { RoomList } from "./RoomList";
import { pxButton, pxTitle } from "./pixelStyle";

const h2 = { fontSize: 16, margin: "16px 0 6px" } as const;

export function ConsentScreen({ api, token, info, onAccepted }: {
  api: GameApi; token: string; info: PlayInfo; onAccepted: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      await api.consent(token, info.consent.version);
      onAccepted();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Impossibile registrare il consenso. Riprova.");
      setBusy(false);
    }
  }

  return (
    <Centered wide>
      <h1 style={pxTitle}>Ciao {info.candidateName}</h1>
      <p><strong>{info.companyName}</strong> ti invita a una prova pratica: un'escape room con {info.rooms.length} stanze di difficoltà crescente.</p>
      <RoomList rooms={info.rooms} />

      <h2 style={h2}>Informativa</h2>
      <p style={{ whiteSpace: "pre-wrap", background: "var(--bg)", padding: 12, border: "2px solid #4a5876", maxHeight: 180, overflow: "auto" }}>{info.consent.text}</p>

      <h2 style={h2}>In sintesi</h2>
      <p style={{ margin: "0 0 4px" }}>Cosa misuriamo:</p>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        <li>tempi, tentativi, aiuti usati e oggetti toccati;</li>
        <li>il percorso nella stanza e le uscite dalla finestra;</li>
        <li>il tipo di dispositivo e la fascia di larghezza dello schermo.</li>
      </ul>
      <p style={{ margin: "10px 0 4px" }}>Cosa NON raccogliamo:</p>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        <li>niente webcam, microfono o registrazione dello schermo;</li>
        <li>niente movimenti del mouse né tasti premuti;</li>
        <li>nessuna stima di emozioni, stress o personalità.</li>
      </ul>
      <p style={{ margin: "10px 0 4px" }}>Chi vede i dati e per quanto:</p>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        <li>l'azienda vede punteggi e metriche, non i dati grezzi;</li>
        <li>i dati sono conservati 180 giorni, poi cancellati (puoi chiedere la cancellazione prima);</li>
        <li>decide sempre una persona: il punteggio non esclude nessuno in automatico.</li>
      </ul>

      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "20px 0 12px", cursor: "pointer" }}>
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ marginTop: 4 }} />
        <span>Ho letto e accetto</span>
      </label>
      {error && <p role="alert" style={{ color: "var(--err)" }}>{error}</p>}
      <button style={pxButton} onClick={accept} disabled={!checked || busy}>{busy ? "Registrazione..." : "Accetta"}</button>
    </Centered>
  );
}
