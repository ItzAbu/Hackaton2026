import { useState } from "react";
import { copyText } from "../InviteCard";
import { ErrorBox } from "../ui";
import { adminApi, type PendingMessage } from "./api";
import { fDate } from "./fmt";
import { useFetch } from "./useFetch";

const mailto = (m: PendingMessage) =>
  `mailto:${encodeURIComponent(m.to).replace("%40", "@")}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.text ?? "")}`;

/** Messaggi che il sito non ha potuto spedire: l'amministratore li manda dalla sua posta. */
export function PendingMail({ onToast, onChanged }: { onToast: (text: string) => void; onChanged: () => void }) {
  const { data, error, reload } = useFetch("pending-mail", adminApi.pendingMail);
  const [busy, setBusy] = useState(false);

  async function remove(m: PendingMessage) {
    setBusy(true);
    try {
      await adminApi.deletePendingMail(m.id);
      reload();
      onChanged();
      onToast("Messaggio tolto dall'elenco.");
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Errore imprevisto.");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data?.messages.length) return null;
  return (
    <section className="co-stack" aria-labelledby="ad-h-mail">
      <h2 className="co-h2" id="ad-h-mail">Messaggi da mandare</h2>
      <p className="co-caption">
        Il sito non è riuscito a spedirli. Mandali solo all'indirizzo indicato: chi apre il link può entrare nell'account.
        I link per la password e per la conferma dell'email valgono 48 ore; dopo 7 giorni il messaggio si cancella da solo.
      </p>
      <ul className="co-list" aria-label="Messaggi da mandare">
        {data.messages.map((m) => (
          <li key={m.id} className="co-card ad-request">
            <div className="ad-review-head">
              <strong>{m.subject}</strong>
              <time className="co-caption" dateTime={m.createdAt}>{fDate(m.createdAt)}</time>
            </div>
            <p>A: {m.to}</p>
            {m.text === null ? (
              <p className="co-caption">Il testo non si può più leggere: la chiave del server è cambiata.</p>
            ) : (
              <details>
                <summary>Leggi il messaggio</summary>
                <p className="ad-comment">{m.text}</p>
              </details>
            )}
            <div className="ad-actions">
              {m.text !== null && (
                <>
                  <a className="co-btn co-btn-primary" href={mailto(m)}>Apri nella posta</a>
                  <button
                    type="button"
                    className="co-btn co-btn-secondary"
                    onClick={() => void copyText(m.text!).then((ok) => onToast(ok ? "Testo copiato." : "Copia non riuscita: apri il messaggio e copialo a mano."))}
                  >
                    Copia il testo
                  </button>
                </>
              )}
              <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => void remove(m)}>Fatto, togli</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
