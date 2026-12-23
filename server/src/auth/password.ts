import bcrypt from "bcryptjs";

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

// Azienda chiusa dall'amministratore: "!" davanti all'hash, come gli account bloccati di Unix. Nessuna password la apre, i token
// già emessi cadono (impronta diversa) e togliendolo torna tutto com'era. Chi riscrive l'hash di un'azienda deve conservarlo.
const CLOSED_MARK = "!";
export const isClosed = (row: { passwordHash: string }) => row.passwordHash.startsWith(CLOSED_MARK);
export const closedHash = (hash: string) => CLOSED_MARK + hash;
export const openHash = (hash: string) => (hash.startsWith(CLOSED_MARK) ? hash.slice(CLOSED_MARK.length) : hash);
/** Filtro Prisma per le aziende chiuse */
export const closedCompany = { passwordHash: { startsWith: CLOSED_MARK } };
export const COMPANY_CLOSED_TEXT = "L'azienda è stata chiusa: l'area aziende non è più disponibile. Può riaprirla solo il gestore della piattaforma";
