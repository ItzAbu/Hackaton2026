// Consenso per le altre origini (docs/agentic-web.md, "Consenso")
import { AgenticError, type Consent, type ConsentRequest, type TraceEvent } from "./types";

export function createConsent(opts: {
  ask(req: ConsentRequest): Promise<boolean>;
  denyOrigins: string[];
  selfOrigin: string;
  onTrace(event: TraceEvent): void;
}): Consent {
  const self = new URL(opts.selfOrigin).origin;
  // Una voce non valida non può combaciare con nessuna origine: si salta
  const denied = new Set(opts.denyOrigins.flatMap((o) => (URL.canParse(o) ? [new URL(o).origin] : [])));
  const granted = new Set<string>();
  const pending = new Map<string, Promise<boolean>>();

  return {
    async ensure(req) {
      const origin = new URL(req.origin).origin;
      if (origin === self) return;
      if (denied.has(origin)) {
        const message = `Origine negata da questo sito: ${origin}`;
        opts.onTrace({ type: "error", code: "ORIGIN_DENIED", message });
        throw new AgenticError("ORIGIN_DENIED", message);
      }
      if (granted.has(origin)) return;
      let answer = pending.get(origin);
      if (!answer) {
        answer = opts
          .ask({ ...req, origin })
          .then((yes) => {
            if (yes) granted.add(origin);
            opts.onTrace({ type: "consent", origin, granted: yes });
            return yes;
          })
          .finally(() => pending.delete(origin));
        pending.set(origin, answer);
      }
      if (!(await answer)) throw new AgenticError("CONSENT_REFUSED", `Consenso rifiutato per ${origin}`);
    },
  };
}
