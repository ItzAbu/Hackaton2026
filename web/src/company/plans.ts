// Listino SkillEscape per le pagine; i limiti li applica server/src/services/plans.ts e un test confronta i due elenchi.
// I candidati usano il servizio gratis.
import type { PlanResource, PlanView } from "./types";

export type Plan = {
  id: "starter" | "pro" | "enterprise";
  name: string;
  yearlyPriceEur: number;
  /** Candidati al mese; null = illimitati. */
  candidatesPerMonth: number | null;
  /** Giochi inclusi; null = illimitati. */
  games: number | null;
  /** Stanze scritte dall'azienda, non archiviate; null = illimitate. */
  rooms: number | null;
  /** Creazioni al mese con la nostra IA (supplemento). */
  aiPerMonth: number;
  recommended: boolean;
};

export const PLANS: Plan[] = [
  { id: "starter", name: "Starter", yearlyPriceEur: 490, candidatesPerMonth: 50, games: 3, rooms: 5, aiPerMonth: 10, recommended: false },
  { id: "pro", name: "Pro", yearlyPriceEur: 1490, candidatesPerMonth: 250, games: 8, rooms: 20, aiPerMonth: 50, recommended: true },
  { id: "enterprise", name: "Enterprise", yearlyPriceEur: 3990, candidatesPerMonth: null, games: null, rooms: null, aiPerMonth: 200, recommended: false },
];

/** Prezzo in italiano, es. "€ 1.490 / anno". */
export function formatPrice(eur: number): string {
  return `€ ${new Intl.NumberFormat("it-IT", { useGrouping: true, maximumFractionDigits: 0 }).format(eur).replace(/\u00a0/g, " ")} / anno`;
}

export function formatCandidates(p: Plan): string {
  return p.candidatesPerMonth === null ? "Candidati illimitati" : `${p.candidatesPerMonth} candidati al mese`;
}

export function formatGames(p: Plan): string {
  return p.games === null ? "Giochi illimitati" : `${p.games} giochi`;
}

export function formatRooms(p: Plan): string {
  return p.rooms === null ? "Stanze tue illimitate" : `${p.rooms} stanze scritte da te`;
}

export const planName = (id: string): string => PLANS.find((p) => p.id === id)?.name ?? id;

/** Un giorno senza ora ("2027-01-01"), es. "1 gennaio 2027". */
export const formatDay = (day: string): string => new Date(day).toLocaleDateString("it-IT", { dateStyle: "long", timeZone: "UTC" });

export const RESOURCE_LABEL: Record<PlanResource, string> = {
  invites: "Inviti di questo mese",
  games: "Giochi attivi",
  rooms: "Stanze scritte dall'azienda",
  aiCreations: "Creazioni con l'IA di questo mese",
};

/** Avviso dall'80% del limite in su; null = niente da dire. */
export function planWarning(plan: PlanView, resource: PlanResource): string | null {
  if (plan.planStatus === "suspended") return "L'abbonamento è sospeso: non puoi creare inviti, giochi o stanze. Chi è già invitato può giocare.";
  const { used, max } = plan.usage[resource];
  if (max === null || used < max * 0.8) return null;
  const count = `${RESOURCE_LABEL[resource]}: ${used} su ${max}.`;
  if (used < max) return count;
  const next = resource === "games" ? "Per crearne altri archiviane uno" : resource === "rooms" ? "Per crearne altre archiviane una" : `Hai finito i posti: il conto riparte il ${formatDay(plan.resetsOn)}`;
  return `${count} ${next} o chiedi un piano più grande.`;
}
