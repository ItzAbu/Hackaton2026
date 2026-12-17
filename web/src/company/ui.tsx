// Piccoli componenti condivisi dalle pagine dei dati.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { STATUS_LABEL } from "./format";
import type { CandidateStatus } from "./types";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const a = parts[0][0] ?? "";
  const b = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (a + b).toUpperCase();
}

export function CandAvatar({ name, large }: { name: string; large?: boolean }) {
  return (
    <span className={`co-avatar co-avatar-md${large ? " co-avatar-lg" : ""}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function StatusBadge({ status }: { status: CandidateStatus }) {
  return <span className={`co-badge co-badge-pill co-badge-${status}`}>{STATUS_LABEL[status] ?? status}</span>;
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

export function Skeleton({ h = 16, w = "100%" }: { h?: number; w?: string | number }) {
  return <div className="co-skeleton" style={{ height: h, width: w }} aria-hidden="true" />;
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
