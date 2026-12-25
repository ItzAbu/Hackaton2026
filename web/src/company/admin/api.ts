// Client dell'API di amministrazione (/api/admin). Token separato da quello delle aziende.
import { goLogin } from "../access";
import type { PlanView } from "../types";

const TOKEN_KEY = "adminToken";

export const getAdminToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const setAdminToken = (t: string): void => localStorage.setItem(TOKEN_KEY, t);
export const clearAdminToken = (): void => localStorage.removeItem(TOKEN_KEY);

export class AdminApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface SeriesPoint {
  date: string;
  companies: number;
  invites: number;
  started: number;
  completed: number;
}
export interface RoomStat {
  roomId: string;
  title: string;
  started: number;
  completed: number;
  avgScorePct: number | null;
}
export interface Overview {
  totals: { pendingCompanyRequests?: number; companies: number; candidateAccounts: number; invites: number; started: number; completed: number; interrupted: number; reviews: number };
  rates: { startRate: number | null; completionRate: number | null };
  avgDurationSec: number | null;
  avgScorePct: number | null;
  series: SeriesPoint[];
  devices: Record<string, number>;
  rooms: RoomStat[];
  ratings: { company: { count: number; avg: number | null }; candidate: { count: number; avg: number | null } };
  /** Medie 1-5 del questionario finale; null sotto le 5 risposte. */
  feedback: { count: number; clarity: number; difficulty: number; controls: number } | null;
  demo: { started24h: number };
  puzzlesToReview: PuzzleStat[];
}
export interface PuzzleStat {
  puzzleId: string;
  title: string;
  room: string;
  seen: number;
  solvedRate: number;
  avgWrong: number;
  avgHints: number;
}
export type RequestStatus = "pending" | "approved" | "rejected";
export interface AdminCompanyRequest {
  id: string;
  companyName: string;
  vatNumber: string | null;
  website: string | null;
  contactRole: string | null;
  message: string | null;
  status: RequestStatus;
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  applicantName: string;
  applicantEmail: string;
  emailVerified: boolean;
}
/** Un campo dell'abbonamento cambiato dall'amministratore. */
export interface PlanChange {
  id: string;
  field: string;
  before: string | null;
  after: string | null;
  changedBy: string;
  createdAt: string;
}
export type PlanPatch = Partial<Pick<PlanView, "plan" | "planStatus" | "planRenewsAt" | "aiEnabled"> & { planRequested: null }>;
export interface Subscriptions {
  plans: { plan: PlanView["plan"]; name: string; active: number; suspended: number; yearlyValueEur: number }[];
  yearlyValueEur: number;
  renewals: { id: string; name: string; plan: PlanView["plan"]; planRenewsAt: string }[];
}
export type AiTarget = "companies" | "guide";
/** Stato della nostra IA (GET /admin/ai). La chiave non arriva mai qui. */
export interface AdminAi {
  configured: boolean;
  host: string | null;
  model: string | null;
  reasoning: { guide: string; rooms: string } | null;
  switches: Record<AiTarget, boolean>;
  history: { id: number; target: AiTarget; on: boolean; changedBy: string; createdAt: string }[];
  today: { requests: number; maxRequests: number; tokens: number; maxTokens: number };
  companies: { id: string; name: string; enabled: boolean; requested: boolean; used: number; max: number }[];
}
export interface AdminCompany extends PlanView {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  invites: number;
  started: number;
  completed: number;
  lastActivityAt: string | null;
  rating: number | null;
  closed: boolean;
  /** Ospita la demo pubblica: non si può chiudere. */
  demo: boolean;
}
export interface AdminCandidate {
  id: string;
  name: string;
  email: string;
  companyId: string;
  companyName: string;
  /** Assenti con un server precedente */
  companyClosed?: boolean;
  deletionRequested?: boolean;
  status: "invited" | "consented" | "playing" | "finished" | "expired";
  levelReached: number | null;
  language: string | null;
  role?: string;
  customGame?: { id: string | null; name: string };
  roomsSolved: number;
  roomsTotal: number;
  endedEarly: boolean;
  scorePct: number | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}
export interface AdminCandidatesResponse {
  candidates: AdminCandidate[];
  total: number;
  page: number;
  pageSize: number;
}
export interface CompanyDetail {
  candidatesCount?: number;
  company: AdminCompany & { candidatesCount?: number };
  planChanges: PlanChange[];
  series: SeriesPoint[];
  rooms: RoomStat[];
}
export interface AdminReview {
  id: string;
  authorType: "company" | "candidate";
  authorLabel: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface ReviewsResponse {
  reviews: AdminReview[];
  summary: { count: number; avg: number | null; distribution: Record<string, number> };
}
export type ContentSlug = "market" | "business-plan" | "updates" | "developer";
export interface ContentFigure {
  label: string;
  value: number | null;
  unit: string;
  kind: "dato" | "ipotesi" | "calcolo";
  source: string;
  url: string | null;
  date: string;
  reliability: "alta" | "media" | "bassa";
}
export interface ContentSection {
  id: string;
  title: string;
  text: string;
  figures: ContentFigure[];
  table: { columns: string[]; rows: string[][] } | null;
}
export interface AdminContent {
  updatedAt: string;
  summary: string;
  sections: ContentSection[];
}

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getAdminToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AdminApiError(0, "network", "Server non raggiungibile. Riprova tra poco.");
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // corpo non JSON
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; message?: string };
    if (res.status === 401 && auth) {
      clearAdminToken();
      goLogin();
    }
    throw new AdminApiError(res.status, d.error ?? "error", d.message ?? `Errore ${res.status}`);
  }
  return data as T;
}

/** Email non spedita dal sito; text è null se non si può più decifrare. */
export interface PendingMessage {
  id: string;
  to: string;
  subject: string;
  text: string | null;
  createdAt: string;
}

export const adminApi = {
  me: () => request<{ admin: { id: string; email: string } }>("GET", "/me"),
  overview: (days: number) => request<Overview>("GET", `/overview?days=${days}`),
  companies: (q: string, sort: string) =>
    request<{ companies: AdminCompany[] }>("GET", `/companies?q=${encodeURIComponent(q)}&sort=${sort}`),
  company: (id: string) => request<CompanyDetail>("GET", `/companies/${encodeURIComponent(id)}`),
  setCompanyClosed: (id: string, closed: boolean) =>
    request<{ closed: boolean }>("POST", `/companies/${encodeURIComponent(id)}/${closed ? "close" : "reopen"}`),
  setPlan: (id: string, patch: PlanPatch) => request<void>("PATCH", `/companies/${encodeURIComponent(id)}/plan`, patch),
  ai: () => request<AdminAi>("GET", "/ai"),
  setAiSwitch: (target: AiTarget, on: boolean) => request<AdminAi>("POST", "/ai/switch", { target, on }),
  testAi: () => request<{ ok: boolean; message: string }>("POST", "/ai/test"),
  subscriptions: () => request<Subscriptions>("GET", "/subscriptions"),
  companyRequests: (status: string) =>
    request<{ requests: AdminCompanyRequest[]; pendingCount: number; mailCount: number }>(
      "GET",
      `/company-requests?status=${encodeURIComponent(status)}`,
    ),
  pendingMail: () => request<{ messages: PendingMessage[] }>("GET", "/pending-mail"),
  deletePendingMail: (id: string) => request<void>("DELETE", `/pending-mail/${encodeURIComponent(id)}`),
  approveRequest: (id: string) =>
    request<{ request: AdminCompanyRequest; company: { id: string; name: string } }>(
      "POST",
      `/company-requests/${encodeURIComponent(id)}/approve`,
      {},
    ),
  rejectRequest: (id: string, note?: string) =>
    request<{ request: AdminCompanyRequest }>(
      "POST",
      `/company-requests/${encodeURIComponent(id)}/reject`,
      note ? { note } : {},
    ),
  candidates: (p: { companyId?: string; q?: string; status?: string; deletion?: boolean; page?: number }) => {
    const qs = new URLSearchParams();
    if (p.deletion) qs.set("deletion", "1");
    if (p.companyId) qs.set("companyId", p.companyId);
    if (p.q) qs.set("q", p.q);
    if (p.status) qs.set("status", p.status);
    qs.set("page", String(p.page ?? 1));
    return request<AdminCandidatesResponse>("GET", `/candidates?${qs.toString()}`);
  },
  /** Solo ad azienda chiusa: altrimenti 409, la fa l'azienda. */
  deleteCandidate: (id: string) => request<void>("DELETE", `/candidates/${encodeURIComponent(id)}`),
  reviews: (author: string, rating: string) =>
    request<ReviewsResponse>("GET", `/reviews?author=${author}${rating ? `&rating=${rating}` : ""}`),
  content: (slug: ContentSlug) => request<AdminContent>("GET", `/content/${slug}`),
};
