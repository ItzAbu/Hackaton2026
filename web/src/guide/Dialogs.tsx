// Finestre modali: consenso per un altro sito, conferma di una scrittura e la sua ricevuta.
// <dialog> nativa: focus dentro, Esc e ritorno del focus li fa il browser.
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import type { ConfirmRequest, ConsentRequest, TraceEvent } from "../agentic/types";
import { useT } from "./i18n";

/** closing: ha già risposto, resta CLOSE_MS per uscire dallo schermo */
export type Ask = { id: number; closing?: boolean; answer: (ok: boolean) => void } &
  ({ kind: "consent"; req: ConsentRequest } | { kind: "confirm"; req: ConfirmRequest });

/** Poco più dell'uscita in guide.css */
export const CLOSE_MS = 200;

function Modal({ title, no, yes, closing, onAnswer, children }: {
  title: string;
  closing?: boolean;
  no: string;
  yes: string;
  onAnswer: (ok: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  // Layout effect: alla rimozione close() gira con la finestra ancora nel documento
  useLayoutEffect(() => {
    if (closing) return;
    const d = ref.current;
    d?.showModal();
    // Il testo da leggere può scorrere e prenderebbe il focus: va sul pulsante che non fa nulla
    d?.querySelector<HTMLButtonElement>(".gd-actions button")?.focus();
    return () => d?.close();
  }, [closing]);
  // Chiusa prima di rispondere: così il browser riporta il focus dov'era
  const reply = (ok: boolean) => {
    ref.current?.close();
    onAnswer(ok);
  };
  return (
    <dialog
      ref={ref}
      className="gd-dialog"
      aria-labelledby={heading}
      onCancel={(e) => { e.preventDefault(); reply(false); }}
      // Chrome chiude comunque al secondo Esc; se è ancora aperta è il doppio montaggio di StrictMode
      onClose={(e) => { if (!e.currentTarget.open) onAnswer(false); }}
    >
      <h2 id={heading}>{title}</h2>
      {children}
      {/* Il primo pulsante riceve il focus: è quello che non fa nulla */}
      <div className="gd-actions">
        <button type="button" className="co-btn" onClick={() => reply(false)}>{no}</button>
        <button type="button" className="co-btn co-btn-primary" onClick={() => reply(true)}>{yes}</button>
      </div>
    </dialog>
  );
}

/** roleTitle e practiceMinutes: nome del ruolo e durata delle sue stanze di prova, letti dal server */
export function AskDialog({ ask, roleTitle = (id) => id, practiceMinutes }: {
  ask: Ask;
  roleTitle?(id: string): string;
  practiceMinutes?(id: string): number | undefined;
}) {
  const t = useT();
  if (ask.kind === "consent")
    return (
      <Modal closing={ask.closing} title={t.consentTitle} no={t.refuse} yes={t.allow} onAnswer={ask.answer}>
        <dl className="gd-facts">
          <dt>{t.site}</dt><dd>{ask.req.origin}</dd>
          {ask.req.network && <><dt>{t.network}</dt><dd>{ask.req.network}</dd></>}
          <dt>{t.purpose}</dt><dd>{t.runtime(ask.req.purpose)}</dd>
        </dl>
        {ask.req.request ? (
          <>
            <p>{t.willSend}</p>
            <blockquote className="gd-pre gd-quote" tabIndex={0}>«{ask.req.request}»</blockquote>
          </>
        ) : <p>{t.noTextYet}</p>}
        <p className="co-caption">{t.consentInfo}</p>
      </Modal>
    );
  const { action, method, url, args, requestId } = ask.req;
  // Argomenti già controllati dal motore sullo schema dell'azione
  const game = action === "create_game" ? (args as { name: string; role: string; roomIds: string[] }) : null;
  const practice = action === "start_practice" ? (args as { role: string }) : null;
  return (
    <Modal
      closing={ask.closing}
      title={game ? t.createGame(game.name, game.roomIds.length) : practice ? t.startPractice(roleTitle(practice.role)) : t.confirmTitle}
      no={t.cancel}
      yes={game ? t.createGameYes : practice ? t.startPracticeYes : t.confirm}
      onAnswer={ask.answer}
    >
      {game && <p>{t.createGameInfo(roleTitle(game.role))}</p>}
      {practice && <ul className="gd-facts-list">{t.startPracticeInfo(practiceMinutes?.(practice.role)).map((line) => <li key={line}>{line}</li>)}</ul>}
      <details>
        <summary>{t.technical}</summary>
        <dl className="gd-facts">
          <dt>{t.action}</dt><dd>{action}</dd>
          <dt>{t.destination}</dt><dd>{method} {url}</dd>
          <dt>{t.requestId}</dt><dd>{requestId}</dd>
        </dl>
        <p>{t.dataSent}</p>
        <pre className="gd-pre" tabIndex={0}>{JSON.stringify(args, null, 2)}</pre>
      </details>
    </Modal>
  );
}

export type ReceiptEvent = Extract<TraceEvent, { type: "receipt" }>;

/** Cosa ha fatto l'azione, a parole; i dati esatti restano sotto. link: l'ingresso nella partita di prova, che la ricevuta non contiene */
export function Receipt({ event: { action, requestId, receipt }, link }: { event: ReceiptEvent; link?: string }) {
  const t = useT();
  const enter = useRef<HTMLAnchorElement>(null);
  useEffect(() => enter.current?.focus(), []);
  const made = receipt as { id?: unknown; name?: unknown } | null;
  const game = action === "create_game" && typeof made?.name === "string" && typeof made.id === "string" ? { name: made.name, id: made.id } : null;
  return (
    <div className="co-alert co-alert-ok gd-receipt">
      <p><b>{game ? t.gameCreated(game.name) : action === "start_practice" ? t.practiceReady : t.receiptOf(action)}</b></p>
      {game && <p>{t.gameWhere}</p>}
      {link && (
        <>
          <a ref={enter} className="co-btn co-btn-primary" href={link} target="_blank" rel="noopener noreferrer">{t.enterRooms}</a>
          <p>{t.enterInfo}</p>
        </>
      )}
      <details>
        <summary>{t.technical}</summary>
        <dl className="gd-facts">
          {game && <><dt>{t.gameId}</dt><dd>{game.id}</dd></>}
          <dt>{t.requestId}</dt><dd>{requestId}</dd>
        </dl>
        <pre className="gd-pre" tabIndex={0}>{JSON.stringify(receipt, null, 2)}</pre>
      </details>
    </div>
  );
}
