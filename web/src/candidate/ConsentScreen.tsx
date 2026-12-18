import { useState } from "react";
import { ApiError, type PlayInfo } from "../types/api";
import type { GameApi } from "../services";
import { OFFICE, OfficeShell, docButton, sectionTitle } from "./OfficeShell";
import { RoomList } from "./RoomList";
import { startMusic } from "../game/audio";

const list = { margin: 0, paddingLeft: 22 } as const;
const label = { margin: "12px 0 4px", fontWeight: 700 } as const;

export function ConsentScreen({ api, token, info, onAccepted }: {
  api: GameApi; token: string; info: PlayInfo; onAccepted: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    startMusic(); // il clic è un gesto: l'audio può partire; resta attivo fino alla fine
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
    <OfficeShell kicker={info.companyName} title={`Ciao ${info.candidateName}`} role={info.role?.id}>
      <p style={{ margin: "0 0 16px", fontSize: 18 }}>
        <strong>{info.companyName}</strong> ti invita a una prova pratica: un'escape room con {info.rooms.length} stanze di difficoltà crescente.
      </p>
      <RoomList rooms={info.rooms} />

      <h2 style={sectionTitle}>Informativa</h2>
      <p
        style={{
          whiteSpace: "pre-wrap", margin: 0, padding: 14, background: OFFICE.cream, border: `2px solid ${OFFICE.ink}`,
          maxHeight: 200, overflow: "auto",
        }}
      >
        {info.consent.text}
      </p>

      <h2 style={sectionTitle}>In sintesi</h2>
      <p style={{ ...label, marginTop: 0 }}>Cosa misuriamo</p>
      <ul style={list}>
        <li>tempi, tentativi, aiuti usati e oggetti toccati;</li>
        <li>il percorso nella stanza e le uscite dalla finestra;</li>
        <li>il tipo di dispositivo e la fascia di larghezza dello schermo.</li>
      </ul>
      <p style={label}>Cosa NON raccogliamo</p>
      <ul style={list}>
        <li>niente webcam, microfono o registrazione dello schermo;</li>
        <li>niente movimenti del mouse né tasti premuti;</li>
        <li>nessuna stima di emozioni, stress o personalità.</li>
      </ul>
      <p style={label}>Chi vede i dati e per quanto</p>
      <ul style={list}>
        <li>l'azienda vede punteggi e metriche, non i dati grezzi;</li>
        <li>i dati sono conservati 180 giorni, poi cancellati (puoi chiedere la cancellazione prima);</li>
        <li>decide sempre una persona: il punteggio non esclude nessuno in automatico.</li>
      </ul>

      <div style={{ marginTop: 26, paddingTop: 18, borderTop: `2px dashed ${OFFICE.ink}` }}>
        <label style={{ display: "flex", gap: 12, alignItems: "center", cursor: "pointer", fontSize: 18, fontWeight: 700 }}>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            style={{ width: 24, height: 24, accentColor: OFFICE.ink }}
          />
          <span>Ho letto e accetto</span>
        </label>
        {error && <p role="alert" style={{ color: OFFICE.red, fontWeight: 700 }}>{error}</p>}
        <div style={{ marginTop: 16 }}>
          <button
            style={{ ...docButton, opacity: !checked || busy ? 0.55 : 1, cursor: !checked || busy ? "not-allowed" : "pointer" }}
            onClick={accept}
            disabled={!checked || busy}
          >
            {busy ? "Registrazione..." : "Accetta"}
          </button>
        </div>
      </div>
    </OfficeShell>
  );
}
