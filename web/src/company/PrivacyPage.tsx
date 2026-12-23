import type { Lang } from "../lang";
import { TEXTS } from "./publicTexts";
import { Link } from "./router";

// Contenuto fedele a docs/dati.md: nessuna promessa in più. Fa fede il testo italiano.
export function PrivacyPage({ lang = "it" }: { lang?: Lang }) {
  const t = TEXTS[lang].privacy;
  return (
    <div className="co-stack">
      {t.courtesy && <p className="co-muted">{t.courtesy}</p>}
      <p className="co-lead">{t.lead}</p>
      <div className="co-grid-cards">
        <section className="co-card">
          <h2 className="co-h2">{t.collectedTitle}</h2>
          <ul className="co-checks">
            {t.collected.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </section>
        <section className="co-card">
          <h2 className="co-h2">{t.excludedTitle}</h2>
          <ul className="co-crosses">
            {t.excluded.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </section>
      </div>
      <section className="co-card">
        <h2 className="co-h2">{t.keepTitle}</h2>
        <dl className="co-dl">
          <dt>{t.keepLabel}</dt>
          <dd>{t.keep}</dd>
          <dt>{t.earlyLabel}</dt>
          <dd>
            {t.earlyBefore}<Link to="/company/candidates">{t.earlyLink}</Link>{t.earlyAfter}
          </dd>
          <dt>{t.whoLabel}</dt>
          <dd>{t.who}</dd>
          <dt>{t.decidesLabel}</dt>
          <dd>{t.decides}</dd>
          <dt>{t.fairLabel}</dt>
          <dd>{t.fair}</dd>
        </dl>
      </section>
    </div>
  );
}
