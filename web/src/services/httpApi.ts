// Proposta multi-stanza, da allineare al contratto quando il backend conferma.
import { ApiError, type ApiErrorCode } from "../types/api";
import type { GameApi } from "./gameApi";

const BASE = "/api";
const TIMEOUT_MS = 20_000;
const lost = () => new ApiError(0, "network_error", "Connessione al server non riuscita.");

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const signal = AbortSignal.timeout?.(TIMEOUT_MS); // browser vecchi: senza scadenza
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      keepalive: method === "POST" && path.endsWith("/events"),
    });
  } catch {
    throw lost();
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (json === null && signal?.aborted) throw lost(); // risposta rimasta a metà
  if (!res.ok) {
    const retry = Number(res.headers.get("Retry-After")) || undefined;
    const code = (json?.error ?? "validation_error") as ApiErrorCode;
    throw new ApiError(res.status, code, json?.message ?? `Errore ${res.status}`, retry);
  }
  return json as T;
}

const p = (token: string) => `/play/${encodeURIComponent(token)}`;
const r = (token: string, roomId: string) => `${p(token)}/rooms/${encodeURIComponent(roomId)}`;

export const httpApi: GameApi = {
  getPlay: (token) => request("GET", p(token)),
  consent: (token, version) => request("POST", `${p(token)}/consent`, { accepted: true, version }),
  start: (token, language) => request("POST", `${p(token)}/start`, { language }),
  getRoom: (token, roomId) => request("GET", r(token, roomId)),
  answer: (token, roomId, puzzleId, answer) => request("POST", `${r(token, roomId)}/answers`, { puzzleId, answer }),
  hint: (token, roomId, puzzleId) => request("POST", `${r(token, roomId)}/hint`, { puzzleId }),
  pause: (token, roomId) => request("POST", `${r(token, roomId)}/pause`),
  resume: (token, roomId) => request("POST", `${r(token, roomId)}/resume`),
  sendEvents: (token, sessionId, events) => request("POST", `${p(token)}/events`, { sessionId, events }),
  finish: (token) => request("POST", `${p(token)}/finish`),
  feedback: (token, votes) => request("POST", `${p(token)}/feedback`, votes),
  report: (token) => request("GET", `${p(token)}/report`),
  requests: (token) => request("GET", `${p(token)}/requests`),
  request: (token, kind) => request("POST", `${p(token)}/requests`, { kind }),
};
