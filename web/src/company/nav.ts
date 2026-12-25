import { roleName } from "./format";
import { neededFor, needsTeam, type Access } from "./team";

export interface NavItem {
  to: string;
  label: string;
  /** Titolo della pagina, se diverso dall'etichetta */
  title?: string;
  /** Pagina fuori dall'area aziende: link normale a pagina intera */
  external?: boolean;
}

/** Voce di menu. Le schede sono le pagine della sezione; la prima è quella che apre il menu. */
export interface NavSection extends NavItem {
  tabs: NavItem[];
}

export const NAV: NavSection[] = [
  { to: "/company", label: "Inizio", tabs: [] },
  {
    to: "/company/candidates", label: "Candidati", tabs: [
      { to: "/company/candidates", label: "Elenco" },
      { to: "/company/positions", label: "Posizioni", title: "Posizioni aperte" },
      { to: "/company/compare", label: "Confronto", title: "Confronta candidati" },
      { to: "/company/reports", label: "Report" },
    ],
  },
  {
    to: "/company/games", label: "Giochi", tabs: [
      { to: "/company/games", label: "Tutti i giochi" },
      { to: "/company/games/new", label: "Crea gioco" },
      { to: "/company/games/ai", label: "Crea con l'IA" },
      { to: "/company/rooms", label: "Le mie stanze" },
    ],
  },
  {
    to: "/company/settings", label: "Impostazioni", tabs: [
      { to: "/company/settings", label: "Dati e piano" },
      { to: "/company/team", label: "Team" },
      { to: "/company/privacy", label: "Privacy e dati" },
    ],
  },
  {
    to: "/company/help", label: "Aiuto", tabs: [
      { to: "/company/help", label: "Domande frequenti" },
      { to: "/guida", label: "Guida", external: true },
      { to: "/company/review", label: "Lascia una recensione" },
    ],
  },
];

/** Pagine dentro una scheda, senza una scheda propria. */
const INNER: { path: RegExp; tab: string; title: string; crumb?: string }[] = [
  { path: /^\/company\/candidates\/[^/]+$/, tab: "/company/candidates", title: "Dettaglio candidato", crumb: "Dettaglio" },
  { path: /^\/company\/games\/[^/]+\/edit$/, tab: "/company/games", title: "Modifica gioco", crumb: "Modifica" },
  { path: /^\/company\/games\/[^/]+$/, tab: "/company/games", title: "Dettaglio gioco" },
  { path: /^\/company\/rooms\/new$/, tab: "/company/rooms", title: "Crea stanza", crumb: "Crea stanza" },
  { path: /^\/company\/rooms\/[^/]+\/edit$/, tab: "/company/rooms", title: "Modifica stanza", crumb: "Modifica" },
];

/** Schede che chi è collegato può aprire, tra quelle che il server ha. */
export const visibleTabs = (tabs: NavItem[], access: Access): NavItem[] =>
  tabs.filter(({ to }) => {
    const need = neededFor(to);
    return (!need || access[need]) && (!needsTeam(to) || access.hasTeam);
  });

interface PathInfo {
  title: string;
  crumbs: { label: string; to?: string }[];
  /** Indirizzo della voce di menu attiva, vuoto se nessuna */
  active: string;
  /** Schede da mostrare in alto; nelle pagine interne nessuna: ci sono le briciole */
  tabs: NavItem[];
}

export function describePath(path: string): PathInfo {
  const inner = NAV.some((s) => s.tabs.some((t) => t.to === path)) ? undefined : INNER.find((p) => p.path.test(path));
  const page = inner?.tab ?? path;
  const section = NAV.find((s) => s.to === page || s.tabs.some((t) => t.to === page));
  if (!section) return { title: "Pagina non trovata", crumbs: [NAV[0], { label: "Non trovata" }], active: "", tabs: [] };
  const trail: NavItem[] = section === NAV[0] ? [section] : [NAV[0], section];
  const tab = section.tabs.find((t) => t.to === page);
  if (tab && tab.to !== section.to) trail.push(tab);
  const crumbs: PathInfo["crumbs"] = trail.map(({ label, to }) => ({ label, to }));
  if (inner) crumbs.push({ label: inner.crumb ?? roleName(path.split("/")[3]) });
  else delete crumbs[crumbs.length - 1].to;
  const last = trail[trail.length - 1];
  return {
    title: inner?.title ?? tab?.title ?? last.label,
    crumbs,
    active: section.to,
    tabs: inner ? [] : section.tabs,
  };
}
