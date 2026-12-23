// Parti condivise dalle pagine pubbliche: barra superiore con menu a tutto schermo e footer.
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useLang } from "../../lang";
import { PRODUCT_NAME } from "../brand";
import { BrandLogo } from "../brand/Logo";
import { getToken } from "../api";
import { Link } from "../router";
import { HOME_TEXTS } from "./texts";

const hasCandidateToken = () => !!localStorage.getItem("candidateToken");

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Contenitore che scorre la pagina (.co-app in routes.tsx); null se scorre la finestra. */
const scroller = (el: Element | null) => el?.closest<HTMLElement>(".co-app") ?? null;

/** home: prefisso delle ancore. Vuoto nella home, dove la barra sta sopra la foto finché non si scorre. */
export function LandingNav({ home = "" }: { home?: string }) {
  const [lang, setLang] = useLang();
  const { nav: t, skip, otherLang } = HOME_TEXTS[lang];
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

  const area = company ? "/company" : user ? "/candidate" : "/login";
  const areaLabel = company ? t.company : user ? t.user : t.login;
  // Le stesse voci nella barra (schermi larghi) e nel menu a tutto schermo
  const links = [
    <a key="how" href={`${home}#come-funziona`}>{t.how}</a>,
    <a key="prices" href={`${home}#prezzi`}>{t.prices}</a>,
    <Link key="demo" to="/demo">{t.demo}</Link>,
    <Link key="guide" to="/guida">{t.guide}</Link>,
  ];
  const other = lang === "it" ? "en" : "it";
  const langButton = <button type="button" className="lp-langbtn" lang={other} onClick={() => setLang(other)}>{otherLang}</button>;

  return (
    <>
      <a href="#contenuto" className="lp-skip" lang={lang}>{skip}</a>
      <header lang={lang} className={`lp-navwrap${!home && !scrolled && !open ? " is-over" : ""}${scrolled ? " is-scrolled" : ""}`}>
        <div className="lp-nav">
          <Link to="/" className="lp-nav-brand"><BrandLogo height={36} /></Link>
          {/* Schermi larghi: le voci sono in vista e il pulsante del menu sparisce (landing.css) */}
          <nav className="lp-nav-links" aria-label={t.main} onClick={onMenuClick}>{links}</nav>
          <div className="lp-nav-cta">
            <Link to={area}>{areaLabel}</Link>
            {langButton}
          </div>
          <button
            ref={btnRef}
            type="button"
            className={`lp-burger${open ? " is-open" : ""}`}
            aria-expanded={open}
            aria-controls="lp-menu"
            aria-label={open ? t.close : t.open}
            onClick={() => (open ? closeMenu() : setOpen(true))}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>

      <div id="lp-menu" lang={lang} className={`lp-menu${open ? " is-open" : ""}`} inert={!open} onClick={onMenuClick}>
        <nav aria-label={t.main}>
          <ul>{links.map((l) => <li key={l.key}>{l}</li>)}</ul>
          <ul><li><Link to={area}>{areaLabel}</Link></li><li>{langButton}</li></ul>
        </nav>
      </div>
    </>
  );
}

export function LandingFooter() {
  const [lang] = useLang();
  const { nav, footer: t } = HOME_TEXTS[lang];
  const user = hasCandidateToken();
  return (
    <footer className="lp-footer" lang={lang}>
      <Link to="/"><BrandLogo height={36} /></Link>
      <nav aria-label={t.label}>
        <Link to="/help">{t.help}</Link>
        <Link to="/privacy">{t.privacy}</Link>
        <Link to="/roadmap">{t.roadmap}</Link>
        <Link to={user ? "/candidate" : "/candidate/register"}>{user ? nav.user : t.register}</Link>
        <Link to={getToken() ? "/company" : "/login?next=company"}>{nav.company}</Link>
      </nav>
      <p>© 2026 {PRODUCT_NAME}. {t.langNote}</p>
    </footer>
  );
}
