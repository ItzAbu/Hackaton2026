import { useEffect, useState } from "react";
import { clearAllTokens } from "../access";
import { Link, navigate } from "../router";
import { Loader } from "../ui";
import { candidateApi, type Account, type CompanyInfo } from "./api";
import { COMPANY_CLOSED } from "./CompanyPage";
import { OpenCompanyButton } from "./OpenCompanyButton";
import { TeamCard } from "./TeamCard";
import { usePageTitle } from "./title";

/** info null = stato non caricato: la pagina dell'azienda lo richiede da sé e mostra l'errore. */
function CompanySection({ info, onLeft }: { info: CompanyInfo | null; onLeft: () => void }) {
  const company = info?.company;
  if (info?.team) return <TeamCard team={info.team} onLeft={onLeft} />;
  if (company) {
    return (
      <section className="cp-card" aria-labelledby="cp-co-h">
        <h2 id="cp-co-h" className="cp-h2">{company.closed ? `${company.name} è chiusa` : company.name}</h2>
        {company.closed ? <p className="cp-muted">{COMPANY_CLOSED}</p> : <OpenCompanyButton />}
      </section>
    );
  }
  const request = info?.request;
  return (
    <section className="cp-card" aria-labelledby="cp-co-h">
      <h2 id="cp-co-h" className="cp-h2">La tua azienda</h2>
      <p className="cp-muted">
        {request?.status === "pending"
          ? `La richiesta per ${request.companyName} è in attesa: riceverai un'email con l'esito.`
          : request?.status === "rejected"
            ? `La richiesta per ${request.companyName} non è stata approvata.`
            : "Con lo stesso account puoi invitare candidati e vedere i loro risultati."}
      </p>
      <div>
        <Link to="/candidate/company" className="co-btn co-btn-secondary">
          {request ? "Vedi la richiesta" : info ? "Registra la tua azienda" : "Apri la pagina dell'azienda"}
        </Link>
      </div>
    </section>
  );
}

export function AccountPage({ account }: { account: Account }) {
  usePageTitle("Account · Area utente");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // undefined = in caricamento, null = non caricato
  const [info, setInfo] = useState<CompanyInfo | null | undefined>(undefined);
  const company = info?.company;

  useEffect(() => {
    let alive = true;
    candidateApi
      .company()
      .then((r) => alive && setInfo(r))
      .catch(() => alive && setInfo(null));
    return () => {
      alive = false;
    };
  }, []);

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

      {info === undefined ? <Loader label="Caricamento azienda" /> : <CompanySection info={info} onLeft={() => setInfo((i) => i && { ...i, team: null })} />}

      <section className="cp-card" aria-labelledby="cp-rev-h">
        <h2 id="cp-rev-h" className="cp-h2">Recensione</h2>
        <p className="cp-muted">Dopo una prova puoi dire com'è andata con il servizio. L'azienda non la vede.</p>
        <div>
          <Link to="/candidate/review" className="co-btn co-btn-secondary">Apri la recensione</Link>
        </div>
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
          vengono scollegati da te.{info?.team && <> Esci anche dal team di {info.team.companyName}.</>}
          {company?.closed && <> Di {company.name} restano al gestore della piattaforma nome, email di accesso e dati delle prove.</>}
        </p>
        {company && !company.closed ? (
          <p className="cp-note">
            Il tuo account gestisce {company.name}. Per eliminarlo chiedi prima al gestore della piattaforma di chiudere l'azienda.
          </p>
        ) : !confirming ? (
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
