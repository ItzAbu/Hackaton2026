// Finestre modali: consenso per un altro sito e conferma di una scrittura.
// <dialog> nativa: focus dentro, Esc e ritorno del focus li fa il browser.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { ConfirmRequest, ConsentRequest } from "../agentic/types";

export type Ask =
  | { id: number; kind: "consent"; req: ConsentRequest; answer: (ok: boolean) => void }
  | { id: number; kind: "confirm"; req: ConfirmRequest; answer: (ok: boolean) => void };

function Modal({ title, no, yes, onAnswer, children }: {
  title: string;
  no: string;
  yes: string;
  onAnswer: (ok: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Layout effect: alla rimozione close() gira con la finestra ancora nel documento
  useLayoutEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  // Chiusa prima di rispondere: così il browser riporta il focus dov'era
  const reply = (ok: boolean) => {
    ref.current?.close();
    onAnswer(ok);
  };
  return (
    <dialog
      ref={ref}
      className="gd-dialog"
      aria-labelledby="gd-dialog-title"
      onCancel={(e) => { e.preventDefault(); reply(false); }}
      // Chrome chiude comunque al secondo Esc; se è ancora aperta è il doppio montaggio di StrictMode
      onClose={(e) => { if (!e.currentTarget.open) onAnswer(false); }}
    >
      <h2 id="gd-dialog-title">{title}</h2>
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
  if (ask.kind === "consent")
    return (
      <Modal title="Contattare un altro sito?" no="Rifiuta" yes="Consenti per questa sessione" onAnswer={ask.answer}>
        <dl className="gd-facts">
          <dt>Sito</dt><dd>{ask.req.origin}</dd>
          {ask.req.network && <><dt>Rete</dt><dd>{ask.req.network}</dd></>}
          <dt>Scopo</dt><dd>{ask.req.purpose}</dd>
        </dl>
        <p className="co-caption">Il sito vedrà ciò che la guida gli invia. La tua chiave e i tuoi dati privati non gli vengono mandati.</p>
      </Modal>
    );
  return (
    <Modal title="Confermi questa azione?" no="Annulla" yes="Conferma" onAnswer={ask.answer}>
      <dl className="gd-facts">
        <dt>Azione</dt><dd>{ask.req.action}</dd>
        <dt>Destinazione</dt><dd>{ask.req.method} {ask.req.url}</dd>
        <dt>Identificativo</dt><dd>{ask.req.requestId}</dd>
      </dl>
      <p>Dati che verranno inviati:</p>
      <pre className="gd-pre" tabIndex={0}>{JSON.stringify(ask.req.args, null, 2)}</pre>
    </Modal>
  );
}
