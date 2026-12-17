// Client dell'area utente (ex portale candidato) (/api/candidate). Separato da ../api.ts (area aziende).
import { navigate } from "../router";

const TOKEN_KEY = "candidateToken";

export type InviteStatus = "invited" | "consented" | "in_progress" | "completed" | "expired";

export interface Account {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface Invite {
  id: string;
  companyName: string;
  roomTitle: string;
  status: InviteStatus;
  invitedAt: string;
  expiresAt: string;
  finishedAt: string | null;
  playUrl: string | null;
}

export interface Review {
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyRequest {
  id: string;
  companyName: string;
  vatNumber: string | null;
  website: string | null;
  contactRole: string | null;
  message: string | null;
  status: "pending" | "approved" | "rejected";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface CompanyInfo {
  request: CompanyRequest | null;
  company: { id: string; name: string } | null;
}

export interface CompanyRequestInput {
  companyName: string;
  vatNumber?: string;
  website?: string;
  contactRole?: string;
  message?: string;
}

export const getToken =(): string | null => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string): void => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function logout(): void {
  clearToken();
  navigate("/candidate/login", true);
}

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`/api/candidate${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "network", "Server non raggiungibile. Riprova tra poco.");
  }
  if (res.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // corpo non JSON
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; message?: string };
    // 401 con token salvato: sessione scaduta. Sul login un 401 è solo "credenziali errate".
    if (res.status === 401 && auth && token) logout();
    throw new ApiError(res.status, d.error ?? "error", d.message ?? `Errore ${res.status}`);
  }
  return data as T;
}

export const candidateApi = {
  register: (name: string, email: string, password: string) =>
    request<{ token: string; account: Account; emailSent: boolean }>("POST", "/register", { name, email, password }, false),
  login: (email: string, password: string) =>
    request<{ token: string; account: Account }>("POST", "/login", { email, password }, false),
  me: () => request<{ account: Account }>("GET", "/me"),
  verify: (code: string) => request<{ verified: boolean }>("POST", "/verify", { code }, false),
  resend: () => request<{ emailSent: boolean }>("POST", "/verify/resend"),
  invites: () => request<{ invites: Invite[] }>("GET", "/invites"),
  claim: (link: string) => request<{ invite: Invite }>("POST", "/invites/claim", { link }),
  deleteMe: () => request<void>("DELETE", "/me"),
  getReview: () => request<{ review: Review | null }>("GET", "/review"),
  putReview: (rating: number, comment: string) =>
    request<{ review: Review }>("PUT", "/review", { rating, comment }),
  company: () => request<CompanyInfo>("GET", "/company"),
  requestCompany: (input: CompanyRequestInput) =>
    request<{ request: CompanyRequest }>("POST", "/company/request", input),
  companySession: () =>
    request<{ token: string; company: { id: string; name: string } }>("POST", "/company/session"),
};
