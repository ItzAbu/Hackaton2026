// Parti condivise dalle pagine pubbliche: barra superiore con menu a tutto schermo e footer.
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { COMPANY_LEGAL_NAME, PRODUCT_NAME } from "../brand";
import { BrandLogo } from "../brand/Logo";
import { getToken } from "../api";
import { Link } from "../router";

const hasCandidateToken = () => !!localStorage.getItem("candidateToken");

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Contenitore che scorre la pagina (.co-app in routes.tsx); null se scorre la finestra. */
const scroller = (el: Element | null) => el?.closest<HTMLElement>(".co-app") ?? null;

// Voci del menu: sezioni della pagina (ancore), poi pagine informative.
const SECTIONS: [string, string][] = [
  ["Come funziona", "#come-funziona"],
  ["Prezzi", "#prezzi"],
  ["Chi siamo", "#chi-siamo"],
  ["Roadmap", "#roadmap"],
  ["FAQ", "#faq"],
];

export function LandingNav({ home = "" }: { home?: string }) {
  const company = !!getToken();
  const user = hasCandidateToken();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Chiude il menu e riporta il focus sul pulsante che l'ha aperto.
  const closeMenu = useCallback(() => {
    setOpen(false);
    btnRef.current?.focus();
  }, []);

  // La pagina scorre dentro .co-app (company.css), non nella finestra: si ascolta lo scroll in cattura.
  useEffect(() => {
    const onScroll = () => setScrolled((scroller(btnRef.current)?.scrollTop ?? 0) > 40 || window.scrollY > 40);
    onScroll();
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  // Menu aperto: blocca lo scroll (body e contenitore), toglie dal Tab la pagina coperta e chiudi con Esc. Il ripristino avviene anche allo smontaggio.
  useEffect(() => {
    if (!open) return;
    const els = [document.body, scroller(btnRef.current)].filter((el): el is HTMLElement => !!el);
    const prev = els.map((el) => el.style.overflow);
    els.forEach((el) => (el.style.overflow = "hidden"));
    const covered = btnRef.current?.closest(".lp")?.querySelectorAll(":scope > main, :scope > footer") ?? [];
    covered.forEach((el) => el.setAttribute("inert", ""));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      els.forEach((el, i) => (el.style.overflow = prev[i]));
      covered.forEach((el) => el.removeAttribute("inert"));
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closeMenu]);

  // Un clic su qualsiasi link del menu lo chiude (Link di routes.tsx non passa onClick, quindi si ascolta il contenitore).
  // Le ancore della stessa pagina si scorrono a mano dopo aver sbloccato lo scroll, altrimenti il salto va perso.
  const onMenuClick = (e: ReactMouseEvent<HTMLElement>) => {
    const href = (e.target as HTMLElement).closest("a")?.getAttribute("href");
    if (href == null) return;
    closeMenu();
    if (!href.startsWith("#")) return;
    e.preventDefault();
    setTimeout(() => {
      const section = document.querySelector<HTMLElement>(href);
      if (!section) return;
      // Il focus va sulla sezione: da tastiera si prosegue da lì, non dal pulsante del menu.
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      section.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" });
      history.replaceState(null, "", href);
    }, 0);
  };

  return (
    <>
      <a href="#contenuto" className="lp-skip">Vai al contenuto</a>
      <header className={`lp-navwrap${scrolled ? " is-scrolled" : ""}${open ? " is-open" : ""}`}>
        <div className="lp-nav">
          <Link to="/" className="lp-nav-brand">
            <BrandLogo height={30} />
          </Link>
          {/* Schermi larghi: le voci principali sono in vista e il pulsante del menu sparisce (landing.css) */}
          <nav className="lp-nav-links" aria-label="Principale" onClick={onMenuClick}>
            {SECTIONS.map(([label, href]) => (
              <a key={label} href={`${home}${href}`}>{label}</a>
            ))}
            <Link to="/demo">Prova un gioco</Link>
            <Link to="/guida">Chiedi alla guida</Link>
          </nav>
          <div className="lp-nav-cta">
            {(user || !company) && <Link to={user ? "/candidate" : "/login"} className="lp-nav-login">{user ? "Area utente" : "Accedi"}</Link>}
            {company ? (
              <Link to="/company" className="co-btn co-btn-secondary lp-btn-sm">Area aziende</Link>
            ) : (
              <Link to="/candidate/register?next=company" className="co-btn co-btn-primary lp-btn-sm">Richiedi una demo</Link>
            )}
            <button
              ref={btnRef}
              type="button"
              className={`lp-burger${open ? " is-open" : ""}`}
              aria-expanded={open}
              aria-controls="lp-menu"
              aria-label={open ? "Chiudi il menu" : "Apri il menu"}
              onClick={() => (open ? closeMenu() : setOpen(true))}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div id="lp-menu" className={`lp-menu${open ? " is-open" : ""}`} inert={!open} onClick={onMenuClick}>
        <nav className="lp-menu-nav" aria-label="Menu">
          <ul className="lp-menu-main">
            {SECTIONS.map(([label, href]) => (
              <li key={label}><a href={`${home}${href}`}>{label}</a></li>
            ))}
          </ul>
          <ul className="lp-menu-sub">
            <li><Link to="/demo">Prova un gioco</Link></li>
            <li><Link to="/guida">Chiedi alla guida</Link></li>
            <li><Link to="/help">Aiuto</Link></li>
            <li><Link to="/privacy">Privacy</Link></li>
            {user && <li><Link to="/candidate">Area utente</Link></li>}
            {!user && !company && <li><Link to="/login">Accedi</Link></li>}
            {!user && !company && <li><Link to="/candidate/register">Registrati</Link></li>}
            <li><Link to={company ? "/company" : "/login?next=company"}>Area aziende</Link></li>
          </ul>
        </nav>
      </div>
    </>
  );
}

export function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-about">
        <Link to="/" className="co-brand">
          <BrandLogo height={40} />
        </Link>
        <p>Escape room 3D per valutare le competenze pratiche dei candidati.</p>
      </div>
      <div className="lp-footer-cols">
        <div>
          <h2>{PRODUCT_NAME}</h2>
          <ul>
            <li><a href="/#come-funziona">Come funziona</a></li>
            <li><a href="/#prezzi">Prezzi</a></li>
            <li><a href="/#chi-siamo">Chi siamo</a></li>
            <li><Link to="/demo">Prova un gioco</Link></li>
            <li><Link to="/roadmap">Roadmap</Link></li>
            <li><Link to={hasCandidateToken() ? "/candidate" : "/login"}>Area utente</Link></li>
            <li><Link to={getToken() ? "/company" : "/login?next=company"}>Area aziende</Link></li>
          </ul>
        </div>
        <div>
          <h2>Informazioni legali</h2>
          <ul>
            <li><Link to="/privacy">Privacy</Link></li>
            <li><Link to="/help">Aiuto</Link></li>
            <li><span className="lp-soon">Cookie Policy <i>Presto</i></span></li>
            <li><span className="lp-soon">Termini di servizio <i>Presto</i></span></li>
          </ul>
        </div>
      </div>
      <p className="lp-footer-copy">© 2026 {COMPANY_LEGAL_NAME}</p>
    </footer>
  );
}
