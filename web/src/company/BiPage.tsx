// Pagine informative senza accesso nella lingua scelta dal visitatore.
import { usePageLang } from "../lang";
import { HelpPage } from "./HelpPage";
import { DemoPage } from "./landing/DemoPage";
import { PublicPage } from "./landing/PublicPage";
import { RoadmapPage } from "./landing/RoadmapPage";
import { LegalPage } from "./LegalPage";
import { PrivacyPage } from "./PrivacyPage";
import { TEXTS } from "./publicTexts";
import { Link } from "./router";

export function BiPage({ page }: { page: keyof (typeof TEXTS)["it"]["pages"] }) {
  const [lang] = usePageLang();
  return (
    <PublicPage title={TEXTS[lang].pages[page]}>
      {page === "privacy" && <PrivacyPage lang={lang} />}
      {page === "help" && <HelpPage lang={lang} />}
      {page === "roadmap" && <RoadmapPage />}
      {page === "demo" && <DemoPage />}
      {(page === "cookie" || page === "terms") && <LegalPage page={page} lang={lang} />}
      {page === "notFound" && <p><Link to="/">{TEXTS[lang].backHome}</Link></p>}
    </PublicPage>
  );
}
