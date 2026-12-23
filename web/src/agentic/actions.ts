// Azioni del sito (docs/agentic-web.md): la conferma la chiede il motore prima di chiamare run
import { getToken as companyToken } from "../company/api";
import { AgenticError, type SiteAction } from "./types";

const URL_PATH = "/api/company/custom-games";
const TIMEOUT_MS = 15_000;

const unknownOutcome = () =>
  new AgenticError("ACTION_UNKNOWN_OUTCOME", "Esito sconosciuto: controlla in Giochi prima di riprovare");

export function createGameAction(opts: { fetch?: typeof fetch; getToken?: () => string | null } = {}): SiteAction {
  const doFetch = opts.fetch ?? ((input, init) => fetch(input, init));
  const getToken = opts.getToken ?? companyToken;
  return {
    name: "create_game",
    description:
      "Create a custom assessment game for the signed-in company using standard SkillEscape rooms. It saves data on the company account, so the user must confirm it first.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Game name", minLength: 2, maxLength: 60 },
        role: { type: "string", enum: ["sviluppatore", "elettricista"], description: "Job role id" },
        roomIds: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5, description: "Ids of standard rooms of that role, in play order" },
      },
      required: ["name", "role", "roomIds"],
      additionalProperties: false,
    },
    effect: "write",
    target: { method: "POST", url: URL_PATH },
    available: () => !!getToken(),
    async run({ name, role, roomIds }, signal, requestId) {
      const token = getToken();
      if (!token) throw new AgenticError("ACTION_REJECTED", "Accedi come azienda per creare un gioco");
      signal.throwIfAborted(); // non ancora inviata: l'esito è noto
      let res: Response;
      try {
        res = await doFetch(URL_PATH, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...(requestId && { "Idempotency-Key": requestId }),
          },
          body: JSON.stringify({ name, role, roomIds }),
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
        });
      } catch {
        throw unknownOutcome();
      }
      const data = await res.json().catch(() => null);
      if (res.ok) return { status: res.status, id: data?.id, name: data?.name, role: data?.role, roomIds: data?.roomIds };
      if (res.status >= 400 && res.status < 500) {
        const message = typeof data?.message === "string" ? data.message : `Errore ${res.status}`;
        throw new AgenticError(res.status === 400 ? "ACTION_INVALID_ARGS" : "ACTION_REJECTED", message);
      }
      throw unknownOutcome();
    },
  };
}
