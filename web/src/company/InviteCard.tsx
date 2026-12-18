import { useEffect, useState } from "react";
import { Loader } from "./ui";
import { ApiError, api } from "./api";
import { dateTime } from "./format";

// Card "Invito" nel dettaglio di un candidato che non ha ancora iniziato.
// Il link testuale non è disponibile: si mostrano QR e invio per email.
export function InviteCard({
  id,
  name,
  expiresAt,
  onToast,
}: {
  id: string;
  name: string;
  expiresAt?: string | null;
  onToast: (m: string) => void;
}) {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrBlob, setQrBlob] = useState<Blob | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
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
  }, [id]);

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
      onToast(r.emailSent ? "Email inviata" : "Email non configurata sul server");
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) setErr("Troppi invii, riprova tra un'ora");
      else setErr(e instanceof Error ? e.message : "Invio non riuscito.");
    } finally {
      setSending(false);
    }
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
        <p>Il candidato non ha ancora iniziato. Può inquadrare il QR code col telefono oppure ricevere l'invito per email.</p>
        {expiresAt && <p className="co-caption">L'invito scade il {dateTime(expiresAt)}.</p>}
        <div className="co-actions co-top co-noprint">
          <button type="button" className="co-btn co-btn-primary" disabled={sending} onClick={() => void sendEmail()}>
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
