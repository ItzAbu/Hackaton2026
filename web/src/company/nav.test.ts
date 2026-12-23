import { expect, it } from "vitest";
import { NAV, describePath } from "./nav";

it("il menu ha cinque voci, senza le funzioni che non ci sono", () => {
  expect(NAV.map((n) => n.label)).toEqual(["Inizio", "Candidati", "Giochi", "Impostazioni", "Aiuto"]);
  expect(NAV.flatMap((n) => describePath(n.to).tabs.map((t) => t.label))).not.toContain("Team");
});

// indirizzo, voce attiva, titolo, briciole
it.each([
  ["/company", "/company", "Inizio", "Inizio"],
  ["/company/candidates", "/company/candidates", "Candidati", "Inizio / Candidati"],
  ["/company/candidates/abc", "/company/candidates", "Dettaglio candidato", "Inizio / Candidati / Dettaglio"],
  ["/company/compare", "/company/candidates", "Confronta candidati", "Inizio / Candidati / Confronto"],
  ["/company/reports", "/company/candidates", "Report", "Inizio / Candidati / Report"],
  ["/company/positions", "/company/candidates", "Posizioni", "Inizio / Candidati / Posizioni"],
  ["/company/games", "/company/games", "Giochi", "Inizio / Giochi"],
  ["/company/games/new", "/company/games", "Crea gioco", "Inizio / Giochi / Crea gioco"],
  ["/company/games/ai", "/company/games", "Crea con l'IA", "Inizio / Giochi / Crea con l'IA"],
  ["/company/games/sviluppatore", "/company/games", "Dettaglio gioco", "Inizio / Giochi / Sviluppatore"],
  ["/company/games/abc/edit", "/company/games", "Modifica gioco", "Inizio / Giochi / Modifica"],
  ["/company/rooms", "/company/games", "Le mie stanze", "Inizio / Giochi / Le mie stanze"],
  ["/company/rooms/new", "/company/games", "Crea stanza", "Inizio / Giochi / Le mie stanze / Crea stanza"],
  ["/company/rooms/abc/edit", "/company/games", "Modifica stanza", "Inizio / Giochi / Le mie stanze / Modifica"],
  ["/company/settings", "/company/settings", "Impostazioni", "Inizio / Impostazioni"],
  ["/company/privacy", "/company/settings", "Privacy e dati", "Inizio / Impostazioni / Privacy e dati"],
  ["/company/team", "/company/settings", "Team", "Inizio / Impostazioni / Team"],
  ["/company/help", "/company/help", "Aiuto", "Inizio / Aiuto"],
  ["/company/review", "/company/help", "Lascia una recensione", "Inizio / Aiuto / Lascia una recensione"],
  ["/company/boh", "", "Pagina non trovata", "Inizio / Non trovata"],
])("%s sta sotto la voce giusta", (path, active, title, crumbs) => {
  const d = describePath(path);
  expect([d.active, d.title, d.crumbs.map((c) => c.label).join(" / ")]).toEqual([active, title, crumbs]);
  // si torna indietro da tutte le briciole tranne l'ultima, che è la pagina aperta
  expect(d.crumbs.map((c) => !!c.to)).toEqual(d.crumbs.map((_, i) => i < d.crumbs.length - 1));
});

it("le schede si vedono nelle pagine della sezione e non in quelle interne", () => {
  expect(describePath("/company/compare").tabs.map((t) => t.label)).toEqual(["Elenco", "Confronto", "Report"]);
  expect(describePath("/company/candidates/abc").tabs).toEqual([]);
  expect(describePath("/company").tabs).toEqual([]);
});
