import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { singleLoginLimit } from "../middleware/rate-limit.js";
import { hashPassword, verifyPassword } from "./password.js";
import { signToken } from "./plugin.js";

const loginBody = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

// Hash fittizio: le righe mancanti costano quanto quelle reali
const dummyHash = hashPassword("password-fittizia-non-valida");

// bcryptjs occupa l'unico thread: un login alla volta (tre confronti insieme), gli altri aspettano il turno.
// Oltre MAX_WAITING si rifiuta prima di guardare l'email, quindi la risposta non dice se esiste
const MAX_WAITING = 100;
let waiting = 0;
let turn: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (waiting >= MAX_WAITING) throw new AppError(429, "rate_limited", "Troppe richieste, riprova tra poco", { "Retry-After": "10" });
  waiting++;
  const run = turn.then(work).finally(() => waiting--);
  turn = run.catch(() => {});
  return run;
}

// Login unico del sito: risponde con i token di tutti i ruoli che la password apre
export async function loginRoutes(app: FastifyInstance) {
  app.post("/login", { config: { rateLimit: singleLoginLimit } }, async (request) => {
    const { email, password } = parse(loginBody, request.body);
    const rows = await Promise.all([
      prisma.admin.findUnique({ where: { email } }),
      prisma.candidateAccount.findUnique({ where: { email }, include: { ownedCompany: { select: { id: true } } } }),
      prisma.company.findUnique({ where: { email } }),
    ]);
    // Sempre tre verifiche: il tempo di risposta non rivela quali account esistono
    const [adminOk, candidateOk, companyOk] = await inTurn(() =>
      Promise.all(rows.map(async (row) => (await verifyPassword(password, row ? row.passwordHash : await dummyHash)) && !!row)),
    );
    const [admin, account, company] = rows;
    if (adminOk) return { admin: signToken(app, admin!.id, "admin") };

    const companyId = companyOk ? company!.id : candidateOk ? account!.ownedCompany?.id : undefined;
    if (!candidateOk && !companyId) throw new AppError(401, "unauthorized", "Email o password non corretti");
    return {
      ...(companyId && { company: signToken(app, companyId, "company") }),
      ...(candidateOk && { candidate: signToken(app, account!.id, "candidate") }),
    };
  });
}
