// Team dell'azienda: ruoli, che cosa può fare chi è collegato e parti presenti solo sui server con il team.
// I permessi veri li applica il server a ogni richiesta: qui si nasconde soltanto ciò che rifiuterebbe.
import { createContext, useContext } from "react";
import type { TeamRole } from "./types";

export const TEAM_ROLE: Record<TeamRole, { label: string; can: string }> = {
  owner: { label: "Titolare", can: "Può fare tutto, anche gestire team e piano." },
  recruiter: { label: "Selezionatore", can: "Invita candidati, registra le decisioni, crea posizioni, giochi e stanze. Non cancella candidati e non cambia team, piano e dati dell'azienda." },
  viewer: { label: "Sola lettura", can: "Vede candidati, risultati, giochi e report. Non invita, non decide e non cambia nulla." },
};
export type InvitedRole = Exclude<TeamRole, "owner">;
export const INVITED_ROLES: InvitedRole[] = ["recruiter", "viewer"];

export interface Access {
  /** null: non ancora noto */
  role: TeamRole | null;
  email?: string;
  /** Inviti, decisioni, posizioni, giochi e stanze */
  edit: boolean;
  /** Team, piano, dati dell'azienda, cancellazione dei candidati */
  own: boolean;
  /** Il server ha team e posizioni. undefined: non ancora noto */
  hasTeam?: boolean;
}

export const accessOf = (role: TeamRole | null, more: Pick<Access, "email" | "hasTeam"> = {}): Access =>
  ({ role, edit: role === "owner" || role === "recruiter", own: role === "owner", ...more });

/** Lo riempie Shell. Senza, vale come il titolare su un server precedente. */
export const AccessContext = createContext<Access>(accessOf("owner"));
export const useAccess = (): Access => useContext(AccessContext);

/** Permesso che serve per aprire una pagina. Le altre le aprono tutti. */
export function neededFor(path: string): "edit" | "own" | null {
  if (path === "/company/review") return "own";
  return /^\/company\/(games\/(new|ai|[^/]+\/edit)|rooms\/.+)$/.test(path) ? "edit" : null;
}
/** Pagine che un server precedente non ha. */
export const needsTeam = (path: string): boolean => path === "/company/positions" || path === "/company/team";
