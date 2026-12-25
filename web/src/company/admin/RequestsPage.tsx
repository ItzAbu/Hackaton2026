import { useEffect, useRef, useState } from "react";
import { Loader, ErrorBox, useToast } from "../ui";
import { AdminApiError, adminApi, type AdminCompanyRequest, type RequestStatus } from "./api";
import { fDate } from "./fmt";
import { PendingMail } from "./PendingMail";
import { useFetch } from "./useFetch";

// Evento con cui la pagina avvisa il menu laterale di rileggere il numero di richieste in attesa.
export const REQUESTS_CHANGED = "ad-requests-changed";

const FILTERS: { value: string; label: string }[] = [
  { value: "pending", label: "In attesa" },
  { value: "approved", label: "Approvate" },
  { value: "rejected", label: "Rifiutate" },
  { value: "all", label: "Tutte" },
];

const STATUS_LABEL: Record<RequestStatus, string> = {
  pending: "In attesa",
  approved: "Approvata",
  rejected: "Rifiutata",
};

function safeWebsite(url: string | null): string | null {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

function errorText(e: unknown): string {
  if (e instanceof AdminApiError && e.status === 409) {
    return "Richiesta già gestita o azienda già esistente con questa email. Elenco aggiornato.";
  }
  return e instanceof Error ? e.message : "Errore imprevisto.";
}

function RejectDialog({
  request,
  busy,
  onCancel,
  onConfirm,
}: {
  request: AdminCompanyRequest;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="ad-dialog" aria-labelledby="ad-rej-title" onCancel={onCancel}>
      <form
        className="co-stack"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(note.trim());
        }}
      >
        <h2 className="co-h2" id="ad-rej-title">Rifiuta la richiesta di {request.companyName}</h2>
        <label className="co-field">
          <span>Nota per l'utente (facoltativa)</span>
          <textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          <span className="co-caption">{note.length}/500. La nota entra nel messaggio all'utente.</span>
        </label>
        <div className="ad-actions">
          <button type="button" className="co-btn co-btn-secondary" onClick={onCancel} disabled={busy}>Annulla</button>
          <button type="submit" className="co-btn co-btn-danger" disabled={busy}>Rifiuta richiesta</button>
        </div>
      </form>
    </dialog>
  );
}

function RequestCard({
  r,
  busy,
  onApprove,
  onReject,
}: {
  r: AdminCompanyRequest;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const site = safeWebsite(r.website);
  return (
    <li className="co-card ad-request">
      <div className="ad-review-head">
        <strong>{r.companyName}</strong>
        <span className="co-badge co-badge-pill">{STATUS_LABEL[r.status]}</span>
        <time className="co-caption" dateTime={r.createdAt}>{fDate(r.createdAt)}</time>
      </div>
      <dl className="ad-request-grid">
        <div><dt>Partita IVA</dt><dd>{r.vatNumber || "Non indicata"}</dd></div>
        <div>
          <dt>Sito</dt>
          <dd>
            {site ? (
              <a href={site} target="_blank" rel="noopener noreferrer">{site}</a>
            ) : (
              r.website || "Non indicato"
            )}
          </dd>
        </div>
        <div><dt>Ruolo</dt><dd>{r.contactRole || "Non indicato"}</dd></div>
        <div>
          <dt>Richiedente</dt>
          <dd>
            {r.applicantName} ({r.applicantEmail}){" "}
            <span className="co-badge co-badge-pill">
              {r.emailVerified ? "email verificata" : "email non verificata"}
            </span>
          </dd>
        </div>
      </dl>
      <p className={r.message ? "ad-comment" : "co-caption"}>{r.message || "Nessun messaggio."}</p>
      {r.status !== "pending" && r.adminNote && <p className="co-caption">Nota: {r.adminNote}</p>}
      {r.status === "pending" && (
        <div className="ad-actions">
          <button
            type="button"
            className="co-btn co-btn-primary"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Approvare la richiesta di ${r.companyName}? Verrà creata l'azienda.`)) onApprove();
            }}
          >
            Approva
          </button>
          <button type="button" className="co-btn co-btn-danger" disabled={busy} onClick={onReject}>Rifiuta</button>
        </div>
      )}
    </li>
  );
}

export function RequestsPage() {
  const [status, setStatus] = useState("pending");
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState<AdminCompanyRequest | null>(null);
  const toast = useToast();
  const { data, error, loading, reload } = useFetch(`requests-${status}`, () => adminApi.companyRequests(status));

  // Approvare o rifiutare può lasciare un messaggio da mandare: l'elenco si rilegge
  const [mailKey, setMailKey] = useState(0);
  const refreshBadge = () => window.dispatchEvent(new Event(REQUESTS_CHANGED));

  function done(msg: string) {
    toast.show(msg);
    reload();
    setMailKey((k) => k + 1);
    refreshBadge();
  }

  async function approve(r: AdminCompanyRequest) {
    setBusy(true);
    try {
      await adminApi.approveRequest(r.id);
      done(`Richiesta approvata: azienda ${r.companyName} creata.`);
    } catch (e) {
      toast.show(errorText(e));
      if (e instanceof AdminApiError && e.status === 409) reload();
    } finally {
      setBusy(false);
    }
  }

  async function reject(r: AdminCompanyRequest, note: string) {
    setBusy(true);
    try {
      await adminApi.rejectRequest(r.id, note || undefined);
      setRejecting(null);
      done("Richiesta rifiutata.");
    } catch (e) {
      toast.show(errorText(e));
      if (e instanceof AdminApiError && e.status === 409) {
        setRejecting(null);
        reload();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="co-stack">
      <PendingMail key={mailKey} onToast={toast.show} onChanged={refreshBadge} />
      <div className="co-toolbar">
        <label className="co-field">
          <span>Stato</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        </label>
      </div>

      {loading && !data ? (
        <Loader />
      ) : error || !data ? (
        <ErrorBox message={error ?? "Dati non disponibili."} onRetry={reload} />
      ) : data.requests.length === 0 ? (
        <div className="co-card co-empty"><p>Nessuna richiesta con questo stato.</p></div>
      ) : (
        <ul className="co-list" aria-label="Richieste aziende" aria-busy={loading}>
          {data.requests.map((r) => (
            <RequestCard key={r.id} r={r} busy={busy || loading} onApprove={() => void approve(r)} onReject={() => setRejecting(r)} />
          ))}
        </ul>
      )}

      {rejecting && (
        <RejectDialog
          request={rejecting}
          busy={busy}
          onCancel={() => setRejecting(null)}
          onConfirm={(note) => void reject(rejecting, note)}
        />
      )}
      {toast.node}
    </div>
  );
}
