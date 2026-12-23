import { useRef, useState } from "react";
import { useToast } from "../ui";
import { adminApi, type AdminCompany } from "./api";

/** Chiusura e riapertura di un'azienda, sempre con una conferma che dice cosa succede. */
export function CompanyStatus({ company: c, onChanged }: { company: AdminCompany; onChanged: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const { closed } = await adminApi.setCompanyClosed(c.id, !c.closed);
      dialog.current?.close();
      toast.show(closed ? `${c.name} è chiusa.` : `${c.name} è di nuovo attiva.`);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="co-card co-stack" aria-labelledby="ad-h-status">
      <h2 className="co-h2" id="ad-h-status">{c.closed ? "Riapri l'azienda" : "Chiudi l'azienda"}</h2>
      {c.demo ? (
        <p>Questa azienda ospita la demo pubblica: non si può chiudere.</p>
      ) : (
        <>
          <p>
            {c.closed
              ? "L'azienda è chiusa: nessuno può entrare nella sua area e gli inviti non iniziati sono fermi."
              : "Blocca l'accesso e gli inviti non iniziati. Non cancella nulla e si può annullare."}
          </p>
          <div>
            <button
              type="button"
              className={`co-btn ${c.closed ? "co-btn-secondary" : "co-btn-danger"}`}
              onClick={() => { setError(null); dialog.current?.showModal(); }}
            >
              {c.closed ? "Riapri azienda" : "Chiudi azienda"}
            </button>
          </div>
        </>
      )}
      {/* close() del browser riporta il fuoco sul pulsante che ha aperto la conferma */}
      <dialog ref={dialog} className="ad-dialog" aria-labelledby="ad-status-title">
        <div className="co-stack">
          <h2 className="co-h2" id="ad-status-title">{c.closed ? "Riaprire" : "Chiudere"} {c.name}?</h2>
          {c.closed ? (
            <ul className="ad-effects">
              <li>Chi la gestisce può entrare di nuovo con la sua password.</li>
              <li>Gli inviti non iniziati e non ancora scaduti tornano giocabili.</li>
            </ul>
          ) : (
            <ul className="ad-effects">
              <li>Chi la gestisce non entra più nell'area aziende e non può invitare. Se è già dentro, viene fuori subito.</li>
              <li>Gli inviti non iniziati non si possono più giocare: il candidato legge che l'azienda non è più attiva.</li>
              <li>Le partite già iniziate possono finire.</li>
              <li>Non si cancella nulla: i dati dei candidati seguono la scadenza normale di 180 giorni.</li>
              <li>Chi la gestisce può eliminare il proprio account.</li>
              <li>Non parte nessuna email: avvisa tu l'azienda. Puoi riaprirla quando vuoi.</li>
            </ul>
          )}
          {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
          <div className="ad-actions">
            <button type="button" className="co-btn co-btn-secondary" onClick={() => dialog.current?.close()} disabled={busy}>Annulla</button>
            <button type="button" className={`co-btn ${c.closed ? "co-btn-primary" : "co-btn-danger"}`} onClick={() => void confirm()} disabled={busy}>
              {c.closed ? "Riapri azienda" : "Chiudi azienda"}
            </button>
          </div>
        </div>
      </dialog>
      {toast.node}
    </section>
  );
}
