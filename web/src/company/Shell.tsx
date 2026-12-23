import { useEffect, useRef, useState, type ReactNode } from "react";
import { BrandLogo } from "./brand/Logo";
import { PRODUCT_NAME } from "./brand";
import { clearAllTokens } from "./access";
import { api } from "./api";
import { listPath, rememberList } from "./listUrl";
import { Icon } from "./icons";
import { NAV, describePath } from "./nav";
import { usePageTitle } from "./pagetitle";
import { Link, navigate } from "./router";
import { useSideNav } from "./useSideNav";
import type { Company } from "./types";

export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const [company, setCompany] = useState<Company | null>(null);
  const { navOpen, sideRef, toggleNav, closeIfNarrow } = useSideNav(path);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);
  const base = describePath(path);
  const custom = usePageTitle(path);
  const info = { ...base, title: custom ?? base.title };

  useEffect(() => {
    api.me().then((r) => setCompany(r.company)).catch(() => {});
    // Impostazioni dispatcha "company-name" dopo il salvataggio del nome.
    const onName = (e: Event) => setCompany((c) => (c ? { ...c, name: (e as CustomEvent<string>).detail } : c));
    window.addEventListener("company-name", onName);
    return () => window.removeEventListener("company-name", onName);
  }, []);

  useEffect(() => {
    // Chiude i menu a ogni cambio di pagina.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUserOpen(false);
  }, [path]);

  // Il menu utente si chiude con Esc (il fuoco torna al pulsante) e cliccando fuori.
  useEffect(() => {
    if (!userOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setUserOpen(false);
      userRef.current?.querySelector<HTMLElement>(".co-userbtn")?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!userRef.current?.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [userOpen]);

  useEffect(() => {
    document.title = `${info.title} · ${PRODUCT_NAME}`;
  }, [info.title]);

  /** Al modulo d'invito, tenendo i filtri dell'elenco. Se l'elenco è già aperto ci pensa lui (ListPage). */
  function invite() {
    closeIfNarrow();
    const list = listPath();
    navigate(`${list}${list.includes("?") ? "&" : "?"}new=1`);
  }

  const hasUser = !!localStorage.getItem("candidateToken");

  function logout() {
    // prima il cambio di pagina: con modifiche non salvate si può restare, ancora collegati
    if (!navigate("/login")) return;
    clearAllTokens();
    rememberList("", ""); // il testo cercato può essere il nome di un candidato
  }

  return (
    <div className="co-shell">
      <a href="#co-main" className="co-skip">Vai al contenuto</a>
      <aside ref={sideRef} className={`co-side${navOpen ? " co-side-open" : ""}`}>
        <div className="co-side-top">
          <Link to="/company" className="co-brand">
            <BrandLogo height={34} />
          </Link>
          <button type="button" className="co-btn co-btn-secondary co-side-invite" onClick={invite}>
            Invita<span> candidato</span>
          </button>
          <button
            type="button"
            className="co-iconbtn co-menu-toggle"
            aria-label={navOpen ? "Chiudi il menu" : "Apri il menu"}
            aria-expanded={navOpen}
            aria-controls="co-nav"
            onClick={toggleNav}
          >
            <Icon name={navOpen ? "close" : "menu"} />
          </button>
        </div>
        <nav id="co-nav" className="co-nav" onClick={closeIfNarrow} aria-label="Menu principale">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={`co-nav-item${info.active === n.to ? " co-nav-active" : ""}`}
              aria-current={info.active !== n.to ? undefined : path === n.to ? "page" : "true"}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="co-content">
        <header className="co-topbar">
          <div>
            <nav aria-label="Percorso" className="co-crumbs">
              <ol>
                {info.crumbs.map((c, i) => (
                  <li key={i}>
                    {c.to ? <Link to={c.to === "/company/candidates" ? listPath() : c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
                  </li>
                ))}
              </ol>
            </nav>
            <h1 className="co-title">{info.title}</h1>
          </div>
          <div className="co-user" ref={userRef}>
            <button
              type="button"
              className="co-userbtn"
              aria-expanded={userOpen}
              onClick={() => setUserOpen((v) => !v)}
            >
              <span className="co-username">{company?.name ?? "Azienda"}</span>
            </button>
            {userOpen && (
              <div className="co-menu">
                {company && <p className="co-caption">{company.email}</p>}
                <Link to="/" className="co-btn co-btn-secondary">Vai al sito</Link>
                {hasUser && <Link to="/candidate" className="co-btn co-btn-secondary">Area utente</Link>}
                <button type="button" className="co-btn co-btn-secondary" onClick={logout}>
                  Esci
                </button>
              </div>
            )}
          </div>
        </header>
        {info.tabs.length > 0 && (
          <nav className="co-tabs co-sections" aria-label="Pagine della sezione">
            {info.tabs.map((t) => t.external ? (
              <a key={t.to} href={t.to} className="co-tab">{t.label}</a>
            ) : (
              <Link key={t.to} to={t.to} className="co-tab" aria-current={path === t.to ? "page" : undefined}>{t.label}</Link>
            ))}
          </nav>
        )}
        <main id="co-main" className="co-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
