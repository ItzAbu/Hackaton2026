// @vitest-environment jsdom
// Posizioni e team nell'area aziende: che cosa vede ogni ruolo, gioco bloccato dalla posizione, server precedente.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TeamInvitePage } from "./candidate/TeamInvitePage";
import { CompanyPages } from "./CompanyPages";
import { listTable } from "./listCsv";
import { positionState } from "./positions";
import { RoomNumbers } from "./reports/ReportsPage";
import type { CandidateListItem, Position, TeamRole } from "./types";

const AT = "2026-12-23T10:00:00Z";
const person = (more: Partial<CandidateListItem> = {}): CandidateListItem => ({
  id: "a", name: "Anna", email: "anna@example.com", status: "finished", role: "elettricista", createdAt: AT, startedAt: AT, finishedAt: AT, durationSec: 60,
  solvedCount: 1, totalPuzzles: 2, score: { total: 5, max: 10 }, inviteUrl: null, ...more,
});
const position = (more: Partial<Position> = {}): Position => ({
  id: "p", title: "Elettricista Torino", role: "elettricista", customGameId: null, customGameName: null, closesAt: null, status: "open", createdAt: AT, counts: { invited: 2, completed: 1 }, ...more,
});
/** Schede che un server precedente non ha. */
const newLinks = (box: Element) => [...box.querySelectorAll('a[href="/company/positions"], a[href="/company/team"]')];

let root: Root, box: HTMLElement, calls: [string, string, unknown][], role: TeamRole | "old", preview: number;
const token = (body: object) => `x.${btoa(JSON.stringify(body))}.x`;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  calls = []; role = "owner"; preview = 200;
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("skillescape.lang", "it");
  vi.stubGlobal("confirm", () => true);
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined;
    calls.push([method, url, body]);
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    const missing = json({ error: "not_found", message: "Non trovato" }, 404);
    if (url === "/api/auth/me") return json({ company: { id: "c", name: "Acme", email: "hr@acme.it" }, ...(role !== "old" && { member: { email: role === "owner" ? "hr@acme.it" : "leo@acme.it", role } }) });
    if (url === "/api/candidates" && method === "POST" && role === "viewer") return json({ error: "forbidden", message: "No" }, 403);
    if (url === "/api/candidates" && method === "POST") return json({ ...person(), ...body, inviteUrl: "https://x/play/1", expiresAt: "2099-01-01T10:00:00Z", roomsTotal: 5, timeSec: 3000 }, 201);
    if (url === "/api/candidates") return json({ candidates: role === "old" ? [person()] : [person({ position: { id: "p", title: "Elettricista Torino" } }), person({ id: "b", name: "Bruno", status: "invited", inviteExpiresAt: "2020-01-01T10:00:00Z", position: null })] });
    if (url === "/api/candidates/a") return json({ candidate: person({ position: { id: "p", title: "Elettricista Torino" } }), session: null, score: null, puzzles: null, metrics: null, timeline: null });
    if (url === "/api/company/games") return json({ games: [{ id: "sviluppatore", title: "Sviluppatore", rooms: [], skills: [], totalSec: 0, playedCount: 0 }] });
    if (url === "/api/company/custom-games") return json({ games: [] });
    if (url === "/api/company/positions" && role !== "old") return json({ positions: [position(), position({ id: "q", title: "Vecchia", closesAt: "2020-01-31" })] });
    if (url === "/api/company/members" && method === "GET") return json({ members: [{ id: "m", email: "leo@acme.it", role: "viewer", status: "active", invitedAt: "2026-12-20T10:00:00Z", joinedAt: "2026-12-21T10:00:00Z", inviteExpiresAt: null }] });
    if (url === "/api/company/members/m") return json({ member: { id: "m", email: "leo@acme.it", role: "recruiter" } });
    if (url === "/api/candidate/team/preview") return preview === 200 ? json({ companyName: "Acme", role: "viewer", email: "leo@acme.it" }) : json({ error: "x", message: "x" }, preview);
    return missing;
  });
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.unstubAllGlobals();
});

const show = async (node: ReactNode) => {
  await act(async () => root.render(node));
  await act(async () => { await new Promise((r) => setTimeout(r)); });
};
/** La pagina intera, con la barra, vista da un ruolo. */
async function open(as: typeof role, url: string) {
  role = as;
  localStorage.setItem("companyToken", token({ sub: "c", ...(as !== "owner" && as !== "old" && { member: "m" }) }));
  history.replaceState(null, "", url);
  await show(<CompanyPages key={as + url} path={url.split("?")[0]!} signedIn />);
}
const actions = () => [...box.querySelectorAll("a, button")].map((e) => e.textContent!.trim());
const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent!.startsWith(label));
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click());
  await act(async () => { await new Promise((r) => setTimeout(r)); });
};
const field = <T extends HTMLInputElement | HTMLSelectElement>(label: string, tag: string) =>
  [...box.querySelectorAll("form label")].find((l) => l.textContent!.startsWith(label))?.querySelector<T>(tag) ?? null;
const type = (el: HTMLInputElement | HTMLSelectElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el) as object, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
});

it("sola lettura: niente inviti, rinnovi, creazioni o pagine che il server rifiuta, e nessuna chiamata vietata", async () => {
  await open("viewer", "/company/candidates");
  expect(box.textContent).toContain("Bruno");
  expect(actions().filter((a) => /Invita|Rinnova|Copia link/.test(a))).toEqual([]);
  await open("viewer", "/company/games");
  expect(actions().filter((a) => /Invita|Crea|Modifica|Archivia/.test(a))).toEqual([]);
  await open("viewer", "/company/candidates/a");
  expect(actions().filter((a) => /Cancella|Salva/.test(a))).toEqual([]);
  expect(box.textContent).not.toContain("Chi ha visto questi dati");
  await open("viewer", "/company/positions");
  expect(box.textContent).toContain("Elettricista Torino");
  expect(actions().filter((a) => /Invita|Apri una|Modifica|Chiudi|Elimina/.test(a))).toEqual([]);
  for (const path of ["/company/games/new", "/company/games/ai", "/company/rooms/r/edit", "/company/review"]) {
    await open("viewer", path);
    expect(box.textContent).toContain("non permette di aprire questa pagina");
  }
  expect(calls.map((c) => c[1]).filter((u) => /plan|review|\/ai|qr|access|custom-rooms|environments/.test(u))).toEqual([]);
});

it("selezionatore: invita ma non cancella candidati e non legge il piano; titolare: tutto", async () => {
  await open("recruiter", "/company/candidates");
  expect(actions()).toContain("Invita candidato");
  expect(calls.map((c) => c[1])).not.toContain("/api/company/plan");
  await open("recruiter", "/company/candidates/a");
  expect(button("Cancella tutti")).toBeUndefined();
  await open("recruiter", "/company/settings");
  expect(box.querySelector("input")).toBeNull();
  await open("owner", "/company/candidates/a");
  expect(button("Cancella tutti")).toBeDefined();
  expect(box.querySelector('a[href="/company/candidates?posizione=p"]')!.textContent).toBe("Elettricista Torino");
});

it("con una posizione il gioco è il suo e non si sceglie; le scadute non si propongono", async () => {
  await open("owner", "/company/candidates?position=p&new=1");
  const select = field<HTMLSelectElement>("Posizione", "select")!;
  expect([...select.options].map((o) => o.text)).toEqual(["Nessuna", "Elettricista Torino"]);
  expect(select.value).toBe("p");
  expect(field<HTMLInputElement>("Gioco", "input")!.readOnly).toBe(true);
  expect(field<HTMLInputElement>("Gioco", "input")!.value).toBe("Elettricista");
  await type(field<HTMLInputElement>("Nome", "input")!, "Carla");
  await type(field<HTMLInputElement>("Email", "input")!, "carla@example.com");
  await click(button("Crea invito")!);
  expect(calls.find((c) => c[0] === "POST")).toEqual(["POST", "/api/candidates", { name: "Carla", email: "carla@example.com", role: "elettricista", positionId: "p" }]);
  await type(select, "");
  expect(field<HTMLSelectElement>("Gioco", "select")!.value).toBe("sviluppatore");
});

it("ruolo cambiato a pagina aperta: si dice perché l'azione non riesce e i pulsanti spariscono", async () => {
  await open("recruiter", "/company/candidates?new=1");
  await type(field<HTMLInputElement>("Nome", "input")!, "Carla");
  await type(field<HTMLInputElement>("Email", "input")!, "carla@example.com");
  role = "viewer";
  await click(button("Crea invito")!);
  expect(box.querySelector("[role=alert]")!.textContent).toContain("il tuo ruolo nel team è «sola lettura»");
  expect(actions()).not.toContain("Invita candidato");
});

it("filtro per posizione e per prove concluse, dall'indirizzo", async () => {
  await open("owner", "/company/candidates?stato=over&posizione=p");
  expect([...box.querySelectorAll("tbody strong")].map((s) => s.textContent)).toEqual(["Anna"]);
  expect(location.search).toBe("?stato=over&posizione=p");
});

it("server precedente: né schede né campi nuovi, e l'indirizzo dice che la pagina non c'è", async () => {
  await open("old", "/company/candidates?new=1");
  expect(newLinks(box)).toEqual([]);
  expect(field("Posizione", "select")).toBeNull();
  expect(calls.map((c) => c[1])).not.toContain("/api/company/positions");
  expect(listTable([person()]).headers).not.toContain("Posizione");
  await open("old", "/company/team");
  expect(box.textContent).toContain("Pagina non trovata");
});

it("team: il titolare in cima, cambia ruolo e toglie; gli altri leggono soltanto", async () => {
  await open("owner", "/company/team");
  expect([...box.querySelectorAll("[aria-labelledby=co-h-members] strong")].map((s) => s.textContent)).toEqual(["hr@acme.it", "leo@acme.it"]);
  await click(button("Passa a «selezionatore»")!);
  expect(calls.find((c) => c[0] === "PATCH")).toEqual(["PATCH", "/api/company/members/m", { role: "recruiter" }]);
  expect(document.activeElement!.textContent).toContain("leo@acme.it: ora il ruolo è «selezionatore»");
  await open("viewer", "/company/team");
  expect([...box.querySelectorAll("[aria-labelledby=co-h-members] strong")].map((s) => s.textContent)).toEqual(["leo@acme.it"]);
  expect(actions().filter((a) => /Passa|Togli|Invita/.test(a))).toEqual([]);
});

it("link d'invito al team: il token esce dall'indirizzo e ogni caso ha il suo messaggio", async () => {
  const link = async (status: number, signedIn = true) => {
    preview = status;
    sessionStorage.clear();
    if (signedIn) localStorage.setItem("candidateToken", "t"); else localStorage.removeItem("candidateToken");
    history.replaceState(null, "", "/candidate/team?token=segreto");
    await show(<TeamInvitePage key={`${status}${signedIn}`} />);
    expect(location.href).not.toContain("segreto");
    return box.querySelector("main")!.textContent!;
  };
  expect(await link(200, false)).toContain("Crea un account");
  expect(box.querySelector("main a")!.getAttribute("href")).toBe("/login?next=%2Fcandidate%2Fteam");
  expect(await link(200)).toMatch(/Acme ti invita nel suo team.*leo@acme\.it.*Sola lettura/);
  expect(await link(403)).toContain("Accedi con un altro account");
  expect(await link(404)).toContain("non esiste più");
  expect(await link(410)).toContain("scaduto o è già stato usato");
});

it("posizione: scaduta dal giorno dopo l'ultimo", () => {
  expect(positionState({ status: "open", closesAt: "2027-01-31" }, "2027-01-31")).toBe("open");
  expect(positionState({ status: "open", closesAt: "2027-01-31" }, "2027-02-01")).toBe("expired");
  expect(positionState({ status: "closed", closesAt: "2027-01-31" }, "2027-02-01")).toBe("closed");
  expect(positionState({ status: "open", closesAt: null })).toBe("open");
});

it("CSV: la posizione in fondo, vuota per chi non ne ha", () => {
  const t = listTable([person({ position: { id: "p", title: "Torino" } }), person({ position: null })]);
  expect(t.headers.at(-1)).toBe("Posizione");
  expect(t.rows.map((r) => r.at(-1))).toEqual(["Torino", null]);
  expect(t.rows[0]).toHaveLength(t.headers.length);
});

it("numeri per stanza: sotto le 5 prove si dice perché mancano", async () => {
  await show(<RoomNumbers rooms={[
    { roomId: "1", level: 1, title: "Prima", opened: 8, solved: 6, medianSec: 245 },
    { roomId: "2", level: 2, title: "Seconda", opened: 3, solved: null, medianSec: null },
  ]} />);
  const rows = [...box.querySelectorAll("tbody tr")].map((r) => r.textContent);
  expect(rows).toEqual(["Prima6 su 804:05", "SecondaServono almeno 5 prove concluse, per ora 3"]);
});
