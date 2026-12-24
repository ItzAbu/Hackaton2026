// Azioni del sito (docs/agentic-web.md): la conferma la chiede il motore, o la scheda del piano, prima di chiamare run
import { getToken as companyToken } from "../company/api";
import { AgenticError, type SiteAction } from "./types";

const TIMEOUT_MS = 15_000;

/** Un solo tentativo. 4xx: rifiutata. Tutto il resto dopo l'invio: esito sconosciuto */
async function post(url: string, body: object, opts: {
  fetch?: typeof fetch;
  signal: AbortSignal;
  requestId?: string;
  token?: string;
  unknown: string;
}): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const unknownOutcome = () => new AgenticError("ACTION_UNKNOWN_OUTCOME", opts.unknown);
  opts.signal.throwIfAborted(); // non ancora inviata: l'esito è noto
  let res: Response;
  try {
    res = await (opts.fetch ?? fetch)(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(opts.token && { Authorization: `Bearer ${opts.token}` }),
        ...(opts.requestId && { "Idempotency-Key": opts.requestId }),
      },
      body: JSON.stringify(body),
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.any([opts.signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
  } catch {
    throw unknownOutcome();
  }
  const data = await res.json().catch(() => null);
  if (res.ok) return { status: res.status, data };
  if (res.status >= 400 && res.status < 500) {
    const message = typeof data?.message === "string" ? data.message : `Errore ${res.status}`;
    throw new AgenticError(res.status === 400 ? "ACTION_INVALID_ARGS" : "ACTION_REJECTED", message);
  }
  throw unknownOutcome();
}

/** roles: id dei ruoli letti dal server */
export function createGameAction(opts: { roles: string[]; fetch?: typeof fetch; getToken?: () => string | null }): SiteAction {
  const getToken = opts.getToken ?? companyToken;
  const url = "/api/company/custom-games";
  return {
    name: "create_game",
    description:
      "Create a custom assessment game for the signed-in company using standard SkillEscape rooms. It saves data on the company account, so the user must confirm it first.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Game name", minLength: 2, maxLength: 60 },
        role: { type: "string", enum: opts.roles, description: "Job role id" },
        roomIds: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5, description: "Ids of standard rooms of that role, in play order" },
      },
      required: ["name", "role", "roomIds"],
      additionalProperties: false,
    },
    effect: "write",
    target: { method: "POST", url },
    available: () => opts.roles.length > 0 && !!getToken(),
    async run({ name, role, roomIds }, signal, requestId) {
      const token = getToken();
      if (!token) throw new AgenticError("ACTION_REJECTED", "Accedi come azienda per creare un gioco");
      const { status, data } = await post(url, { name, role, roomIds }, {
        fetch: opts.fetch, signal, requestId, token, unknown: "Esito sconosciuto: controlla in Giochi prima di riprovare",
      });
      return { status, id: data?.id, name: data?.name, role: data?.role, roomIds: data?.roomIds };
    },
  };
}

/**
 * Le due stanze di prova, senza account. Chi ha il collegamento entra nella partita: va solo alla pagina con `onLink`,
 * mai nella ricevuta, che finisce nella traccia e nei messaggi al modello.
 */
export function startPracticeAction(opts: { roles: string[]; onLink(link: string): void; fetch?: typeof fetch }): SiteAction {
  const url = "/api/demo";
  return {
    name: "start_practice",
    description:
      "Prepare a free practice game for a job role, without an account: two fixed practice rooms, not the rooms of the plan. The user must confirm it first; then the page shows the button to enter.",
    parameters: {
      type: "object",
      properties: { role: { type: "string", enum: opts.roles, description: "Job role id" } },
      required: ["role"],
      additionalProperties: false,
    },
    effect: "write",
    target: { method: "POST", url },
    available: () => opts.roles.length > 0,
    async run({ role }, signal, requestId) {
      const unknown = "Esito sconosciuto: la prova potrebbe non essere pronta";
      const { status, data } = await post(url, { role }, { fetch: opts.fetch, signal, requestId, unknown });
      if (typeof data?.token !== "string" || !data.token) throw new AgenticError("ACTION_UNKNOWN_OUTCOME", unknown);
      opts.onLink(`/play/${encodeURIComponent(data.token)}`);
      return { status, role, ready: true };
    },
  };
}
