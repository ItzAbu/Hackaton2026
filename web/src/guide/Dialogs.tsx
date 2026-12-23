// Finestre modali: consenso per un altro sito e conferma di una scrittura.
// <dialog> nativa: focus dentro, Esc e ritorno del focus li fa il browser.
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import type { ConfirmRequest, ConsentRequest } from "../agentic/types";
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

export function AskDialog({ ask }: { ask: Ask }) {
  const t = useT();
  if (ask.kind === "consent")
    return (
      <Modal closing={ask.closing} title={t.consentTitle} no={t.refuse} yes={t.allow} onAnswer={ask.answer}>
        <dl className="gd-facts">
          <dt>{t.site}</dt><dd>{ask.req.origin}</dd>
          {ask.req.network && <><dt>{t.network}</dt><dd>{ask.req.network}</dd></>}
          <dt>{t.purpose}</dt><dd>{t.runtime(ask.req.purpose)}</dd>
        </dl>
        <p className="co-caption">{t.consentInfo}</p>
      </Modal>
    );
  const { action, method, url, args, requestId } = ask.req;
  // Argomenti già controllati dal motore sullo schema dell'azione
  const game = action === "create_game" ? (args as { name: string; role: string; roomIds: string[] }) : null;
  return (
    <Modal
      closing={ask.closing}
      title={game ? t.createGame(game.name, game.roomIds.length) : t.confirmTitle}
      no={t.cancel}
      yes={game ? t.createGameYes : t.confirm}
      onAnswer={ask.answer}
    >
      {game && <p>{t.createGameInfo(t.rooms.role(game.role))}</p>}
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
