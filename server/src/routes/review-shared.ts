// Parti comuni delle recensioni (azienda e candidato)
import { z } from "zod";

export const reviewBody = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export function reviewView(r: { rating: number; comment: string | null; createdAt: Date; updatedAt: Date }) {
  return {
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}
