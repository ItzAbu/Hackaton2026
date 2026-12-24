// Accesso unico: token salvati, area di destinazione e chiamata a POST /api/login.
import { ApiError } from "./candidate/api";
import { clearByok } from "../agentic/byok";
import { navigate } from "./router";

const KEYS = { admin: "adminToken", company: "companyToken", candidate: "candidateToken" } as const;
const AREAS = Object.keys(KEYS) as (keyof typeof KEYS)[];

export type Tokens = Partial<Record<keyof typeof KEYS, string>>;

// ?next valido solo se è un percorso interno: niente "//", "/\", schemi, caratteri di controllo.
export function safeNext(next: string | null): string | null {
  if (!next || next[0] !== "/" || next[1] === "/" || next[1] === "\\") return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return null;
  if (/^\/login(?:[/?#]|$)/.test(next)) return null;
  return next;
}

function areaOf(path: string): keyof typeof KEYS | null {
  const p = path.split(/[?#]/)[0];
  return AREAS.find((a) => p === `/${a}` || p.startsWith(`/${a}/`)) ?? null;
}

// Pagina chiesta con ?next, solo se questo account può aprirla (il vecchio "company" vale per il candidato).
export function requested(tokens: Tokens, next: string | null): string | null {
  if (next === "company") return tokens.candidate && !tokens.admin && !tokens.company ? "/candidate/company" : null;
  const n = safeNext(next);
  if (!n) return null;
  const area = areaOf(n);
  return !area || tokens[area] ? n : null;
}

export function destination(tokens: Tokens, next: string | null): string | null {
  const r = requested(tokens, next);
  if (r) return r;
  if (tokens.admin) return "/admin";
  if (tokens.company) return "/company";
  if (tokens.candidate) return "/candidate";
  return null;
}

// Va al login ricordando la pagina attuale, una volta sola (replace: Indietro non rimbalza).
export function goLogin(): void {
  if (location.pathname === "/login") return;
  const here = location.pathname + location.search;
  navigate(here === "/" ? "/login" : `/login?next=${encodeURIComponent(here)}`, true);
}

export function storedTokens(): Tokens {
  return Object.fromEntries(AREAS.map((a) => [a, localStorage.getItem(KEYS[a]) ?? undefined]));
}

const removeTokens = () => AREAS.forEach((a) => localStorage.removeItem(KEYS[a]));

/** Uscita: con gli accessi va via anche la chiave IA, o la userebbe chi entra dopo su questo browser. */
export function clearAllTokens(): void {
  removeTokens();
  clearByok();
}

export function saveTokens(tokens: Tokens): void {
  removeTokens(); // la chiave IA resta: a sessione scaduta rientra la stessa azienda
  for (const a of AREAS) {
    const t = tokens[a];
    if (t) localStorage.setItem(KEYS[a], t);
  }
}

export async function login(email: string, password: string): Promise<Tokens> {
  let res: Response;
  try {
    res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new ApiError(0, "network", "Server non raggiungibile. Riprova tra poco.");
  }
  const data = (await res.json().catch(() => null)) as (Tokens & { error?: string; message?: string }) | null;
  if (!res.ok || !data) {
    throw new ApiError(res.status, data?.error ?? "error", data?.message ?? `Errore ${res.status}`);
  }
  return data;
}
