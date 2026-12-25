import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BrandLogo } from "./brand/Logo";
import { PRODUCT_NAME } from "./brand";
import { clearAllTokens } from "./access";
import { FORBIDDEN_EVENT, api, isMemberToken } from "./api";
import { listPath, rememberList } from "./listUrl";
import { Icon } from "./icons";
import { NAV, describePath, visibleTabs } from "./nav";
import { NotFound } from "./NotFound";
import { usePageTitle } from "./pagetitle";
import { Link, navigate } from "./router";
import { AccessContext, TEAM_ROLE, accessOf, neededFor, needsTeam, type Access } from "./team";
import { ErrorBox, Loader } from "./ui";
import { useSideNav } from "./useSideNav";

type Me = Awaited<ReturnType<typeof api.me>>;

/** La pagina solo quando si sa che cosa può fare chi è collegato: prima chiederebbe dati che il server rifiuta. */
function Allowed({ path, access, failed, onRetry, children }: { path: string; access: Access; failed: boolean; onRetry: () => void; children: ReactNode }) {
  if (access.role === null || (needsTeam(path) && access.hasTeam === undefined)) {
    return failed ? <ErrorBox message="Non riusciamo a leggere il tuo ruolo nel team." onRetry={onRetry} /> : <Loader />;
  }
  if (needsTeam(path) && !access.hasTeam) return <NotFound />;
  const need = neededFor(path);
  if (!need || access[need]) return children;
  return (
    <div className="co-card co-empty">
      <p className="co-lead">Il tuo ruolo nel team, «{TEAM_ROLE[access.role].label.toLowerCase()}», non permette di aprire questa pagina.</p>
      <p className="co-muted">{need === "own" ? "La apre solo il titolare dell'azienda." : "Se ti serve, chiedi al titolare dell'azienda di cambiarti ruolo."}</p>
      <Link to="/company" className="co-btn co-btn-secondary">Torna all'inizio</Link>
    </div>
  );
}

export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  /** Pagina in cui il server ha rifiutato un'azione per il ruolo */
  const [denied, setDenied] = useState<string | null>(null);
  const company = me?.company;
  const { navOpen, sideRef, toggleNav, closeIfNarrow } = useSideNav(path);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);
  const base = describePath(path);
  const custom = usePageTitle(path);
  const info = { ...base, title: custom ?? base.title };

  const loadMe = useCallback(() => {
    setFailed(false);
    return api.me().then(setMe, () => setFailed(true));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMe();
    // Impostazioni dispatcha "company-name" dopo il salvataggio del nome.
    const onName = (e: Event) => setMe((m) => m && { ...m, company: { ...m.company, name: (e as CustomEvent<string>).detail } });
    window.addEventListener("company-name", onName);
    // Il ruolo può essere cambiato a pagina aperta: si rilegge e i pulsanti che non valgono più spariscono
    const onForbidden = () => void loadMe().then(() => setDenied(location.pathname));
    window.addEventListener(FORBIDDEN_EVENT, onForbidden);
    return () => {
      window.removeEventListener("company-name", onName);
      window.removeEventListener(FORBIDDEN_EVENT, onForbidden);
    };
  }, [loadMe]);

  // Il titolare si riconosce dal token: per lui le pagine non aspettano
  const access = useMemo(
    () => accessOf(me ? (me.member?.role ?? "owner") : isMemberToken() ? null : "owner", { email: me?.member?.email, hasTeam: me ? !!me.member : undefined }),
    [me],
  );
  const tabs = visibleTabs(info.tabs, access);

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
          {access.edit && (
            <button type="button" className="co-btn co-btn-secondary co-side-invite" onClick={invite}>
              Invita<span> candidato</span>
            </button>
          )}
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
                {company && <p className="co-caption">{access.own || !access.role ? company.email : `${access.email}, ${TEAM_ROLE[access.role].label.toLowerCase()}`}</p>}
                <Link to="/" className="co-btn co-btn-secondary">Vai al sito</Link>
                {hasUser && <Link to="/candidate" className="co-btn co-btn-secondary">Area utente</Link>}
                <button type="button" className="co-btn co-btn-secondary" onClick={logout}>
                  Esci
                </button>
              </div>
            )}
          </div>
        </header>
        {tabs.length > 0 && (
          <nav className="co-tabs co-sections" aria-label="Pagine della sezione">
            {tabs.map((t) => t.external ? (
              <a key={t.to} href={t.to} className="co-tab">{t.label}</a>
            ) : (
              <Link key={t.to} to={t.to} className="co-tab" aria-current={path === t.to ? "page" : undefined}>{t.label}</Link>
            ))}
          </nav>
        )}
        <main id="co-main" className="co-main" tabIndex={-1}>
          {denied === path && access.role && (
            <p className="co-alert co-alert-err" role="alert" style={{ marginBottom: 24 }}>Azione non riuscita: il tuo ruolo nel team è «{TEAM_ROLE[access.role].label.toLowerCase()}» e non la permette. Se ti serve, chiedi al titolare dell'azienda.</p>
          )}
          <AccessContext value={access}>
            <Allowed path={path} access={access} failed={failed} onRetry={() => void loadMe()}>{children}</Allowed>
          </AccessContext>
        </main>
      </div>
    </div>
  );
}
