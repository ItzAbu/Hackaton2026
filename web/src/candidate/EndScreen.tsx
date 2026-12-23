import type { FinishResult, PlayInfo } from "../types/api";
import type { GameApi } from "../services";
import { FeedbackForm } from "./FeedbackForm";
import { OfficeShell } from "./OfficeShell";
import { fmtTime } from "./fmtTime";
import { fullscreenSupported } from "./fullscreen";

/** Demo pubblica: il server usa sempre questi due nomi (server/src/routes/demo.ts). */
export function isDemo(info: Pick<PlayInfo, "companyName" | "candidateName">): boolean {
  return info.companyName === "SkillEscape" && info.candidateName === "Candidato demo";
}

// Mai il punteggio: il candidato vede solo enigmi, stanze e durata.
export function EndScreen({ api, token, info, result, languageName, fullscreenClosed }: {
  api: GameApi; token: string; info: PlayInfo; result: FinishResult; languageName?: string; fullscreenClosed?: boolean;
}) {
  const demo = isDemo(info);
  return (
    <OfficeShell title="Grazie per aver partecipato" role={info.role?.id}>
      {fullscreenClosed && (
        <p role="status" className="gm-warn">
          {fullscreenSupported()
            ? "La prova si è chiusa perché sei rimasto fuori dallo schermo intero."
            : "La prova si è chiusa perché hai lasciato la pagina per più di 30 secondi."}
        </p>
      )}
      <p className="gm-lead">{demo ? "Questa era una prova dimostrativa: nessuna azienda la valuta." : result.message}</p>
      <dl className="gm-facts">
        <div><dt>Stanze superate</dt><dd>{result.roomsSolved} su {result.roomsTotal}</dd></div>
        <div><dt>Enigmi risolti</dt><dd>{result.solvedCount} su {result.totalPuzzles}</dd></div>
        <div><dt>Durata</dt><dd>{fmtTime(Math.floor(result.durationSec))}</dd></div>
        {languageName && <div><dt>Linguaggio</dt><dd>{languageName}</dd></div>}
      </dl>
      <h2>Cosa succede adesso</h2>
      <ul className="gm-list">
        {demo ? (
          <>
            <li>Nessuno ti contatterà per questa prova.</li>
            <li>I dati di questa prova vengono cancellati dopo un giorno.</li>
          </>
        ) : (
          <>
            <li>L'azienda valuta la tua prova e ti contatterà.</li>
            <li>Puoi chiedere all'azienda spiegazioni sul risultato e una revisione fatta da una persona.</li>
            <li>Puoi chiedere in qualsiasi momento la cancellazione dei tuoi dati a {info.companyName}, l'azienda che ti ha invitato; altrimenti vengono cancellati dopo 180 giorni.</li>
          </>
        )}
      </ul>
      <FeedbackForm api={api} token={token} />
      <p className="gm-soft" style={{ marginTop: 24 }}>Puoi chiudere questa pagina.</p>
    </OfficeShell>
  );
}
