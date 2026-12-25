import "dotenv/config"; // prima di leggere DATABASE_URL, chiunque importi per primo questo file
import { PrismaClient } from "@prisma/client";

/**
 * SQLite accetta una scrittura alla volta: con più connessioni, le transazioni di candidati che giocano insieme si bloccano
 * a vicenda e dopo 5 secondi falliscono (8 avvii insieme: 4 errori). Con una connessione sola si mettono in fila.
 */
export function oneWriter(url: string | undefined): string | undefined {
  if (!url?.startsWith("file:") || url.includes("connection_limit=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}connection_limit=1`;
}

export const prisma = new PrismaClient({ datasourceUrl: oneWriter(process.env.DATABASE_URL) });
export type Db = typeof prisma;

/** Scrittura su una riga il cui proprietario è stato cancellato nello stesso momento. */
export const isGone = (err: unknown): boolean => (err as { code?: string }).code === "P2003";

/** Ricerca senza badare alle maiuscole: SQLite lo fa già da solo e non accetta `mode`, Postgres lo vuole scritto. */
export const containsText = (q: string): { contains: string } =>
  ({ contains: q, ...(process.env.DATABASE_URL?.startsWith("postgres") && { mode: "insensitive" }) });
