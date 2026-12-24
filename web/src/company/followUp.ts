// Versione 4: decisione umana, richieste del candidato, tempo in più. Etichette e regole usate da più pagine.
import type { CandidateRequest, RequestKind } from "../types/api";
import type { CandidateListItem, CandidateStatus, DecisionOutcome, ExtraTime } from "./types";

export const OUTCOME_LABEL: Record<DecisionOutcome, string> = { advance: "Avanti", hold: "In attesa", stop: "Non prosegue" };
export const OUTCOMES = Object.keys(OUTCOME_LABEL) as DecisionOutcome[];

export const REASON_MIN = 3;
export const REASON_MAX = 500;

/** La prova è finita, anche con zero punti: da qui si può decidere. */
export const isOver = (c: { status: CandidateStatus }): boolean => c.status === "finished" || c.status === "expired";

/** Filtro dell'elenco: un esito, oppure "none" per chi ha finito e aspetta una decisione. */
export type DecisionFilter = DecisionOutcome | "none";
export const DECISION_FILTERS: Record<DecisionFilter, string> = { none: "Da decidere", ...OUTCOME_LABEL };
export const matchesDecision = (c: CandidateListItem, f: DecisionFilter): boolean =>
  f === "none" ? isOver(c) && !c.decision : c.decision === f;

const REQUEST_LABEL: Record<RequestKind, string> = { review: "Revisione", deletion: "Cancellazione dei dati" };

export const openRequests = (c: { requests?: CandidateRequest[] }): CandidateRequest[] => (c.requests ?? []).filter((r) => r.status === "open");
/** "Revisione, Cancellazione dei dati"; vuoto se non c'è nulla da evadere. */
export const openRequestsText = (c: { requests?: CandidateRequest[] }): string => openRequests(c).map((r) => REQUEST_LABEL[r.kind]).join(", ");
export const wantsDeletion = (c: { requests?: CandidateRequest[] }): boolean => openRequests(c).some((r) => r.kind === "deletion");

export const EXTRA_TIMES: ExtraTime[] = [0, 25, 50];
/** "+25% di tempo"; null se il tempo è quello normale o non si conosce. */
export const extraTimeText = (pct: ExtraTime | undefined): string | null => (pct ? `+${pct}% di tempo` : null);

const ACTION_LABEL: Record<string, string> = {
  view: "ha aperto il dettaglio",
  decision: "ha registrato la decisione",
  decision_removed: "ha tolto la decisione",
  request_closed: "ha chiuso la richiesta di revisione",
  extra_time: "ha cambiato il tempo in più",
  renew: "ha rinnovato l'invito",
  send: "ha mandato l'invito per email",
};
export const actionText = (action: string): string => ACTION_LABEL[action] ?? "altra azione";
