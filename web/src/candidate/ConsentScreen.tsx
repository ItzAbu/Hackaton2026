import { useState } from "react";
import { ApiError, type PlayInfo } from "../types/api";
import type { GameApi } from "../services";
import { OfficeShell } from "./OfficeShell";
import { RoomList } from "./RoomList";
import { roomsText } from "./roomsText";
import { startMusic } from "../game/audio";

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
    <OfficeShell title={`Ciao ${info.candidateName}`} role={info.role?.id}>
      <p className="gm-lead">
        <strong>{info.companyName}</strong> ti invita a una prova pratica: un'escape room con {roomsText(info.rooms)}.
      </p>
      <RoomList rooms={info.rooms} />

      <h2>Informativa</h2>
      <p className="gm-notice" tabIndex={0} role="region" aria-label="Testo dell'informativa">{info.consent.text}</p>

      <h2>In sintesi</h2>
      <h3>Cosa misuriamo</h3>
      <ul className="gm-list">
        <li>tempi, tentativi, aiuti usati e oggetti toccati;</li>
        <li>il percorso nella stanza e le uscite dalla finestra;</li>
        <li>il tipo di dispositivo e la fascia di larghezza dello schermo.</li>
      </ul>
      <h3>Cosa NON raccogliamo</h3>
      <ul className="gm-list">
        <li>niente webcam, microfono o registrazione dello schermo;</li>
        <li>niente movimenti del mouse né tasti premuti;</li>
        <li>nessuna stima di emozioni, stress o personalità.</li>
      </ul>
      <h3>Chi vede i dati e per quanto</h3>
      <ul className="gm-list">
        <li>l'azienda vede punteggi e metriche, non i dati grezzi;</li>
        <li>i dati sono conservati 180 giorni, poi cancellati (puoi chiedere la cancellazione prima);</li>
        <li>decide sempre una persona: il punteggio non esclude nessuno in automatico.</li>
      </ul>

      <label className="gm-accept">
        <input type="checkbox" className="gm-check" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>Ho letto e accetto</span>
      </label>
      {error && <p role="alert" className="gm-err">{error}</p>}
      <div className="gm-actions">
        <button className="gm-btn gm-primary" onClick={accept} disabled={!checked || busy}>
          {busy ? "Registrazione..." : "Accetta"}
        </button>
      </div>
    </OfficeShell>
  );
}
