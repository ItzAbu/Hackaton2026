import type { ChatMessage } from "../agentic/types";
import type { Answer, CandidateRequest, Room } from "../types/api";
import type { Tokens } from "./access";
import type { DraftProblem, RoomDraft, RoomEnvironment, RoomTemplate } from "./room-editor/types";
import type {
  AccessEntry,
  AuthResponse,
  CandidateDetail,
  CandidateListItem,
  Company,
  CreatedCandidate,
  CustomGame,
  CustomRoomDetail,
  CustomRoomItem,
  Decision,
  ExtraTime,
  Game,
  OurAi,
  PlanView,
  Position,
  Report,
  RoleId,
  ShownStatus,
  TeamInvite,
  TeamMember,
  TeamRole,
} from "./types";

const TOKEN_KEY = "companyToken";

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string): void => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY);

/** Contenuto del token, solo per ciò che si mostra: i permessi li controlla il server. */
function tokenBody(): { sub?: string; member?: string } {
  try {
    const part = getToken()!.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part)) as { sub?: string; member?: string };
  } catch {
    return {};
  }
}
/** Id dell'azienda collegata, per non mescolare le bozze. */
export const companyId = (): string | null => tokenBody().sub ?? null;
/** Collegato come membro del team: il ruolo lo dice il server. Il titolare non ha questo campo. */
export const isMemberToken = (): boolean => tokenBody().member !== undefined;

export class ApiError extends Error {
  status: number;
  code: string;
  /** Solo per le stanze dell'azienda: che cosa correggere. */
  problems?: DraftProblem[];
  constructor(status: number, code: string, message: string, problems?: DraftProblem[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.problems = problems;
  }
}

// Chiamata quando il server risponde 401: la imposta routes.tsx per tornare al login.
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

/** Il server ha rifiutato un'azione per il ruolo: può essere cambiato, Shell lo rilegge. */
export const FORBIDDEN_EVENT = "company-forbidden";

async function request<T>(method: string, path: string, body?: unknown, auth = true, extra: { headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { ...extra.headers };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: extra.signal,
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
    const d = (data ?? {}) as { error?: string; message?: string; problems?: DraftProblem[] };
    // Se intanto il token è cambiato (password nuova in un'altra scheda) la sessione è ancora buona
    if (res.status === 401 && auth && getToken() === token) {
      clearToken();
      onUnauthorized();
    }
    if (auth && d.error === "forbidden" && path !== "/auth/me") window.dispatchEvent(new Event(FORBIDDEN_EVENT));
    throw new ApiError(res.status, d.error ?? "error", d.message ?? `Errore ${res.status}`, d.problems);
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
  if (res.status === 401 && getToken() === token) {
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
  /** Link nuovo per chi non ha iniziato: quello vecchio smette di funzionare. */
  renewInvite: (id: string) =>
    request<CreatedCandidate>("POST", `/candidates/${encodeURIComponent(id)}/renew`).then((c) => ({ ...c, renewed: true as const })),
  getReview: () => request<{ review: CompanyReview | null }>("GET", "/company/review"),
  saveReview: (rating: number, comment: string) =>
    request<{ review: CompanyReview }>("PUT", "/company/review", { rating, comment }),
  register: (company: string, email: string, password: string) =>
    request<AuthResponse>("POST", "/auth/register", { company, email, password }, false),
  /** `member` manca nei server senza team. */
  me: () => request<{ company: Company; member?: { email: string; role: TeamRole } }>("GET", "/auth/me"),
  updateName: (name: string) => request<{ company: Company }>("PATCH", "/auth/me", { name }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<Tokens>("POST", "/auth/password", { currentPassword, newPassword }),
  plan: () => request<PlanView>("GET", "/company/plan"),
  requestOurAi: () => request<PlanView>("POST", "/company/plan/request", { ai: true }),
  ourAi: () => request<OurAi>("GET", "/company/ai"),
  /** Una richiesta alla nostra IA. creationId: lo stesso per una stanza e la sua correzione, che contano una creazione sola. */
  askOurAi: (creationId: string, body: { messages: ChatMessage[]; response_format: object }, signal: AbortSignal) =>
    request<{ choices: { finish_reason?: string; message: { content: string } }[] }>("POST", "/company/ai/chat/completions", body, true, { headers: { "X-Creation-Id": creationId }, signal }),
  requestPlan: (plan: PlanView["plan"]) => request<PlanView>("POST", "/company/plan/request", { plan }),
  /** `groupSize`: inviti ancora da creare nel gruppo; se non ci stanno tutti il server non ne crea nessuno. */
  createCandidate: ({ extraTimePct, ...c }: { name: string; email: string; role: string; customGameId?: string; positionId?: string; groupSize?: number; extraTimePct?: ExtraTime }) =>
    request<CreatedCandidate>("POST", "/candidates", { ...c, extraTimePct: extraTimePct || undefined }),
  positions: () => request<{ positions: Position[] }>("GET", "/company/positions"),
  createPosition: (p: { title: string; role: string; customGameId?: string; closesAt: string | null }) =>
    request<{ position: Position }>("POST", "/company/positions", p),
  /** Il gioco non si cambia: i candidati devono fare la stessa prova. */
  updatePosition: (id: string, p: Partial<Pick<Position, "title" | "closesAt" | "status">>) =>
    request<{ position: Position }>("PATCH", `/company/positions/${encodeURIComponent(id)}`, p),
  deletePosition: (id: string) => request<void>("DELETE", `/company/positions/${encodeURIComponent(id)}`),
  members: () => request<{ members: TeamMember[] }>("GET", "/company/members"),
  inviteMember: (email: string, role: TeamMember["role"]) => request<TeamInvite>("POST", "/company/members", { email, role }),
  /** Link nuovo: quello vecchio smette di funzionare. */
  renewMember: (id: string) => request<TeamInvite>("POST", `/company/members/${encodeURIComponent(id)}/renew`),
  setMemberRole: (id: string, role: TeamMember["role"]) =>
    request<{ member: TeamMember }>("PATCH", `/company/members/${encodeURIComponent(id)}`, { role }),
  removeMember: (id: string) => request<void>("DELETE", `/company/members/${encodeURIComponent(id)}`),
  listCandidates: () => request<{ candidates: CandidateListItem[] }>("GET", "/candidates"),
  getCandidate: (id: string) =>
    request<CandidateDetail>("GET", `/candidates/${encodeURIComponent(id)}`),
  deleteCandidate: (id: string) =>
    request<void>("DELETE", `/candidates/${encodeURIComponent(id)}`),
  /** Solo prima che il candidato inizi. */
  setExtraTime: (id: string, extraTimePct: ExtraTime) =>
    request<CreatedCandidate>("PATCH", `/candidates/${encodeURIComponent(id)}`, { extraTimePct }),
  saveDecision: (id: string, d: Pick<Decision, "outcome" | "reason">) =>
    request<{ decision: Decision }>("PUT", `/candidates/${encodeURIComponent(id)}/decision`, d),
  deleteDecision: (id: string) => request<void>("DELETE", `/candidates/${encodeURIComponent(id)}/decision`),
  closeReview: (id: string) =>
    request<{ request: CandidateRequest }>("POST", `/candidates/${encodeURIComponent(id)}/requests/review/close`),
  accessLog: (id: string) => request<{ entries: AccessEntry[] }>("GET", `/candidates/${encodeURIComponent(id)}/access`),
  games: () => request<{ games: Game[] }>("GET", "/company/games"),
  game: (role: string) => request<Game>("GET", `/company/games/${encodeURIComponent(role)}`),
  customGames: () => request<{ games: CustomGame[] }>("GET", "/company/custom-games"),
  createCustomGame: (g: Pick<CustomGame, "name" | "role" | "roomIds">) => request<CustomGame>("POST", "/company/custom-games", g),
  updateCustomGame: (id: string, g: Pick<CustomGame, "name" | "role" | "roomIds">) =>
    request<CustomGame>("PUT", `/company/custom-games/${encodeURIComponent(id)}`, g),
  archiveCustomGame: (id: string) => request<void>("DELETE", `/company/custom-games/${encodeURIComponent(id)}`),
  roomEnvironments: () => request<{ environments: RoomEnvironment[] }>("GET", "/company/room-environments"),
  roomTemplates: () => request<{ templates: RoomTemplate[] }>("GET", "/company/room-templates"),
  customRooms: () => request<{ rooms: CustomRoomItem[] }>("GET", "/company/custom-rooms"),
  customRoom: (id: string) => request<CustomRoomDetail>("GET", `/company/custom-rooms/${encodeURIComponent(id)}`),
  createCustomRoom: (draft: RoomDraft) => request<CustomRoomDetail>("POST", "/company/custom-rooms", { draft }),
  /** Di una stanza pubblicata crea la bozza della versione dopo, con un id nuovo. */
  updateCustomRoom: (id: string, draft: RoomDraft) => request<CustomRoomDetail>("PUT", `/company/custom-rooms/${encodeURIComponent(id)}`, { draft }),
  publishCustomRoom: (id: string) => request<CustomRoomDetail>("POST", `/company/custom-rooms/${encodeURIComponent(id)}/publish`, { confirmed: true }),
  archiveCustomRoom: (id: string) => request<void>("DELETE", `/company/custom-rooms/${encodeURIComponent(id)}`),
  checkCustomRoom: (draft: RoomDraft) => request<{ problems: DraftProblem[] }>("POST", "/company/custom-rooms/check", { draft }),
  previewCustomRoom: (draft: RoomDraft) => request<Room>("POST", "/company/custom-rooms/preview", { draft }),
  previewAnswer: (draft: RoomDraft, puzzleId: string, answer: Answer) =>
    request<{ correct: boolean }>("POST", "/company/custom-rooms/preview/answer", { draft, puzzleId, answer }),
  report: (q: { role: RoleId; customGameId?: string; status?: ShownStatus; from?: string; to?: string }) => {
    const p = new URLSearchParams({ role: q.role });
    if (q.customGameId) p.set("customGameId", q.customGameId);
    if (q.status) p.set("status", q.status);
    if (q.from) p.set("from", q.from);
    // Il giorno finale è incluso tutto: fine giornata in UTC.
    if (q.to) p.set("to", `${q.to}T23:59:59.999Z`);
    return request<Report>("GET", `/company/reports?${p.toString()}`);
  },
};
