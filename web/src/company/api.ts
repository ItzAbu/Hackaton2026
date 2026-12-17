import type {
  AuthResponse,
  CandidateDetail,
  CandidateListItem,
  Company,
  CreatedCandidate,
} from "./types";

const TOKEN_KEY = "companyToken";

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);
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

// Chiamata quando il server risponde 401: la imposta routes.tsx per tornare al login.
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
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
    if (res.status === 401 && auth) {
      clearToken();
      onUnauthorized();
    }
    throw new ApiError(res.status, d.error ?? "error", d.message ?? `Errore ${res.status}`);
  }
  return data as T;
}

export interface CompanyReview {
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

// Il QR richiede l'header Authorization, quindi non si può usare come src diretto: si scarica il file SVG.
async function fetchQr(id: string): Promise<Blob> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`/api/candidates/${encodeURIComponent(id)}/qr`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new ApiError(0, "network", "Server non raggiungibile. Riprova tra poco.");
  }
  if (res.status === 401) {
    clearToken();
    onUnauthorized();
  }
  if (!res.ok) throw new ApiError(res.status, "error", `Errore ${res.status}`);
  return res.blob();
}

export const api = {
  candidateQr: fetchQr,
  sendInvite: (id: string) =>
    request<{ emailSent: boolean }>("POST", `/candidates/${encodeURIComponent(id)}/send`),
  getReview: () => request<{ review: CompanyReview | null }>("GET", "/company/review"),
  saveReview: (rating: number, comment: string) =>
    request<{ review: CompanyReview }>("PUT", "/company/review", { rating, comment }),
  register: (company: string, email: string, password: string) =>
    request<AuthResponse>("POST", "/auth/register", { company, email, password }, false),
  login: (email: string, password: string) =>
    request<AuthResponse>("POST", "/auth/login", { email, password }, false),
  me: () => request<{ company: Company }>("GET", "/auth/me"),
  createCandidate: (name: string, email: string, role: string = "sviluppatore") =>
    request<CreatedCandidate>("POST", "/candidates", { name, email, role }),
  listCandidates: () => request<{ candidates: CandidateListItem[] }>("GET", "/candidates"),
  getCandidate: (id: string) =>
    request<CandidateDetail>("GET", `/candidates/${encodeURIComponent(id)}`),
  deleteCandidate: (id: string) =>
    request<void>("DELETE", `/candidates/${encodeURIComponent(id)}`),
};
