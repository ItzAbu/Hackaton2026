// Team dell'azienda: chi c'è, inviti in attesa, ruoli. Lo gestisce solo il titolare, gli altri lo leggono.
import { useState, type FormEvent } from "react";
import { useFetch } from "./admin/useFetch";
import { api } from "./api";
import { dateTime } from "./format";
import { copyText } from "./InviteCard";
import { INVITED_ROLES, TEAM_ROLE, useAccess, type InvitedRole } from "./team";
import type { TeamInvite, TeamMember } from "./types";
import { ErrorBox, Loader, relDate, showOnMount } from "./ui";

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Errore imprevisto.");

/** Il link si vede solo adesso: il server ne tiene soltanto l'impronta. */
function InviteLink({ invite }: { invite: TeamInvite }) {
  const [status, setStatus] = useState("");
  const { member, inviteUrl, emailSent } = invite;
  return (
    <div className="co-invite co-alert co-alert-ok" tabIndex={-1} ref={showOnMount} role="group" aria-label={`Link d'invito per ${member.email}`}>
      <p>
        <strong>Invito pronto per {member.email}.</strong>{" "}
        {emailSent ? "Gli abbiamo mandato un'email con il link." : "L'invio automatico non è attivo: il messaggio è passato all'amministratore. Per fare prima copia il link e mandalo tu."}
        {" "}Il link si vede solo adesso, vale 7 giorni e una volta sola. Per entrare serve un account con quell'indirizzo.
      </p>
      <label className="co-field co-top">
        <span>Link d'invito al team</span>
        <input type="text" readOnly value={inviteUrl} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <div className="co-actions">
        <button type="button" className="co-btn co-btn-secondary" onClick={() => void copyText(inviteUrl).then((ok) => setStatus(ok ? "Link copiato negli appunti." : "Copia non riuscita: seleziona il link e copialo a mano."))}>Copia link</button>
      </div>
      <p role="status">{status}</p>
    </div>
  );
}

function InviteForm({ onInvited }: { onInvited: (i: TeamInvite) => void }) {
  const [email, setEmail] = useState("");
  // il ruolo lo sceglie il titolare: nessuno è già selezionato
  const [role, setRole] = useState<InvitedRole | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function invite(e: FormEvent) {
    e.preventDefault();
    if (!role) return setError("Scegli che cosa può fare.");
    setSending(true);
    setError(null);
    try {
      onInvited(await api.inviteMember(email.trim(), role));
      setEmail("");
      setRole(null);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="co-card" aria-labelledby="co-h-invite">
      <h2 className="co-h2" id="co-h-invite">Invita un collega</h2>
      <form className="co-form" onSubmit={(e) => void invite(e)}>
        <label className="co-field">
          <span>Email</span>
          <input type="email" required maxLength={254} autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <fieldset className="co-choices co-choices-text">
          <legend>Che cosa può fare</legend>
          {INVITED_ROLES.map((r) => (
            <label key={r} className="co-choice">
              <input type="radio" name="co-team-role" required checked={role === r} onChange={() => setRole(r)} />
              <span><strong>{TEAM_ROLE[r].label}</strong><span className="co-caption co-block">{TEAM_ROLE[r].can}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="co-actions">
          <button type="submit" className="co-btn co-btn-primary" disabled={sending}>{sending ? "Invito..." : "Invita nel team"}</button>
        </div>
        {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
      </form>
    </section>
  );
}

const other = (r: InvitedRole): InvitedRole => (r === "viewer" ? "recruiter" : "viewer");

export function TeamPage() {
  const { own, email: me } = useAccess();
  const { data, error, reload } = useFetch("team", api.members);
  const [openedAt] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [status, setStatus] = useState({ text: "", n: 0 });
  const [created, setCreated] = useState<TeamInvite | null>(null);

  async function act(action: () => Promise<string | null>) {
    setBusy(true);
    setActionError(null);
    try {
      const text = await action();
      setStatus((s) => ({ text: text ?? "", n: s.n + 1 }));
      reload();
    } catch (e) {
      setActionError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const changeRole = (m: TeamMember) => act(async () => {
    const { member } = await api.setMemberRole(m.id, other(m.role));
    return `${member.email}: ora il ruolo è «${TEAM_ROLE[member.role].label.toLowerCase()}».`;
  });
  const renew = (m: TeamMember) => act(async () => {
    setCreated(await api.renewMember(m.id));
    return null;
  });
  function remove(m: TeamMember) {
    const ask = m.status === "active"
      ? `Togliere ${m.email} dal team? Perde subito l'accesso. Le decisioni che ha registrato restano, con la sua email.`
      : `Annullare l'invito di ${m.email}? Il link non funzionerà più.`;
    if (!window.confirm(ask)) return;
    void act(async () => {
      await api.removeMember(m.id);
      setCreated((c) => (c?.member.id === m.id ? null : c));
      return m.status === "active" ? `${m.email} non è più nel team.` : `Invito di ${m.email} annullato.`;
    });
  }

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loader />;
  const active = data.members.filter((m) => m.status === "active");
  const invited = data.members.filter((m) => m.status === "invited");
  const expired = (m: TeamMember) => !!m.inviteExpiresAt && Date.parse(m.inviteExpiresAt) <= openedAt;

  const roleButton = (m: TeamMember) => (
    <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => void changeRole(m)}>
      Passa a «{TEAM_ROLE[other(m.role)].label.toLowerCase()}»<span className="co-sr"> per {m.email}</span>
    </button>
  );

  return (
    <div className="co-stack">
      <p className="co-lead">Ogni collega entra con il suo account e la sua password. {own ? "Tu decidi che cosa può fare e puoi toglierlo quando vuoi." : "Lo gestisce solo il titolare dell'azienda."}</p>
      {own && <InviteForm onInvited={(i) => { setCreated(i); setStatus({ text: "", n: 0 }); setActionError(null); reload(); }} />}
      {created && <InviteLink key={created.inviteUrl} invite={created} />}
      {status.text && <p key={status.n} role="status" tabIndex={-1} ref={showOnMount} className="co-saved">{status.text}</p>}
      {actionError && <p className="co-alert co-alert-err" role="alert">{actionError}</p>}
      {error && <p className="co-alert co-alert-err" role="alert">Elenco non aggiornato: {error}</p>}

      <section className="co-card" aria-labelledby="co-h-members">
        <h2 className="co-h2" id="co-h-members">Persone nel team</h2>
        <ul className="co-list">
          {own && me && (
            <li className="co-list-row">
              <span className="co-request"><strong>{me}</strong> (tu)<span className="co-caption co-block">{TEAM_ROLE.owner.label}. {TEAM_ROLE.owner.can}</span></span>
            </li>
          )}
          {active.map((m) => (
            <li key={m.id} className="co-list-row">
              <span className="co-request">
                <strong>{m.email}</strong>{m.email === me && " (tu)"}
                <span className="co-caption co-block">{TEAM_ROLE[m.role].label}, nel team dal {relDate(m.joinedAt)}. {TEAM_ROLE[m.role].can}</span>
              </span>
              {own && (
                <span className="co-actions">
                  {roleButton(m)}
                  <button type="button" className="co-btn co-btn-danger" disabled={busy} onClick={() => remove(m)}>Togli dal team<span className="co-sr"> {m.email}</span></button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {own && active.length === 0 && <p className="co-muted">Per ora ci sei solo tu.</p>}
        {!own && <p className="co-caption">Per lasciare il team apri <a href="/candidate/account">il tuo account</a>.</p>}
      </section>

      {invited.length > 0 && (
        <section className="co-card" aria-labelledby="co-h-pending">
          <h2 className="co-h2" id="co-h-pending">Inviti in attesa</h2>
          <ul className="co-list">
            {invited.map((m) => (
              <li key={m.id} className="co-list-row">
                <span className="co-request">
                  <strong>{m.email}</strong>
                  <span className="co-caption co-block">{TEAM_ROLE[m.role].label}. {expired(m) ? `Invito scaduto il ${dateTime(m.inviteExpiresAt)}` : `Il link scade il ${dateTime(m.inviteExpiresAt)}`}.</span>
                </span>
                {own && (
                  <span className="co-actions">
                    <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => void renew(m)}>Crea un link nuovo<span className="co-sr"> per {m.email}</span></button>
                    {roleButton(m)}
                    <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => remove(m)}>Annulla invito<span className="co-sr"> di {m.email}</span></button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
