// Filtri e ordine dell'elenco candidati restano nell'indirizzo; il testo cercato (nome o email)
// resta solo in memoria, per non finire nella cronologia e nei log.
export const LIST_PATH = "/company/candidates";

const PARAMS = { status: "stato", game: "filtro", position: "posizione", decision: "decisione", requests: "richieste", sort: "ordine" } as const;
export type ListFilters = Record<keyof typeof PARAMS, string | null>;
/** Valori di partenza: non si scrivono nell'indirizzo. */
const isDefault = (v: string | null) => !v || v === "all" || v === "recent";
const entries = Object.entries(PARAMS) as [keyof ListFilters, string][];

export const readFilters = (search: string): ListFilters => {
  const p = new URLSearchParams(search);
  return Object.fromEntries(entries.map(([k, name]) => [k, p.get(name)])) as ListFilters;
};
/** Parte dell'indirizzo con i soli filtri diversi da quelli di partenza. */
export function filterSearch(f: ListFilters): string {
  const p = new URLSearchParams();
  for (const [k, name] of entries) if (!isDefault(f[k])) p.set(name, f[k]!);
  return p.size ? `?${p}` : "";
}
/** Cambia i soli filtri: gli altri parametri dell'indirizzo restano. */
export function withFilters(search: string, f: ListFilters): string {
  const next = new URLSearchParams(search);
  for (const [, name] of entries) next.delete(name);
  new URLSearchParams(filterSearch(f)).forEach((v, k) => next.set(k, v));
  return next.size ? `?${next}` : "";
}

let last = { search: "", query: "" };

export function rememberList(search: string, query: string): void {
  last = { search, query };
}
/** Indirizzo per tornare all'elenco com'era. */
export const listPath = (): string => LIST_PATH + last.search;
/** Testo cercato, se si torna alla stessa vista. */
export const rememberedQuery = (search: string): string => (search === last.search ? last.query : "");
