// Filtri e ordine dell'elenco candidati restano nell'indirizzo; il testo cercato (nome o email)
// resta solo in memoria, per non finire nella cronologia e nei log.
export const LIST_PATH = "/company/candidates";

let last = { search: "", query: "" };

export function rememberList(search: string, query: string): void {
  last = { search, query };
}
/** Indirizzo per tornare all'elenco com'era. */
export const listPath = (): string => LIST_PATH + last.search;
/** Testo cercato, se si torna alla stessa vista. */
export const rememberedQuery = (search: string): string => (search === last.search ? last.query : "");
