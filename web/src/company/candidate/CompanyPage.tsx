import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Loader } from "../ui";
import { Link } from "../router";
import { ApiError, candidateApi, type CompanyInfo, type CompanyRequest } from "./api";
import { OpenCompanyButton } from "./OpenCompanyButton";
import { TeamCard } from "./TeamCard";
import { usePageTitle } from "./title";

export const COMPANY_CLOSED =
  "L'area aziende non si apre più e gli inviti non iniziati sono fermi. I dati dei candidati seguono la scadenza normale di 180 giorni. Può riaprirla solo il gestore della piattaforma.";

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "short", year: "numeric" });
}

function isValidUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function submitError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429) return "Hai inviato troppe richieste oggi: riprova domani.";
    if (err.status === 400) return err.message || "Controlla i dati inseriti.";
    return err.message;
  }
  return "Errore imprevisto.";
}

function RequestSummary({ r }: { r: CompanyRequest }) {
  return (
    <dl className="cp-stack">
      <div><dt className="cp-caption">Azienda</dt><dd>{r.companyName}</dd></div>
      {r.vatNumber && <div><dt className="cp-caption">Partita IVA</dt><dd>{r.vatNumber}</dd></div>}
      {r.website && <div><dt className="cp-caption">Sito web</dt><dd>{r.website}</dd></div>}
      {r.contactRole && <div><dt className="cp-caption">Il tuo ruolo</dt><dd>{r.contactRole}</dd></div>}
      {r.message && <div><dt className="cp-caption">Messaggio</dt><dd>{r.message}</dd></div>}
      <div><dt className="cp-caption">Inviata il</dt><dd>{fmtDate(r.createdAt)}</dd></div>
    </dl>
  );
}

function RequestForm({ onDone }: { onDone: () => void }) {
  const [companyName, setCompanyName] = useState("");
  const [vatNumber, setVatNumber] = useState("");
  const [website, setWebsite] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const name = companyName.trim();
    const site = website.trim();
    if (name.length < 2) return setError("Il nome dell'azienda deve avere almeno 2 caratteri.");
    if (site && !isValidUrl(site)) return setError("Il sito web deve essere un indirizzo valido, per esempio https://esempio.it.");
    setBusy(true);
    try {
      await candidateApi.requestCompany({
        companyName: name,
        ...(vatNumber.trim() && { vatNumber: vatNumber.trim() }),
        ...(site && { website: site }),
        ...(contactRole.trim() && { contactRole: contactRole.trim() }),
        ...(message.trim() && { message: message.trim() }),
      });
      onDone();
    } catch (err) {
      setError(submitError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="co-form">
      <label className="co-field">
        <span>Nome dell'azienda</span>
        <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required minLength={2} maxLength={120} autoComplete="organization" />
      </label>
      <label className="co-field">
        <span>Partita IVA (facoltativa)</span>
        <input value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} maxLength={20} />
      </label>
      <label className="co-field">
        <span>Sito web (facoltativo)</span>
        <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={200} placeholder="https://" inputMode="url" />
      </label>
      <label className="co-field">
        <span>Il tuo ruolo in azienda (facoltativo)</span>
        <input value={contactRole} onChange={(e) => setContactRole(e.target.value)} maxLength={80} autoComplete="organization-title" />
      </label>
      <label className="co-field">
        <span>Messaggio (facoltativo)</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={4} />
      </label>
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
      <button type="submit" className="co-btn co-btn-primary" disabled={busy}>
        {busy ? "Invio..." : "Invia la richiesta"}
      </button>
    </form>
  );
}

export function CompanyPage() {
  usePageTitle("La tua azienda · Area utente");
  const [info, setInfo] = useState<CompanyInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resubmit, setResubmit] = useState(false);

  const load = useCallback(() => {
    candidateApi
      .company()
      .then((r) => {
        setLoadError(null);
        setResubmit(false);
        setInfo(r);
      })
      .catch((err: unknown) => setLoadError(err instanceof Error ? err.message : "Errore imprevisto."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loadError) {
    return (
      <div className="co-alert co-alert-err" role="alert">
        {loadError}{" "}
        <button type="button" className="co-btn co-btn-secondary" onClick={load}>Riprova</button>
      </div>
    );
  }
  if (!info) return <Loader />;

  const { request, company, team } = info;
  const approved = !!company || request?.status === "approved";

  return (
    <div className="cp-stack">
      <div>
        <h1 className="cp-h1">La tua azienda</h1>
        {!company?.closed && !team && <p className="cp-lead">Usa lo stesso account per invitare candidati e vedere i loro risultati.</p>}
        <p><Link to="/candidate/account" className="cp-back">Torna all'account</Link></p>
      </div>

      {company?.closed && (
        <section className="cp-card" aria-labelledby="cp-co-h">
          <h2 id="cp-co-h" className="cp-h2">{company.name} è chiusa</h2>
          <p className="cp-muted">{COMPANY_CLOSED}</p>
        </section>
      )}

      {approved && !company?.closed && (
        <section className="cp-card cp-stack" aria-labelledby="cp-co-h">
          <h2 id="cp-co-h" className="cp-h2">{company ? company.name : request?.companyName}</h2>
          <p className="cp-muted">La tua azienda è attiva: puoi aprire l'area aziende con questo account.</p>
          <OpenCompanyButton />
        </section>
      )}

      {team && <TeamCard team={team} onLeft={load} />}

      {!approved && !team && request?.status === "pending" && (
        <section className="cp-card cp-stack" aria-labelledby="cp-co-h">
          <h2 id="cp-co-h" className="cp-h2">In attesa di approvazione</h2>
          <p className="cp-muted">
            Il gestore della piattaforma sta verificando la tua richiesta. Riceverai un'email con l'esito.
          </p>
          <RequestSummary r={request} />
        </section>
      )}

      {!approved && !team && request?.status === "rejected" && (
        <section className="cp-card cp-stack" aria-labelledby="cp-co-h">
          <h2 id="cp-co-h" className="cp-h2">Richiesta non approvata</h2>
          <p className="cp-muted">
            La richiesta per «{request.companyName}» non è stata approvata
            {request.reviewedAt && <> il {fmtDate(request.reviewedAt)}</>}.
          </p>
          {request.adminNote && (
            <p className="co-alert co-alert-err"><strong>Nota del gestore:</strong> {request.adminNote}</p>
          )}
          {!resubmit && (
            <div>
              <button type="button" className="co-btn co-btn-primary" onClick={() => setResubmit(true)}>
                Invia una nuova richiesta
              </button>
            </div>
          )}
        </section>
      )}

      {!approved && !team && (!request || (request.status === "rejected" && resubmit)) && (
        <section className="cp-card cp-stack" aria-labelledby="cp-form-h">
          <h2 id="cp-form-h" className="cp-h2">Chiedi l'accesso per la tua azienda</h2>
          <p className="cp-muted">
            Con l'area aziende puoi invitare i candidati alle prove, seguire i loro risultati e confrontarli.
            La richiesta viene verificata dal gestore della piattaforma: quando avrà deciso riceverai un'email con l'esito.
          </p>
          <RequestForm onDone={load} />
        </section>
      )}
    </div>
  );
}
