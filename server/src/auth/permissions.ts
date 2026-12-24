// Permessi del team dell'azienda: tabella unica, applicata da app.authenticate a ogni richiesta (docs/api-contract.md, "Team dell'azienda").
export type TeamRole = "owner" | "recruiter" | "viewer";

/** Ruolo minimo per ogni rotta con accesso azienda. Una rotta che non è qui è solo dell'owner (e fa fallire team.test.ts). */
export const COMPANY_ROUTES: Readonly<Record<string, TeamRole>> = {
  // Azienda e team
  "GET /api/auth/me": "viewer",
  "PATCH /api/auth/me": "owner",
  "POST /api/auth/password": "owner",
  "GET /api/company/members": "viewer",
  "POST /api/company/members": "owner",
  "POST /api/company/members/:id/renew": "owner",
  "PATCH /api/company/members/:id": "owner",
  "DELETE /api/company/members/:id": "owner",
  "GET /api/company/plan": "owner",
  "POST /api/company/plan/request": "owner",
  "GET /api/company/review": "owner",
  "PUT /api/company/review": "owner",

  // Candidati
  "GET /api/candidates": "viewer",
  "GET /api/candidates/:id": "viewer",
  "POST /api/candidates": "recruiter",
  "PATCH /api/candidates/:id": "recruiter",
  "DELETE /api/candidates/:id": "owner",
  "PUT /api/candidates/:id/decision": "recruiter",
  "DELETE /api/candidates/:id/decision": "recruiter",
  "POST /api/candidates/:id/requests/review/close": "recruiter",
  "GET /api/candidates/:id/access": "recruiter",
  "GET /api/candidates/:id/qr": "recruiter", // con il QR code si può giocare
  "POST /api/candidates/:id/send": "recruiter",
  "POST /api/candidates/:id/renew": "recruiter",

  // Posizioni, giochi e report
  "GET /api/company/positions": "viewer",
  "POST /api/company/positions": "recruiter",
  "PATCH /api/company/positions/:id": "recruiter",
  "DELETE /api/company/positions/:id": "recruiter",
  "GET /api/company/games": "viewer",
  "GET /api/company/games/:role": "viewer",
  "GET /api/company/reports": "viewer",
  "GET /api/company/custom-games": "viewer",
  "POST /api/company/custom-games": "recruiter",
  "PUT /api/company/custom-games/:id": "recruiter",
  "DELETE /api/company/custom-games/:id": "recruiter",

  // Stanze: a viewer solo l'elenco. Bozze e modelli hanno le risposte, anteprima e controllo servono a chi scrive
  "GET /api/company/custom-rooms": "viewer",
  "GET /api/company/custom-rooms/:id": "recruiter",
  "POST /api/company/custom-rooms": "recruiter",
  "PUT /api/company/custom-rooms/:id": "recruiter",
  "DELETE /api/company/custom-rooms/:id": "recruiter",
  "POST /api/company/custom-rooms/:id/publish": "recruiter",
  "POST /api/company/custom-rooms/check": "recruiter",
  "POST /api/company/custom-rooms/preview": "recruiter",
  "POST /api/company/custom-rooms/preview/answer": "recruiter",
  "GET /api/company/room-environments": "recruiter",
  "GET /api/company/room-templates": "recruiter",
  "GET /api/company/ai": "recruiter",
  "POST /api/company/ai/chat/completions": "recruiter",
};

const LEVEL: Record<TeamRole, number> = { viewer: 0, recruiter: 1, owner: 2 };

/** Voce della tabella per una rotta: si usa l'indirizzo registrato, non quello scritto da chi chiama. HEAD vale come GET. */
export const routeKey = (method: string, url = "") => `${method === "HEAD" ? "GET" : method} ${url.replace(/\/$/, "")}`;

export const canUse = (role: TeamRole, key: string) => LEVEL[role] >= LEVEL[COMPANY_ROUTES[key] ?? "owner"];
