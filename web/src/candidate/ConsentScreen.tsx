import { useState } from "react";
import { ApiError, type PlayInfo } from "../types/api";
import type { GameApi } from "../services";
import { isDemo } from "./EndScreen";
import { OfficeShell } from "./OfficeShell";
import { RoomList } from "./RoomList";
import { roomsText } from "./roomsText";
import { startMusic } from "../game/audio";
import { tr } from "../game/text";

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
      setError(e instanceof ApiError ? e.message : tr("Impossibile registrare il consenso. Riprova."));
      setBusy(false);
    }
  }

  return (
    <OfficeShell title={tr("Ciao {0}", isDemo(info) ? tr("Candidato demo") : info.candidateName)} role={info.role?.id}>
      <p className="gm-lead">
        <strong>{info.companyName}</strong> {tr("ti invita a una prova pratica: un'escape room con {0}.", roomsText(info.rooms))}
      </p>
      <RoomList rooms={info.rooms} />

      <h2>{tr("In sintesi")}</h2>
      <h3>{tr("Cosa misuriamo")}</h3>
      <ul className="gm-list">
        <li>{tr("tempi, tentativi, aiuti usati e oggetti toccati;")}</li>
        <li>{tr("il tempo tra l'apertura di un enigma e la tua prima azione;")}</li>
        <li>{tr("il percorso nella stanza (una posizione ogni 2 secondi) e le pause (numero e durata);")}</li>
        <li>{tr("le uscite dalla finestra e dallo schermo intero, e dopo quanto rientri;")}</li>
        <li>{tr("quando incolli del testo (solo il numero di caratteri, mai il contenuto);")}</li>
        <li>{tr("il tipo di dispositivo, la fascia di larghezza dello schermo e gli fps medi;")}</li>
        <li>{tr("la modalità di gioco (computer, telefono o visore VR) e quando la cambi;")}</li>
        <li>{tr("i problemi tecnici: immagine poco fluida, rete assente, uscita dalla VR;")}</li>
        <li>{tr("il linguaggio di programmazione che scegli;")}</li>
        <li>{tr("se vuoi, alla fine, un voto da 1 a 5 su chiarezza, difficoltà e comandi.")}</li>
      </ul>
      <h3>{tr("Cosa NON raccogliamo")}</h3>
      <ul className="gm-list">
        <li>{tr("niente webcam, microfono o registrazione dello schermo;")}</li>
        <li>{tr("niente movimenti del mouse né tasti premuti;")}</li>
        <li>{tr("non salviamo il tuo indirizzo IP;")}</li>
        <li>{tr("con il visore, niente movimenti di testa, mani, occhi e controller, né altezza, forma della stanza o malesseri;")}</li>
        <li>{tr("nessuna stima di emozioni, stress o personalità.")}</li>
      </ul>
      <h3>{tr("Chi vede i dati e per quanto")}</h3>
      <ul className="gm-list">
        <li>{tr("l'azienda vede punteggi, metriche e la cronologia della partita: enigmi aperti, risposte giuste o sbagliate, aiuti, incolla e uscite dalla finestra, con il momento;")}</li>
        <li>{tr("l'azienda non vede il testo delle risposte, le singole posizioni e i voti del questionario;")}</li>
        <li>{tr("il gestore della piattaforma vede nome, email, azienda, stato della prova e punteggio in percentuale;")}</li>
        <li>{tr("i dati sono conservati 180 giorni, poi cancellati (puoi chiedere la cancellazione prima);")}</li>
        <li>{tr("decide sempre una persona: il punteggio non esclude nessuno in automatico.")}</li>
      </ul>

      <h2>{tr("Informativa")}</h2>
      <p className="gm-notice" tabIndex={0} role="region" aria-label={tr("Testo dell'informativa")}>{info.consent.text}</p>

      <label className="gm-accept">
        <input type="checkbox" className="gm-check" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>{tr("Ho letto e accetto")}</span>
      </label>
      {error && <p role="alert" className="gm-err">{error}</p>}
      <div className="gm-actions">
        <button className="gm-btn gm-primary" onClick={accept} disabled={!checked || busy}>
          {busy ? tr("Registrazione...") : tr("Accetta")}
        </button>
      </div>
    </OfficeShell>
  );
}
