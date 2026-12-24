// Interruttori della nostra IA, cambiati dall'amministratore: valgono subito e su ogni istanza, perché si leggono a ogni richiesta.
import { prisma } from "../db/client.js";

export const AI_TARGETS = ["companies", "guide"] as const;
export type AiTarget = (typeof AI_TARGETS)[number];

/** Accesa finché l'amministratore non la spegne. */
export async function aiSwitchOn(target: AiTarget): Promise<boolean> {
  return (await prisma.aiSwitch.findFirst({ where: { target }, orderBy: { id: "desc" } }))?.on ?? true;
}
