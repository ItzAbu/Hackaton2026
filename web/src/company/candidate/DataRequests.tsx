// "Chiedi una revisione" e "Chiedi la cancellazione dei dati": schermata finale della prova e area utente.
import { useState } from "react";
import { isEnglish, tr } from "../../game/text";
import { REQUESTS_LABEL, REQUEST_TEXTS, SENDING, SEND_FAILED } from "../../services/requestTexts";
import type { CandidateRequest, RequestKind } from "../../types/api";
import "./dataRequests.css";

const day = (iso: string) => new Date(iso).toLocaleDateString(isEnglish() ? "en-GB" : "it-IT", { day: "numeric", month: "long", year: "numeric" });
const focus = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

/** La più recente di quel tipo: di aperte il server ne tiene una sola. */
export const latestRequest = (all: CandidateRequest[], kind: RequestKind): CandidateRequest | undefined =>
  all.filter((r) => r.kind === kind).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

export function DataRequests({ requests, kinds, company, send, btn }: {
  requests: CandidateRequest[]; kinds: RequestKind[]; company: string; btn: string;
  send: (kind: RequestKind) => Promise<{ request: CandidateRequest }>;
}) {
  const [made, setMade] = useState<CandidateRequest[]>([]);
  const [busy, setBusy] = useState<RequestKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(kind: RequestKind) {
    if (busy || !window.confirm(tr(REQUEST_TEXTS[kind].confirm, company))) return;
    setBusy(kind);
    setError(null);
    try {
      const { request } = await send(kind);
      setMade((m) => [...m, request]);
    } catch (e) {
      setError((e instanceof Error && e.message) || tr(SEND_FAILED));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="cr-requests" role="group" aria-label={tr(REQUESTS_LABEL, company)}>
      {kinds.map((kind) => {
        const last = latestRequest([...requests, ...made], kind);
        const t = REQUEST_TEXTS[kind];
        return (
          <div key={kind}>
            {/* il pulsante premuto sparisce: il fuoco passa alla conferma */}
            {last && <p role="status" tabIndex={-1} ref={made.includes(last) ? focus : undefined}>{tr(last.status === "open" ? t.open : t.done, day(last.createdAt), company)}</p>}
            {last?.status !== "open" && (
              <button type="button" className={btn} disabled={busy !== null} onClick={() => void ask(kind)}>{busy === kind ? tr(SENDING) : tr(t.ask)}</button>
            )}
          </div>
        );
      })}
      {error && <p role="alert" className="cr-error">{error}</p>}
    </div>
  );
}
