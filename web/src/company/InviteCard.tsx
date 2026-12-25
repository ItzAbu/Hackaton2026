import { useEffect, useState } from "react";
import { Loader } from "./ui";
import { ApiError, api } from "./api";
import { dateTime } from "./format";
import { InvitePanel } from "./InvitePanel";
import type { CreatedCandidate } from "./types";

// Card "Invito" nel dettaglio di un candidato che non ha ancora iniziato.
// Link da copiare, QR code e invio per email.

/** Copia negli appunti; su http (indirizzo di rete) navigator.clipboard manca e si ripiega su execCommand. */
export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard) { await navigator.clipboard.writeText(value); return true; }
  } catch { /* si prova il ripiego */ }
  const ta = document.createElement("textarea");
  ta.value = value;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  ta.remove();
  return ok;
}
export function RenewButton({ id, name, onRenewed, onError }: { id: string; name: string; onRenewed: (c: CreatedCandidate) => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  function renew() {
    setBusy(true);
    api.renewInvite(id)
      .then(onRenewed, (e) => onError(e instanceof Error ? e.message : "Rinnovo non riuscito."))
      .finally(() => setBusy(false));
  }
  return (
    <button type="button" className="co-btn co-btn-primary co-noprint" aria-label={`Rinnova l'invito di ${name}`} disabled={busy} onClick={renew}>
      {busy ? "Rinnovo..." : "Rinnova"}
    </button>
  );
}

export function InviteCard({
  id,
  name,
  expiresAt,
  inviteUrl,
  onToast,
  onRenewed,
}: {
  id: string;
  name: string;
  expiresAt?: string | null;
  inviteUrl?: string | null;
  onToast: (m: string) => void;
  onRenewed: (c: CreatedCandidate) => void;
}) {
  const [renewed, setRenewed] = useState<CreatedCandidate | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrBlob, setQrBlob] = useState<Blob | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [openedAt] = useState(() => Date.now());
  const expired = !!expiresAt && Date.parse(expiresAt) <= openedAt;

  useEffect(() => {
    if (expired) return;
    let live = true;
    let url: string | null = null;
    api.candidateQr(id).then(
      (b) => {
        url = URL.createObjectURL(b);
        if (live) { setQrBlob(b); setQrUrl(url); } else URL.revokeObjectURL(url);
      },
      () => { if (live) setQrFailed(true); },
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, expired]);

  function downloadQr() {
    if (!qrBlob) return;
    const a = document.createElement("a");
    const href = URL.createObjectURL(qrBlob);
    a.href = href;
    a.download = `qr-invito-${name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(href);
  }

  async function sendEmail() {
    setErr(null);
    setSending(true);
    try {
      const r = await api.sendInvite(id);
      onToast(r.emailSent ? "Email inviata" : "Invio automatico non attivo: il messaggio è passato all'amministratore. Per fare prima copia il link");
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) setErr("Troppi invii, riprova tra un'ora");
      else setErr(e instanceof Error ? e.message : "Invio non riuscito.");
    } finally {
      setSending(false);
    }
  }

  if (renewed) return <InvitePanel created={renewed} onToast={onToast} />;

  if (expired) {
    return (
      <section className="co-card" aria-label="Invito">
        <h3 className="co-h2">Invito scaduto</h3>
        <p className="co-top">Il link di {name} è scaduto il {dateTime(expiresAt)} e non funziona più. Rinnovalo per avere un link nuovo, valido al massimo altri 7 giorni.</p>
        <div className="co-actions co-top">
          <RenewButton id={id} name={name} onRenewed={(c) => { setRenewed(c); onRenewed(c); }} onError={setErr} />
        </div>
        {err && <p className="co-alert co-alert-err co-top" role="alert">{err}</p>}
      </section>
    );
  }

  return (
    <section className="co-card co-invite-card" aria-label="Invito">
      <div className="co-invite-qr">
        {qrUrl ? (
          <img
            src={qrUrl}
            alt={`QR code dell'invito per ${name}`}
            width={160}
            height={160}
            style={{ background: "#fff", padding: 8, borderRadius: 8, display: "block", maxWidth: "100%", height: "auto" }}
          />
        ) : (
          qrFailed ? <p className="co-caption">QR code non disponibile.</p> : <Loader label="Caricamento del QR code" />
        )}
      </div>
      <div className="co-invite-body">
        <h3 className="co-h2">Invito</h3>
        <p>Il candidato non ha ancora iniziato. Puoi mandargli il link, fargli inquadrare il QR code col telefono oppure inviargli l'invito per email.</p>
        {inviteUrl && (
          <label className="co-field co-top">
            <span>Link d'invito</span>
            <input type="text" readOnly value={inviteUrl} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
        {expiresAt && <p className="co-caption">L'invito scade il {dateTime(expiresAt)}.</p>}
        <div className="co-actions co-top co-noprint">
          {inviteUrl && (
            <button type="button" className="co-btn co-btn-primary" onClick={() => void copyText(inviteUrl).then((ok) => ok ? onToast("Link copiato negli appunti.") : setErr("Copia non riuscita: seleziona il link e copialo a mano."))}>
              Copia link
            </button>
          )}
          <button type="button" className={`co-btn ${inviteUrl ? "co-btn-secondary" : "co-btn-primary"}`} disabled={sending} onClick={() => void sendEmail()}>
            {sending ? "Invio..." : "Invia per email"}
          </button>
          <button type="button" className="co-btn co-btn-secondary" disabled={!qrBlob} onClick={downloadQr}>
            Scarica QR
          </button>
        </div>
        {err && <p className="co-alert co-alert-err co-top" role="alert">{err}</p>}
      </div>
    </section>
  );
}
