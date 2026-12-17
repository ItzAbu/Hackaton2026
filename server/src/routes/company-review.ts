// Recensione del servizio da parte dell'azienda (/api/company)
import type { FastifyInstance } from "fastify";
import { prisma } from "../db/client.js";
import { parse } from "../middleware/errors.js";
import { companyLimit } from "../middleware/rate-limit.js";
import { reviewBody, reviewView } from "./review-shared.js";

export async function companyReviewRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };

  app.get("/review", auth, async (request) => {
    const review = await prisma.review.findUnique({ where: { companyId: request.companyId } });
    return { review: review ? reviewView(review) : null };
  });

  // L'azienda è cliente: nessun vincolo di completamento
  app.put("/review", auth, async (request) => {
    const body = parse(reviewBody, request.body);
    const review = await prisma.review.upsert({
      where: { companyId: request.companyId },
      create: { authorType: "company", companyId: request.companyId, rating: body.rating, comment: body.comment },
      update: { rating: body.rating, comment: body.comment },
    });
    return { review: reviewView(review) };
  });
}
