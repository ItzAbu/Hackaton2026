import type { IconName } from "./icons";

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  soon?: boolean;
}

export const NAV: NavItem[] = [
  { to: "/company", label: "Panoramica", icon: "home" },
  { to: "/company/candidates", label: "Candidati", icon: "users" },
  { to: "/company/compare", label: "Confronta", icon: "compare" },
  { to: "/company/games", label: "Giochi", icon: "cube" },
  { to: "/company/games/new", label: "Crea gioco", icon: "plus", soon: true },
  { to: "/company/positions", label: "Posizioni", icon: "briefcase", soon: true },
  { to: "/company/reports", label: "Report", icon: "chart" },
  { to: "/company/team", label: "Team", icon: "team", soon: true },
  { to: "/company/privacy", label: "Privacy e dati", icon: "shield" },
  { to: "/company/settings", label: "Impostazioni", icon: "gear", soon: true },
  { to: "/company/review", label: "Lascia una recensione", icon: "info" },
  { to: "/company/help", label: "Aiuto", icon: "help" },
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
  if ((m = /^\/company\/games\/([^/]+)\/edit$/.exec(path)))
    return {
      title: "Modifica gioco",
      crumbs: [home, { label: "Giochi", to: "/company/games" }, { label: "Sviluppatore", to: `/company/games/${m[1]}` }, { label: "Modifica" }],
      active: "/company/games",
    };
  if (/^\/company\/games\/[^/]+$/.test(path))
    return { title: "Dettaglio gioco", crumbs: [home, { label: "Giochi", to: "/company/games" }, { label: "Sviluppatore" }], active: "/company/games" };
  const item = NAV.find((n) => n.to === path);
  if (item) return { title: item.label, crumbs: [home, { label: item.label }], active: path };
  return { title: "Pagina non trovata", crumbs: [home, { label: "Non trovata" }], active: "" };
}
