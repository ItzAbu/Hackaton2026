// Gestione uniforme degli errori: sempre { error, message }
import type { FastifyInstance } from "fastify";
import { ZodError, type z } from "zod";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public headers?: Record<string, string>,
    /** Campi in più nella risposta, accanto a error e message */
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

// Valida i dati con zod; in caso di errore lancia lo ZodError (gestito sotto)
export function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  return schema.parse(data);
}

/** Per i nomi: niente a capo né caratteri di controllo (finiscono nelle email) */
export const ONE_LINE = [/^[^\p{Cc}\p{Zl}\p{Zp}]*$/u, "a capo e caratteri di controllo non sono ammessi"] as const;

function zodMessage(err: ZodError): string {
  const issue = err.issues[0];
  if (!issue) return "Dati non validi";
  const path = issue.path.join(".");
  return path ? `Campo non valido: ${path} (${issue.message})` : `Dati non validi: ${issue.message}`;
}

export function registerErrorHandler(app: FastifyInstance, spaFallback = false) {
  app.setErrorHandler((err: any, request, reply) => {
    if (err instanceof AppError) {
      if (err.headers) reply.headers(err.headers);
      return reply.status(err.status).send({ error: err.code, message: err.message, ...err.details });
    }
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: "validation_error", message: zodMessage(err) });
    }
    const status: number | undefined = err?.statusCode;
    if (status === 429) {
      const retry = String(err.retryAfter ?? err.headers?.["retry-after"] ?? 60);
      reply.header("Retry-After", retry);
      return reply.status(429).send({ error: "rate_limited", message: "Troppe richieste, riprova tra poco" });
    }
    if (status === 413) {
      if (request.url.includes("/events")) {
        return reply.status(413).send({ error: "too_many_events", message: "Troppi eventi in una chiamata" });
      }
      return reply.status(413).send({ error: "validation_error", message: "Corpo della richiesta troppo grande" });
    }
    if (status === 400 || err?.validation) {
      return reply.status(400).send({ error: "validation_error", message: "Richiesta non valida (corpo o parametri)" });
    }
    if (typeof status === "number" && status >= 400 && status < 500) {
      return reply.status(status).send({ error: "validation_error", message: "Richiesta non valida" });
    }
    request.log.error(err);
    return reply.status(500).send({ error: "internal_error", message: "Errore interno" });
  });

  app.setNotFoundHandler((request, reply) => {
    // In produzione il server serve anche il sito: le pagine diverse da /api ricevono index.html
    if (spaFallback && request.method === "GET" && !request.url.startsWith("/api")) {
      return reply.sendFile("index.html");
    }
    reply.status(404).send({ error: "not_found", message: "Risorsa non trovata" });
  });
}
