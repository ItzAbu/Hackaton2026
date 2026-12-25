// Piccoli componenti condivisi dalle pagine dei dati.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LIST_STATUS_LABEL, listStatus } from "./format";
import { ownRoomsNote } from "./customGames";
import type { CandidateStatus } from "./types";
export { Loader } from "./Loader";

export function StatusBadge(props: { status: CandidateStatus; endedEarly?: boolean; inviteExpiresAt?: string | null }) {
  const status = listStatus(props);
  return <span className={`co-badge co-badge-pill co-badge-${status}`}>{LIST_STATUS_LABEL[status] ?? status}</span>;
}

/** Accanto ai risultati: dice quali stanze ha scritto l'azienda. */
export function OwnRoomsNote({ rooms }: { rooms: { title: string; custom?: true }[] }) {
  const text = ownRoomsNote(rooms);
  return text && <p className="co-notice" role="note">{text}</p>;
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const f = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <span
      className="co-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <span className="co-progress-fill" style={{ width: `${f * 100}%` }} />
    </span>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="co-card co-empty" role="alert">
      <p className="co-alert co-alert-err">{message}</p>
      <button type="button" className="co-btn co-btn-secondary" onClick={onRetry}>Riprova</button>
    </div>
  );
}

// Toast semplice: restituisce la funzione per mostrarlo e l'elemento da disegnare.
export function useToast(): { show: (msg: string) => void; node: ReactNode } {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 4000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const node = msg ? (
    <div className="co-toast" role="status" aria-live="polite">{msg}</div>
  ) : null;
  return { show, node };
}

export function relDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "short", year: "numeric" });
}

export function latestDate(c: { createdAt: string; startedAt: string | null; finishedAt: string | null }): string {
  return [c.createdAt, c.startedAt, c.finishedAt].filter((x): x is string => !!x).sort().pop() ?? c.createdAt;
}

/** ref per ciò che prende il posto del pulsante appena premuto: il fuoco non torna in cima alla pagina */
export const focusOnMount = (el: HTMLElement | null): void => el?.focus({ preventScroll: true });
/** Come focusOnMount, ma lo porta anche in vista: per un esito lontano dal pulsante premuto */
export const showOnMount = (el: HTMLElement | null): void => el?.focus();
