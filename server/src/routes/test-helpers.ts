// Aiuti per i test delle rotte (solo test): risposte giuste e sbagliate prese dal catalogo del server.
import { prisma } from "../db/client.js";
import { hashPassword } from "../auth/password.js";
import { solvedLinks } from "../rooms/network/check.js";
import { findPuzzle } from "../rooms/registry.js";
import type { LanguageId, NetworkSolution } from "../rooms/types.js";

type App = { inject: (o: any) => Promise<any> };

/** Risposta corretta dell'enigma nel linguaggio dato, nel formato che invierebbe il client. */
export function correctAnswer(puzzleId: string, language: LanguageId = "python"): unknown {
  const p = findPuzzle(puzzleId);
  if (!p) throw new Error(`enigma sconosciuto ${puzzleId}`);
  const v = p.variants ? (p.variants[language] ?? p.variants.python) : undefined;
  if (v?.accepted) return { code: v.accepted[0] };
  const sol = (v?.solution ?? p.solution) as Record<string, unknown>;
  if ("tolerance" in sol) return { value: sol.value };
  if ("nets" in sol) return { links: solvedLinks(sol as unknown as NetworkSolution) };
  if ("example" in sol) return sol.example;
  return sol;
}

/** Risposta nel formato giusto ma sbagliata. */
export function wrongAnswer(puzzleId: string): unknown {
  const p = findPuzzle(puzzleId);
  if (!p) throw new Error(`enigma sconosciuto ${puzzleId}`);
  switch (p.type) {
    case "choice":
      return { optionId: "zz-sbagliata" };
    case "numeric":
      return { value: -987654 };
    case "sequence":
      return { order: ["nessuno"] };
    case "match":
      return { pairs: [["x", "y"]] };
    case "network":
      return { links: [] };
    case "code-fix":
      return p.variants?.python.accepted ? { code: ["sbagliato"] } : { line: 9999, text: "sbagliato" };
  }
}

export const post = (app: App, url: string, payload?: unknown, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as any, headers });
export const get = (app: App, url: string, headers: Record<string, string> = {}) => app.inject({ method: "GET", url, headers });

/** Azienda nuova (email con prefisso, per la pulizia) e intestazione di autorizzazione. */
// La registrazione diretta delle aziende è chiusa (si passa dalla richiesta azienda):
// nei test l'azienda si crea nel DB e si entra con il login. Piano senza limiti: quelli veri li prova services/plans.test.ts.
export async function registerCompany(app: App, email: string, name = "Test Srl") {
  const password = "una-password-lunga";
  await prisma.company.create({ data: { name, email: email.toLowerCase(), plan: "enterprise", passwordHash: await hashPassword(password) } });
  const res = await post(app, "/api/login", { email, password });
  if (res.statusCode !== 200) throw new Error(`login ${res.statusCode} ${res.body}`);
  return { authorization: `Bearer ${res.json().company}` };
}

/** Crea un candidato e restituisce id e percorso /api/play/<token>. */
export async function createCandidate(app: App, auth: Record<string, string>, name = "Giulia Rossi", email = "giulia@example.com") {
  const res = await post(app, "/api/candidates", { name, email }, auth);
  if (res.statusCode !== 201) throw new Error(`candidato ${res.statusCode} ${res.body}`);
  return { id: res.json().id as string, play: "/api/play/" + res.json().inviteUrl.split("/play/")[1] };
}

/** Consenso e avvio con il linguaggio dato; restituisce il sessionId. */
export async function consentAndStart(app: App, play: string, language = "python"): Promise<string> {
  const info = await get(app, play);
  const c = await post(app, `${play}/consent`, { accepted: true, version: info.json().consent.version });
  if (c.statusCode !== 204) throw new Error(`consenso ${c.statusCode}`);
  const s = await post(app, `${play}/start`, { language });
  if (s.statusCode !== 200) throw new Error(`start ${s.statusCode} ${s.body}`);
  return s.json().sessionId;
}

/** Apre la stanza e risolve tutti i suoi enigmi; restituisce l'ultima risposta. */
export async function solveRoom(app: App, play: string, roomId: string, language: LanguageId = "python") {
  const room = await get(app, `${play}/rooms/${roomId}`);
  if (room.statusCode !== 200) throw new Error(`stanza ${roomId}: ${room.statusCode} ${room.body}`);
  let last: any = null;
  for (const p of room.json().puzzles as { id: string; solved: boolean }[]) {
    if (p.solved) continue;
    const res = await post(app, `${play}/rooms/${roomId}/answers`, { puzzleId: p.id, answer: correctAnswer(p.id, language) });
    if (res.statusCode !== 200 || !res.json().correct) throw new Error(`risposta ${p.id}: ${res.statusCode} ${res.body}`);
    last = res.json();
  }
  return { room: room.json(), last };
}
