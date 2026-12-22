import { useEffect, type ReactNode } from "react";
import "./landing.css";
import { AuthBackdrop } from "../AuthBackdrop";
import { PRODUCT_NAME } from "../brand";
import { LandingFooter, LandingNav } from "./parts";

type LayoutProps = {
  title: string;
  sub?: ReactNode;
  /** Etichetta piccola sopra il titolo (es. "Amministrazione"). */
  eyebrow?: string;
  /** Pagine con un modulo (accesso, registrazione): colonna stretta che sale sulle montagne. */
  auth?: boolean;
  children: ReactNode;
};

// Veste comune delle pagine senza accesso: barra del sito, testata col tramonto (più bassa della home), contenuto, footer.
// Il titolo del documento lo impostano le singole pagine.
export function PublicLayout({ title, sub, eyebrow, auth = false, children }: LayoutProps) {
  return (
    <div className="lp">
      <LandingNav home="/" />
      <main id="contenuto" tabIndex={-1}>
        <section className={`lp-hero lp-pagehero${auth ? " lp-pagehero-auth" : ""}`} aria-labelledby="lp-page-h1">
          <AuthBackdrop />
          <div className="lp-hero-shade" aria-hidden="true" />
          <div className="lp-pagehero-in">
            {eyebrow && <span className="lp-tag lp-eyebrow">{eyebrow}</span>}
            <h1 id="lp-page-h1">{title}</h1>
            {sub && <p className="lp-sub">{sub}</p>}
          </div>
        </section>
        <div className={`lp-public${auth ? " lp-public-auth" : ""}`}>{children}</div>
      </main>
      <LandingFooter />
    </div>
  );
}

// Pagine informative senza accesso (Privacy, Aiuto, Roadmap).
export function PublicPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · ${PRODUCT_NAME}`;
  }, [title]);
  return <PublicLayout title={title}>{children}</PublicLayout>;
}
