import { useEffect, useState } from "react";
import { Loader } from "./ui";
import { api } from "./api";
import { copyText } from "./InviteCard";
import { buildInviteMessage, mailtoLink } from "./invite";
import type { CreatedCandidate } from "./types";

// Dopo un rinnovo il pulsante premuto sparisce: fuoco e vista vanno sul link nuovo
const focusNew = (el: HTMLElement | null) => el?.focus();

// Box mostrato subito dopo la creazione o il rinnovo; l'inviteUrl resta nel server finché il candidato non inizia.
export function InvitePanel({ created, onToast }: { created: CreatedCandidate; onToast: (m: string) => void }) {
  const [company, setCompany] = useState<string>("la nostra azienda");
  const [text, setText] = useState("");
  const [edited, setEdited] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrBlob, setQrBlob] = useState<Blob | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let live = true;
    api.me().then(
      (r) => { if (live) setCompany(r.company.name); },
      () => { /* resta il nome generico */ },
    );
    return () => { live = false; };
  }, []);

  // Il testo si rigenera finché l'utente non lo modifica.
  useEffect(() => {
    if (edited) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(buildInviteMessage({ name: created.name, company, url: created.inviteUrl, expiresAt: created.expiresAt, roomsTotal: created.roomsTotal, timeSec: created.timeSec, role: created.role, customGame: created.customGame }));
  }, [created, company, edited]);

  // QR code: scaricato con l'header Authorization e mostrato come blob.
  useEffect(() => {
    let live = true;
    let url: string | null = null;
    api.candidateQr(created.id).then(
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
  }, [created.id]);

  function downloadQr() {
    if (!qrBlob) return;
    const a = document.createElement("a");
    const href = URL.createObjectURL(qrBlob);
    a.href = href;
    a.download = `qr-invito-${created.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(href);
  }

  async function sendEmail() {
    setErr(null);
    setSending(true);
    try {
      const r = await api.sendInvite(created.id);
      onToast(r.emailSent ? "Email inviata" : "Invio automatico non attivo: il messaggio è passato all'amministratore. Per fare prima copia il link");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Invio non riuscito.");
    } finally {
      setSending(false);
    }
  }

  async function copy(value: string, ok: string) {
    setErr(null);
    if (await copyText(value)) onToast(ok);
    else setErr("Copia non riuscita: seleziona il testo e copialo a mano.");
  }

  return (
    <div className="co-invite co-alert-ok co-alert" role="status" tabIndex={-1} ref={created.renewed ? focusNew : undefined}>
      <p>{created.renewed ? `Invito rinnovato per ${created.name}: il link vecchio non funziona più.` : `Invito creato per ${created.name}.`} Controlla il messaggio, modificalo se vuoi e invialo al candidato.</p>
      <label className="co-field co-top">
        <span>Messaggio d'invito</span>
        <textarea
          rows={14}
          value={text}
          onChange={(e) => { setText(e.target.value); setEdited(true); }}
        />
      </label>
      <p className="co-caption">
        Il link resta nell'elenco e nel dettaglio del candidato finché il candidato non inizia la partita.
      </p>
      <div className="co-actions co-top">
        <button type="button" className="co-btn co-btn-primary" onClick={() => void copy(text, "Messaggio copiato negli appunti.")}>
          Copia messaggio
        </button>
        <button type="button" className="co-btn co-btn-secondary" onClick={() => void copy(created.inviteUrl, "Link copiato negli appunti.")}>
          Copia link
        </button>
        <button type="button" className="co-btn co-btn-secondary" disabled={sending} onClick={() => void sendEmail()}>
          {sending ? "Invio..." : "Invia per email"}
        </button>
        <a className="co-btn co-btn-secondary" href={mailtoLink(created.email, text)}>
          Apri nel programma di posta
        </a>
      </div>
      <div className="co-top">
        <p><strong>QR code del link</strong></p>
        {qrUrl ? (
          <>
            <img
              src={qrUrl}
              alt={`QR code dell'invito per ${created.name}: inquadralo per aprire il gioco`}
              width={180}
              height={180}
              style={{ background: "#fff", padding: 8, borderRadius: 8, display: "block", marginTop: 8 }}
            />
            <div className="co-actions co-top">
              <button type="button" className="co-btn co-btn-secondary" onClick={downloadQr}>Scarica QR</button>
            </div>
          </>
        ) : (
          qrFailed ? <p className="co-caption">QR code non disponibile.</p> : <Loader label="Caricamento del QR code" />
        )}
      </div>
      {err && <p className="co-alert co-alert-err co-top" role="alert">{err}</p>}
    </div>
  );
}
