// Messaggio a pagina intera (link sbagliato, pagina non caricata), in italiano o inglese, con la veste del sito.
import { useEffect } from "react";
import { BrandLogo } from "../company/brand/Logo";
import { PRODUCT_NAME } from "../company/brand";
import { SiteBackdrop } from "../company/SiteBackdrop";
import { usePageLang, type Lang } from "../lang";
import "./message.css";

type Props = Record<Lang, { title: string; text: string }>;

export function MessagePage(props: Props) {
  const [lang] = usePageLang();
  const { title, text } = props[lang];
  useEffect(() => {
    document.title = `${title} · ${PRODUCT_NAME}`;
  }, [title]);
  return (
    <>
      <SiteBackdrop path={location.pathname} />
      <main className="msg">
        {/* Ricarica la pagina intera: App legge l'indirizzo una volta sola */}
        <a href="/" className="msg-home"><BrandLogo height={40} /></a>
        <h1>{title}</h1>
        <p>{text}</p>
      </main>
    </>
  );
}
