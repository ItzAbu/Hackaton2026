import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Loader } from "../ui";
import { PRODUCT_NAME } from "../brand";
import { Icon } from "../icons";
import { ApiError, candidateApi, type Account, type Invite, type InviteStatus } from "./api";
import { DataRequests } from "./DataRequests";
import { usePageTitle } from "./title";
import type { RequestKind } from "../../types/api";

const STATUS: Record<InviteStatus, { label: string; cls: string }> = {
  invited: { label: "Da iniziare", cls: "cp-st-invited" },
  consented: { label: "Consenso dato", cls: "cp-st-consented" },
  in_progress: { label: "In corso", cls: "cp-st-progress" },
  completed: { label: "Concluso", cls: "cp-st-done" },
  expired: { label: "Scaduto", cls: "cp-st-expired" },
  company_closed: { label: "Non più giocabile", cls: "cp-st-expired" },
};

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "short", year: "numeric" });
}

function expiryText(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "Scaduto";
  const days = Math.ceil(ms / 86_400_000);
  if (days <= 1) return "Scade oggi o domani";
  return `Scade tra ${days} giorni`;
}

/** Serve il consenso già dato; la revisione solo a prova conclusa. */
const ASKABLE: Partial<Record<InviteStatus, RequestKind[]>> = { consented: ["deletion"], in_progress: ["deletion"], completed: ["review", "deletion"] };

export function InviteRow({ invite }: { invite: Invite }) {
  // "expired" con una data di fine = prova giocata fino allo scadere del tempo: per chi ha giocato è conclusa
  const status = invite.status === "expired" && invite.finishedAt ? "completed" : invite.status;
  const st = STATUS[status] ?? { label: status, cls: "" };
  // un server precedente alle richieste non manda il campo: si scrive all'azienda, come prima
  const { requests } = invite;
  const kinds = (["review", "deletion"] as const).filter((k) => ASKABLE[status]?.includes(k) || requests?.some((r) => r.kind === k && r.status === "open"));
  const waiting = status === "invited" || status === "consented";
  return (
    <li className="cp-invite">
      <div className="cp-invite-main">
        <p className="cp-invite-company">{invite.companyName}</p>
        <p className="cp-invite-room">{invite.roomTitle}</p>
        <p className="cp-caption">
          Invitato il {fmtDate(invite.invitedAt)}
          {waiting && <> · {expiryText(invite.expiresAt)}</>}
          {status === "company_closed" && <> · L'azienda non è più attiva su {PRODUCT_NAME}: questa prova non si può più iniziare</>}
          {status === "in_progress" && <> · Il tempo sta scorrendo: riprendi ora</>}
          {invite.finishedAt && <> · Concluso il {fmtDate(invite.finishedAt)}</>}
        </p>
        {status === "completed" && (
          <p className="cp-caption">{invite.companyName} riceve il risultato e decide una persona. {requests ? "Per spiegazioni" : "Per spiegazioni, revisione o cancellazione"} scrivi a chi ti ha mandato l'invito.</p>
        )}
        {requests && kinds.length > 0 && (
          <DataRequests requests={requests} kinds={kinds} company={invite.companyName} btn="co-btn co-btn-secondary" send={(kind) => candidateApi.requestFor(invite.id, kind)} />
        )}
      </div>
      <div className="cp-invite-side">
        <span className={`cp-badge ${st.cls}`}>{st.label}</span>
        {invite.playUrl && (
          // Link normale (non navigate): /play è un'altra app.
          <a href={invite.playUrl} className="co-btn co-btn-primary">
            {invite.status === "in_progress" ? "Riprendi" : "Gioca"}
          </a>
        )}
      </div>
    </li>
  );
}

function claimError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 404) return "Non riconosciamo questo link. Controlla di averlo copiato per intero.";
    if (err.status === 409) return "Questo invito è già collegato a un altro account.";
    if (err.status === 410) return "Questo invito non esiste più: l'azienda lo ha cancellato.";
    if (err.status === 429) return "Troppi tentativi: riprova tra un minuto.";
    return err.message;
  }
  return "Errore imprevisto.";
}

export function InboxPage({ account }: { account: Account }) {
  usePageTitle("I tuoi inviti · Area utente");
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [verified, setVerified] = useState(account.emailVerified);
  const [resendMsg, setResendMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [resending, setResending] = useState(false);
  const [link, setLink] = useState("");
  const [claimMsg, setClaimMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(() => {
    candidateApi
      .invites()
      .then((r) => {
        setLoadError(null);
        setInvites(r.invites);
      })
      .catch((err: unknown) => setLoadError(err instanceof Error ? err.message : "Errore imprevisto."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // L'email può essere stata verificata da un'altra scheda: ricontrolla al ritorno sulla pagina.
  useEffect(() => {
    if (verified) return;
    const on = () => {
      if (document.visibilityState !== "visible") return;
      candidateApi
        .me()
        .then((r) => {
          if (r.account.emailVerified) {
            setVerified(true);
            load();
          }
        })
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [verified, load]);

  async function resend() {
    setResending(true);
    setResendMsg(null);
    try {
      const r = await candidateApi.resend();
      setResendMsg(
        r.emailSent
          ? { ok: true, text: "Email inviata: controlla la posta (anche lo spam)." }
          : { ok: false, text: "L'invio automatico delle email non è attivo: la richiesta è arrivata a chi gestisce il sito, che ti manderà il link per email." },
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setVerified(true);
        return;
      }
      setResendMsg({
        ok: false,
        text: err instanceof ApiError && err.status === 429 ? "Hai chiesto troppe email: riprova tra un'ora." : err instanceof Error ? err.message : "Errore imprevisto.",
      });
    } finally {
      setResending(false);
    }
  }

  async function claim(e: FormEvent) {
    e.preventDefault();
    setClaiming(true);
    setClaimMsg(null);
    try {
      await candidateApi.claim(link.trim());
      setLink("");
      setClaimMsg({ ok: true, text: "Invito aggiunto alla tua inbox." });
      load();
    } catch (err) {
      setClaimMsg({ ok: false, text: claimError(err) });
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="cp-stack">
      <div>
        <h1 className="cp-h1">I tuoi inviti</h1>
        <p className="cp-lead">Le prove che le aziende ti hanno mandato, tutte in un posto.</p>
      </div>

      {!verified && (
        <div className="cp-banner" role="region" aria-label="Email da verificare">
          <Icon name="info" size={20} />
          <div className="cp-banner-body">
            <p>
              <strong>Verifica la tua email ({account.email}).</strong> Finché non lo fai, nell'inbox compaiono solo
              gli inviti che aggiungi con un link o un QR.
            </p>
            <button type="button" className="co-btn co-btn-secondary" onClick={resend} disabled={resending}>
              {resending ? "Invio..." : "Rimanda email di verifica"}
            </button>
            {resendMsg && (
              <p className={resendMsg.ok ? "cp-ok" : "cp-err"} role="status">{resendMsg.text}</p>
            )}
          </div>
        </div>
      )}

      {loadError && (
        <div className="co-alert co-alert-err" role="alert">
          {loadError}{" "}
          <button type="button" className="co-btn co-btn-secondary" onClick={load}>Riprova</button>
        </div>
      )}

      {!invites && !loadError && <Loader label="Caricamento inviti" />}

      {invites && invites.length > 0 && (
        <ul className="cp-inbox" aria-label="Inviti ricevuti">
          {invites.map((i) => (
            <InviteRow key={i.id} invite={i} />
          ))}
        </ul>
      )}

      {invites && invites.length === 0 && (
        <section className="cp-card cp-empty" aria-labelledby="cp-empty-h">
          <h2 id="cp-empty-h" className="cp-h2">Nessun invito per ora</h2>
          <p className="cp-muted">Gli inviti arrivano nella tua inbox in due modi.</p>
          <ol className="cp-ways">
            <li>
              <strong>Con la tua email verificata.</strong> Se l'azienda ti invita all'indirizzo {account.email} e
              l'hai verificato, l'invito compare qui da solo.
            </li>
            <li>
              <strong>Con il link o il QR.</strong> Incolla qui sotto il link che hai ricevuto, oppure inquadra il QR.
            </li>
          </ol>
        </section>
      )}

      <section className="cp-card" aria-labelledby="cp-claim-h">
        <h2 id="cp-claim-h" className="cp-h2">Hai un link o un QR?</h2>
        <p className="cp-muted">Incolla il link dell'invito per aggiungerlo alla tua inbox.</p>
        <form onSubmit={claim} className="cp-claim">
          <label className="co-field cp-grow">
            <span>Link dell'invito</span>
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://.../play/..."
              required
              maxLength={500}
              autoComplete="off"
              inputMode="url"
            />
          </label>
          <button type="submit" className="co-btn co-btn-primary" disabled={claiming || !link.trim()}>
            {claiming ? "Aggiungo..." : "Aggiungi"}
          </button>
        </form>
        {claimMsg && (
          <p className={claimMsg.ok ? "co-alert co-alert-ok" : "co-alert co-alert-err"} role={claimMsg.ok ? "status" : "alert"}>
            {claimMsg.text}
          </p>
        )}
        <p className="cp-caption">
          Il QR si apre con la fotocamera del telefono e porta allo stesso link: puoi giocare direttamente da lì,
          oppure copiare il link e aggiungerlo qui.
        </p>
      </section>
    </div>
  );
}
