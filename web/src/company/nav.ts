import { roleName } from "./format";
export interface NavItem {
  to: string;
  label: string;
  soon?: boolean;
  /** Pagina fuori dall'area aziende: link normale a pagina intera */
  external?: boolean;
}

export const NAV: NavItem[] = [
  { to: "/company", label: "Panoramica" },
  { to: "/company/candidates", label: "Candidati" },
  { to: "/company/compare", label: "Confronta" },
  { to: "/company/games", label: "Giochi" },
  { to: "/company/games/new", label: "Crea gioco" },
  { to: "/company/rooms", label: "Le mie stanze" },
  { to: "/company/positions", label: "Posizioni", soon: true },
  { to: "/company/reports", label: "Report" },
  { to: "/company/team", label: "Team", soon: true },
  { to: "/company/privacy", label: "Privacy e dati" },
  { to: "/company/settings", label: "Impostazioni" },
  { to: "/company/review", label: "Lascia una recensione" },
  { to: "/guida", label: "Chiedi alla guida", external: true },
  { to: "/company/help", label: "Aiuto" },
];

// Titolo e briciole di pane per un percorso (anche per le pagine non nel menu).
export function describePath(path: string): { title: string; crumbs: { label: string; to?: string }[]; active: string } {
  const home = { label: "Panoramica", to: "/company" };
  let m: RegExpExecArray | null;
  if (path === "/company") return { title: "Panoramica", crumbs: [{ label: "Panoramica" }], active: "/company" };
  if (path === "/company/candidates")
    return { title: "Candidati", crumbs: [home, { label: "Candidati" }], active: path };
  if (/^\/company\/candidates\/[^/]+$/.test(path))
    return {
      title: "Dettaglio candidato",
      crumbs: [home, { label: "Candidati", to: "/company/candidates" }, { label: "Dettaglio" }],
      active: "/company/candidates",
    };
  if (path === "/company/compare")
    return { title: "Confronta candidati", crumbs: [home, { label: "Candidati", to: "/company/candidates" }, { label: "Confronta" }], active: path };
  if (path === "/company/games") return { title: "Giochi", crumbs: [home, { label: "Giochi" }], active: path };
  if (path === "/company/games/new")
    return { title: "Crea gioco", crumbs: [home, { label: "Giochi", to: "/company/games" }, { label: "Crea gioco" }], active: path };
  if (/^\/company\/games\/[^/]+\/edit$/.test(path))
    return {
      title: "Modifica gioco",
      crumbs: [home, { label: "Giochi", to: "/company/games" }, { label: "Modifica" }],
      active: "/company/games",
    };
  if ((m = /^\/company\/games\/([^/]+)$/.exec(path)))
    return { title: "Dettaglio gioco", crumbs: [home, { label: "Giochi", to: "/company/games" }, { label: roleName(m[1]) }], active: "/company/games" };
  if (path === "/company/rooms/new" || /^\/company\/rooms\/[^/]+\/edit$/.test(path)) {
    const isNew = path === "/company/rooms/new";
    return {
      title: isNew ? "Crea stanza" : "Modifica stanza",
      crumbs: [home, { label: "Le mie stanze", to: "/company/rooms" }, { label: isNew ? "Crea stanza" : "Modifica" }],
      active: "/company/rooms",
    };
  }
  const item = NAV.find((n) => n.to === path);
  if (item) return { title: item.label, crumbs: [home, { label: item.label }], active: path };
  return { title: "Pagina non trovata", crumbs: [home, { label: "Non trovata" }], active: "" };
}
