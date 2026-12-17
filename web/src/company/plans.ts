// Listino SkillEscape: unica fonte dei piani annuali. I candidati usano il servizio gratis.
export type Plan = {
  id: "starter" | "pro" | "enterprise";
  name: string;
  yearlyPriceEur: number;
  /** Candidati al mese; null = illimitati. */
  candidatesPerMonth: number | null;
  /** Giochi inclusi; null = illimitati. */
  games: number | null;
  vr: boolean;
  recommended: boolean;
};

export const PLANS: Plan[] = [
  { id: "starter", name: "Starter", yearlyPriceEur: 490, candidatesPerMonth: 50, games: 3, vr: false, recommended: false },
  { id: "pro", name: "Pro", yearlyPriceEur: 1490, candidatesPerMonth: 250, games: 8, vr: true, recommended: true },
  { id: "enterprise", name: "Enterprise", yearlyPriceEur: 3990, candidatesPerMonth: null, games: null, vr: true, recommended: false },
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
