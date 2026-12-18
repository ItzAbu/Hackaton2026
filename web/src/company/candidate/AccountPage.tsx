import { useState } from "react";
import { clearAllTokens } from "../access";
import { navigate } from "../router";
import { candidateApi, type Account } from "./api";
import { usePageTitle } from "./title";

export function AccountPage({ account }: { account: Account }) {
  usePageTitle("Account · Area utente");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await candidateApi.deleteMe();
      clearAllTokens();
      navigate("/login", true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore imprevisto.");
      setBusy(false);
    }
  }

  return (
    <div className="cp-stack cp-narrow-page">
      <h1 className="cp-h1">Il tuo account</h1>

      <section className="cp-card" aria-labelledby="cp-data-h">
        <h2 id="cp-data-h" className="cp-h2">Dati dell'account</h2>
        <dl className="cp-dl">
          <dt>Nome</dt>
          <dd>{account.name}</dd>
          <dt>Email</dt>
          <dd>{account.email}</dd>
          <dt>Verifica email</dt>
          <dd>{account.emailVerified ? "Verificata" : "Non ancora verificata"}</dd>
          <dt>Creato il</dt>
          <dd>{new Date(account.createdAt).toLocaleDateString("it-IT", { day: "2-digit", month: "long", year: "numeric" })}</dd>
        </dl>
      </section>

      <section className="cp-card" aria-labelledby="cp-see-h">
        <h2 id="cp-see-h" className="cp-h2">Cosa vede l'azienda e cosa no</h2>
        <ul className="cp-list">
          <li>L'azienda che ti invita vede i risultati della tua prova, compresi i punteggi.</li>
          <li>Nel portale tu non vedi punteggi: sono riservati all'azienda.</li>
          <li>L'azienda non vede il tuo account né le recensioni che scrivi sul servizio.</li>
          <li>Avere un account è facoltativo: puoi sempre giocare dal link ricevuto.</li>
        </ul>
      </section>

      <section className="cp-card" aria-labelledby="cp-del-h">
        <h2 id="cp-del-h" className="cp-h2">Elimina account</h2>
        <p className="cp-muted">
          Cancelliamo il tuo account e la tua recensione. Gli inviti restano all'azienda che li ha mandati, ma
          vengono scollegati da te.
        </p>
        {!confirming ? (
          <div>
            <button type="button" className="co-btn co-btn-danger" onClick={() => setConfirming(true)}>
              Elimina account
            </button>
          </div>
        ) : (
          <div className="cp-confirm" role="alertdialog" aria-labelledby="cp-del-q">
            <p id="cp-del-q"><strong>Vuoi davvero eliminare l'account?</strong> L'operazione non si può annullare.</p>
            {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
            <div className="cp-row">
              <button type="button" className="co-btn co-btn-danger" onClick={remove} disabled={busy}>
                {busy ? "Elimino..." : "Sì, elimina"}
              </button>
              <button type="button" className="co-btn co-btn-secondary" onClick={() => setConfirming(false)} disabled={busy}>
                Annulla
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
