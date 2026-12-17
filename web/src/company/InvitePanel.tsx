import { useEffect, useState } from "react";
import { api } from "./api";
import { buildInviteMessage, mailtoLink } from "./invite";
import type { CreatedCandidate } from "./types";

// Box mostrato subito dopo la creazione: l'inviteUrl esiste solo ora.
export function InvitePanel({ created, onToast }: { created: CreatedCandidate; onToast: (m: string) => void }) {
  const [company, setCompany] = useState<string>("la nostra azienda");
  const [text, setText] = useState("");
  const [edited, setEdited] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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
    setText(buildInviteMessage({ name: created.name, company, url: created.inviteUrl, expiresAt: created.expiresAt }));
  }, [created, company, edited]);

  async function copy(value: string, ok: string) {
    setErr(null);
    try {
      await navigator.clipboard.writeText(value);
      onToast(ok);
    } catch {
      setErr("Copia non riuscita: seleziona il testo e copialo a mano.");
    }
  }

  return (
    <div className="co-invite co-alert-ok co-alert" role="status">
      <p>Invito creato per {created.name}. Controlla il messaggio, modificalo se vuoi e invialo al candidato.</p>
      <label className="co-field co-top">
        <span>Messaggio d'invito</span>
        <textarea
          rows={14}
          value={text}
          onChange={(e) => { setText(e.target.value); setEdited(true); }}
        />
      </label>
      <p className="co-caption">
        Il link è disponibile solo ora: se chiudi questa pagina non potrai più vederlo.
      </p>
      <div className="co-actions co-top">
        <button type="button" className="co-btn co-btn-primary" onClick={() => void copy(text, "Messaggio copiato negli appunti.")}>
          Copia messaggio
        </button>
        <button type="button" className="co-btn co-btn-secondary" onClick={() => void copy(created.inviteUrl, "Link copiato negli appunti.")}>
          Copia link
        </button>
        <a className="co-btn co-btn-secondary" href={mailtoLink(created.email, text)}>
          Apri nel programma di posta
        </a>
      </div>
      {err && <p className="co-alert co-alert-err co-top" role="alert">{err}</p>}
    </div>
  );
}
