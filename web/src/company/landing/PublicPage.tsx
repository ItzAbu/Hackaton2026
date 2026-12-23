import { useEffect, type ReactNode } from "react";
import "./landing.css";
import { PRODUCT_NAME } from "../brand";
import { LandingFooter, LandingNav } from "./parts";

type LayoutProps = {
  title: ReactNode;
  sub?: ReactNode;
  /** Pagine con un modulo (accesso, registrazione): titolo a sinistra e modulo a destra. */
  auth?: boolean;
  children: ReactNode;
};

// Veste comune delle pagine senza accesso: barra del sito, titolo, contenuto, footer (docs/design.md).
// Il titolo del documento lo impostano le singole pagine.
export function PublicLayout({ title, sub, auth = false, children }: LayoutProps) {
  return (
    <div className="lp">
      <LandingNav home="/" />
      <main id="contenuto" tabIndex={-1} className={`lp-pagemain${auth ? " lp-pagemain-auth" : ""}`}>
        <header className="lp-pagehead">
          <h1>{title}</h1>
          {sub && <p className="lp-sub">{sub}</p>}
        </header>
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
