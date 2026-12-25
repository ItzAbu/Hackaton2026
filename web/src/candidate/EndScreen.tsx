import { lazy, Suspense, useEffect, useState } from "react";
import { ApiError, type CandidateRequest, type FinishResult, type PlayInfo, type RequestKind } from "../types/api";
import type { GameApi } from "../services";
import { DataRequests } from "../company/candidate/DataRequests";
import { FeedbackForm } from "./FeedbackForm";
import { OfficeShell } from "./OfficeShell";
import { fmtTime } from "./fmtTime";
import { fullscreenSupported } from "./fullscreen";
import { tr } from "../game/text";

// Porta con sé componenti e stili dell'area aziende: si scarica solo a fine demo, e se non arriva la schermata resta com'è
const DemoReport = lazy(() => import("./DemoReport").then((m) => ({ default: m.DemoReport }), () => ({ default: () => null })));

/** Demo pubblica: il server usa sempre questi due nomi (server/src/routes/demo.ts). */
export function isDemo(info: Pick<PlayInfo, "companyName" | "candidateName">): boolean {
  return info.companyName === "SkillEscape" && info.candidateName === "Candidato demo";
}

/** Revisione e cancellazione: si chiedono da qui anche riaprendo il link a prova conclusa. */
export function Requests({ api, token, company, kinds }: { api: GameApi; token: string; company: string; kinds: RequestKind[] }) {
  const [name, setName] = useState(company);
  const [state, setState] = useState<"loading" | "failed" | "none" | CandidateRequest[]>("loading");
  useEffect(() => {
    if (state !== "loading") return;
    let live = true;
    void (async () => {
      try {
        const { requests, companyName } = await api.requests(token);
        if (!live) return;
        if (companyName) setName(companyName);
        setState(requests);
      } catch (e) {
        // server precedente alle richieste, o partita che non c'è più: niente pulsanti che non funzionano
        if (live) setState(e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429 ? "none" : "failed");
      }
    })();
    return () => { live = false; };
  }, [api, token, state]);

  if (state === "none") return null;
  if (state === "loading") return <p role="status" className="gm-soft">{tr("Carico le tue richieste...")}</p>;
  if (state === "failed") {
    return (
      <div role="alert">
        <p className="gm-err">{tr("Le tue richieste non si sono caricate.")}</p>
        <button type="button" className="gm-btn" onClick={() => setState("loading")}>{tr("Riprova")}</button>
      </div>
    );
  }
  return <DataRequests requests={state} kinds={kinds} company={name} btn="gm-btn" send={(kind) => api.request(token, kind)} />;
}

// Mai il punteggio: il candidato vede solo enigmi, stanze e durata. Fa eccezione la demo, che mostra il report dell'azienda.
export function EndScreen({ api, token, info, result, languageName, fullscreenClosed }: {
  api: GameApi; token: string; info: PlayInfo; result: FinishResult; languageName?: string; fullscreenClosed?: boolean;
}) {
  const demo = isDemo(info);
  return (
    <OfficeShell title={tr("Grazie per aver partecipato")} role={info.role?.id}>
      {fullscreenClosed && (
        <p role="status" className="gm-warn">
          {fullscreenSupported()
            ? tr("La prova si è chiusa perché sei rimasto fuori dallo schermo intero.")
            : tr("La prova si è chiusa perché hai lasciato la pagina per più di 30 secondi.")}
        </p>
      )}
      <p className="gm-lead">{demo ? tr("Questa era una prova dimostrativa: nessuna azienda la valuta.") : result.message}</p>
      <dl className="gm-facts">
        <div><dt>{tr("Stanze superate")}</dt><dd>{tr("{0} su {1}", result.roomsSolved, result.roomsTotal)}</dd></div>
        <div><dt>{tr("Enigmi risolti")}</dt><dd>{tr("{0} su {1}", result.solvedCount, result.totalPuzzles)}</dd></div>
        <div><dt>{tr("Durata")}</dt><dd>{fmtTime(Math.floor(result.durationSec))}</dd></div>
        {languageName && <div><dt>{tr("Linguaggio")}</dt><dd>{languageName}</dd></div>}
      </dl>
      {demo && <Suspense fallback={null}><DemoReport api={api} token={token} info={info} /></Suspense>}
      <h2>{tr("Cosa succede adesso")}</h2>
      <ul className="gm-list">
        {demo ? (
          <>
            <li>{tr("Nessuno ti contatterà per questa prova.")}</li>
            <li>{tr("I dati di questa prova vengono cancellati dopo un giorno.")}</li>
          </>
        ) : (
          <>
            <li>{tr("{0} riceve il risultato e decide una persona.", info.companyName)}</li>
            <li>{tr("Puoi chiedere all'azienda spiegazioni sul risultato e una revisione fatta da una persona.")}</li>
            <li>{tr("Puoi chiedere in qualsiasi momento la cancellazione dei tuoi dati a {0}, l'azienda che ti ha invitato; altrimenti vengono cancellati dopo 180 giorni.", info.companyName)}</li>
          </>
        )}
      </ul>
      {!demo && <Requests api={api} token={token} company={info.companyName} kinds={["review", "deletion"]} />}
      {demo && <div className="gm-actions"><button type="button" className="gm-btn gm-primary" onClick={() => location.assign("/guida")}>{tr("Torna alla guida")}</button></div>}
      <FeedbackForm api={api} token={token} />
      <p className="gm-soft" style={{ marginTop: 24 }}>{tr("Puoi chiudere questa pagina.")}</p>
    </OfficeShell>
  );
}
