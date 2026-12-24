import { useEffect, useState, type ReactNode } from "react";
import { BrandLogo } from "../brand/Logo";
import { PRODUCT_NAME } from "../brand";
import { Icon } from "../icons";
import { Link, navigate } from "../router";
import { useSideNav } from "../useSideNav";
import { clearAllTokens } from "../access";
import { adminApi } from "./api";
import { ErrorBoundary } from "./ErrorBoundary";
import { REQUESTS_CHANGED } from "./RequestsPage";

interface NavItem {
  to: string;
  label: string;
  soon?: boolean;
}

const GROUPS: { id: string; label: string; items: NavItem[] }[] = [
  {
    id: "ad-nav-clients",
    label: "Clienti",
    items: [
      { to: "/admin/companies", label: "Aziende" },
      { to: "/admin/candidates", label: "Candidati" },
      { to: "/admin/requests", label: "Richieste" },
      { to: "/admin/reviews", label: "Recensioni" },
    ],
  },
  {
    id: "ad-nav-revenue",
    label: "Ricavi e IA",
    items: [
      { to: "/admin/revenue", label: "Guadagni" },
      { to: "/admin/ai", label: "IA e API" },
      { to: "/admin/market", label: "Mercato" },
      { to: "/admin/business-plan", label: "Business plan" },
    ],
  },
  {
    id: "ad-nav-project",
    label: "Progetto",
    items: [
      { to: "/admin/updates", label: "Aggiornamenti" },
      { to: "/admin/developer", label: "Developer" },
    ],
  },
];

function isActive(path: string, to: string): boolean {
  return to === "/admin" ? path === "/admin" : path === to || path.startsWith(to + "/");
}

export function AdminShell({
  path,
  title,
  crumbs,
  children,
}: {
  path: string;
  title: string;
  crumbs?: { label: string; to?: string }[];
  children: ReactNode;
}) {
  const { navOpen, sideRef, toggleNav, closeIfNarrow } = useSideNav(path);

  const [pending, setPending] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      adminApi
        .companyRequests("pending")
        .then((r) => {
          if (!cancelled) setPending(r.pendingCount);
        })
        .catch(() => {
          // il badge è accessorio: se fallisce resta com'è
        });
    };
    load();
    window.addEventListener(REQUESTS_CHANGED, load);
    return () => {
      cancelled = true;
      window.removeEventListener(REQUESTS_CHANGED, load);
    };
  }, []);

  useEffect(() => {
    document.title = `${title} · Amministrazione · ${PRODUCT_NAME}`;
  }, [title]);

  function logout() {
    clearAllTokens();
    navigate("/login");
  }

  const trail = crumbs ?? [{ label: title }];

  const navLink = (n: NavItem) => (
    <Link
      key={n.to}
      to={n.to}
      className={`co-nav-item${isActive(path, n.to) ? " co-nav-active" : ""}`}
      aria-current={isActive(path, n.to) ? "page" : undefined}
    >
      <span>{n.label}</span>
      {n.soon && <span className="co-soon-tag">Presto</span>}
      {n.to === "/admin/requests" && pending > 0 && (
        <span className="ad-nav-count" aria-label={`${pending} in attesa`}>{pending}</span>
      )}
    </Link>
  );

  return (
    <div className="co-shell">
      <a href="#ad-main" className="co-skip">Vai al contenuto</a>
      <aside ref={sideRef} className={`co-side${navOpen ? " co-side-open" : ""}`}>
        <div className="co-side-top">
          <Link to="/admin" className="co-brand ad-brand">
            <BrandLogo height={32} />
            <span className="ad-brand-text">
              <span className="ad-badge">Amministrazione</span>
            </span>
          </Link>
          <button
            type="button"
            className="co-iconbtn co-menu-toggle"
            aria-label={navOpen ? "Chiudi il menu" : "Apri il menu"}
            aria-expanded={navOpen}
            aria-controls="ad-nav"
            onClick={toggleNav}
          >
            <Icon name={navOpen ? "close" : "menu"} />
          </button>
        </div>
        <nav id="ad-nav" className="co-nav" onClick={closeIfNarrow} aria-label="Menu amministrazione">
          {navLink({ to: "/admin", label: "Panoramica" })}
          {GROUPS.map((g) => (
            <div key={g.id} role="group" aria-labelledby={g.id}>
              <p id={g.id} className="co-nav-group">{g.label}</p>
              {g.items.map(navLink)}
            </div>
          ))}
          <div className="ad-nav-bottom">
            <Link to="/" className="co-nav-item">
              <span>Vai al sito</span>
            </Link>
            <button type="button" className="co-nav-item ad-nav-btn" onClick={logout}>
              <span>Esci</span>
            </button>
          </div>
        </nav>
      </aside>

      <div className="co-content">
        <header className="co-topbar">
          <div>
            <nav aria-label="Percorso" className="co-crumbs">
              <ol>
                <li><Link to="/admin">Amministrazione</Link></li>
                {trail.map((c, i) => (
                  <li key={i}>
                    {c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
                  </li>
                ))}
              </ol>
            </nav>
            <h1 className="co-title">{title}</h1>
          </div>
        </header>
        <main id="ad-main" className="co-main" tabIndex={-1}>
          <ErrorBoundary key={path}>{children}</ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
