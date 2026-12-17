// Parti condivise dalle pagine pubbliche: barra a pillola, footer, animazione d'ingresso.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PRODUCT_NAME } from "../brand";
import { Logo } from "../icons";
import { getToken } from "../api";
import { Link } from "../router";

const hasCandidateToken = () => !!localStorage.getItem("candidateToken");

/** Freccia piccola dei pulsanti e dei titoli. */
export function Chevron() {
  return (
    <svg className="lp-chev" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6 3l5 5-5 5" />
    </svg>
  );
}

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Mostra i figli con una dissolvenza quando entrano nello schermo (se il movimento è ammesso). */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === "undefined" || reduced());
  useEffect(() => {
    const el = ref.current;
    if (shown || !el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return (
    <div ref={ref} className={`lp-reveal${shown ? " lp-in" : ""} ${className}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}

export function LandingNav({ home = "" }: { home?: string }) {
  const company = !!getToken();
  const user = hasCandidateToken();
  return (
    <header className="lp-navwrap">
      <nav className="lp-nav" aria-label="Principale">
        <Link to="/" className="lp-nav-brand">
          <Logo size={26} />
          <span>{PRODUCT_NAME}</span>
        </Link>
        <ul className="lp-nav-links">
          <li><a href={`${home}#come-funziona`}>Come funziona</a></li>
          <li><a href={`${home}#trasparenza`}>Trasparenza</a></li>
          <li><a href={`${home}#candidati`}>Per i candidati</a></li>
          <li><a href={`${home}#faq`}>FAQ</a></li>
        </ul>
        <div className="lp-nav-cta">
          {user && <Link to="/candidate" className="lp-nav-login lp-nav-cand">Area utente</Link>}
          {!user && !company && <Link to="/candidate/login" className="lp-nav-login lp-nav-cand">Accedi</Link>}
          <Link to={company ? "/company" : "/company/login"} className="lp-nav-login">Area aziende</Link>
          {!company && (
            <Link to="/candidate/register?next=company" className="co-btn co-btn-primary lp-btn-sm">
              Prova gratis <Chevron />
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}

export function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-grid">
        <div className="lp-footer-about">
          <Link to="/" className="co-brand">
            <Logo size={26} />
            <span>{PRODUCT_NAME}</span>
          </Link>
          <p>Valuta le competenze dei candidati con un&apos;escape room 3D, con consenso e trasparenza.</p>
        </div>
        <div>
          <h3>Prodotto</h3>
          <ul>
            <li><a href="/#come-funziona">Come funziona</a></li>
            <li><a href="/#prodotto">Report e confronto</a></li>
            <li><a href="/#trasparenza">Trasparenza e dati</a></li>
            <li><a href="/#faq">Domande frequenti</a></li>
            <li><Link to="/company/login">Area aziende</Link></li>
            <li><Link to="/candidate/login">Area utente</Link></li>
          </ul>
        </div>
        <div>
          <h3>Risorse</h3>
          <ul>
            <li><Link to="/help">Aiuto</Link></li>
            <li><Link to="/privacy">Privacy e dati</Link></li>
          </ul>
        </div>
        <div>
          <h3>Contatti</h3>
          <p className="lp-footer-note">
            Progetto nato in un hackathon: al momento non ci sono recapiti pubblici. Per domande sui dati rivolgiti all&apos;azienda che ti ha inviato l&apos;invito.
          </p>
        </div>
      </div>
      <p className="lp-footer-copy">© 2026 {PRODUCT_NAME} – progetto hackathon</p>
    </footer>
  );
}
