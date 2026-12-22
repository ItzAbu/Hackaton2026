// Contenuti riservati all'amministratore (mercato, business plan, aggiornamenti, guida per sviluppatori): JSON accanto al codice.
import { z } from "zod";
// Import statici: così i file finiscono anche nel pacchetto della funzione Netlify
import businessPlan from "./content/business-plan.json" with { type: "json" };
import developer from "./content/developer.json" with { type: "json" };
import market from "./content/market.json" with { type: "json" };
import updates from "./content/updates.json" with { type: "json" };

const figure = z.object({
  label: z.string(),
  value: z.number().nullable(),
  unit: z.string(),
  kind: z.enum(["dato", "ipotesi", "calcolo"]),
  source: z.string(),
  url: z.url({ protocol: /^https$/ }).nullable(),
  date: z.string(),
  reliability: z.enum(["alta", "media", "bassa"]),
});

export const contentSchema = z.object({
  updatedAt: z.iso.date(),
  summary: z.string(),
  sections: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      text: z.string(),
      figures: z.array(figure),
      table: z.object({ columns: z.array(z.string()), rows: z.array(z.array(z.string())) }).nullable(),
    }),
  ),
});

export const contents = new Map<string, unknown>([
  ["market", market],
  ["business-plan", businessPlan],
  ["updates", updates],
  ["developer", developer],
]);
