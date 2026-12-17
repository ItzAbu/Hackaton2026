import { useEffect, type ReactNode } from "react";
import "./landing.css";
import { PRODUCT_NAME } from "../brand";
import { LandingFooter, LandingNav } from "./parts";

// Pagine informative senza accesso (Privacy, Aiuto): stessa barra e stesso footer del sito.
export function PublicPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · ${PRODUCT_NAME}`;
  }, [title]);
  return (
    <div className="lp">
      <LandingNav home="/" />
      <main className="lp-public">
        <h1 className="co-title lp-public-title">{title}</h1>
        {children}
      </main>
      <LandingFooter />
    </div>
  );
}
