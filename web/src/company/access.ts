// Accesso unico: token salvati, area di destinazione e chiamata a POST /api/login.
import { ApiError } from "./candidate/api";

const KEYS = { admin: "adminToken", company: "companyToken", candidate: "candidateToken" } as const;
const AREAS = Object.keys(KEYS) as (keyof typeof KEYS)[];

export type Tokens = Partial<Record<keyof typeof KEYS, string>>;

export function destination(tokens: Tokens, next: string | null): string | null {
  if (tokens.admin) return "/admin";
  if (tokens.company) return "/company";
  if (tokens.candidate) return next === "company" ? "/candidate/company" : "/candidate";
  return null;
}

export function storedTokens(): Tokens {
  return Object.fromEntries(AREAS.map((a) => [a, localStorage.getItem(KEYS[a]) ?? undefined]));
}

export function clearAllTokens(): void {
  for (const a of AREAS) localStorage.removeItem(KEYS[a]);
}

export function saveTokens(tokens: Tokens): void {
  clearAllTokens();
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
