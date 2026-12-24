import type { Lang } from "../lang";
import { FOLLOW_UP_TEXTS } from "./followUpTexts";
import { TEXTS } from "./publicTexts";
import { Link } from "./router";

// Contenuto fedele a docs/dati.md: nessuna promessa in più. Fa fede il testo italiano.
export function PrivacyPage({ lang = "it" }: { lang?: Lang }) {
  const t = TEXTS[lang].privacy;
  const more = FOLLOW_UP_TEXTS[lang];
  return (
    <div className="co-stack">
      {t.courtesy && <p className="co-muted">{t.courtesy}</p>}
      <p className="co-lead">{t.lead}</p>
      <section className="co-card">
        <h2 className="co-h2">{t.collectedTitle}</h2>
        <div className="co-scroll">
          <table className="co-table co-table-text">
            <thead>
              <tr>{t.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {[...t.rows, ...more.rows].map(([data, why, who]) => (
                <tr key={data}>
                  <th scope="row">{data}</th>
                  <td>{why}</td>
                  <td>{who}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="co-top">{t.consent}</p>
      </section>
      <section className="co-card">
        <h2 className="co-h2">{t.excludedTitle}</h2>
        <p className="co-lead">{t.excluded}</p>
      </section>
      <section className="co-card">
        <h2 className="co-h2">{t.keepTitle}</h2>
        <dl className="co-dl">
          <dt>{t.keepLabel}</dt>
          <dd>{t.keep} {more.keep}</dd>
          <dt>{t.earlyLabel}</dt>
          <dd>
            {t.earlyBefore}<Link to="/company/candidates">{t.earlyLink}</Link>{t.earlyAfter}
          </dd>
          <dt>{more.askLabel}</dt>
          <dd>{more.ask}</dd>
          <dt>{t.whoLabel}</dt>
          <dd>{t.who}</dd>
          <dt>{t.decidesLabel}</dt>
          <dd>{t.decides}</dd>
          <dt>{t.fairLabel}</dt>
          <dd>{t.fair}</dd>
        </dl>
      </section>
      <section className="co-card">
        <h2 className="co-h2">{t.rightsTitle}</h2>
        <dl className="co-dl">
          <dt>{t.sourceLabel}</dt>
          <dd>{t.source}</dd>
          <dt>{t.recipientsLabel}</dt>
          <dd>{t.recipients}</dd>
          <dt>{t.refusalLabel}</dt>
          <dd>{t.refusal}</dd>
          <dt>{t.rightsLabel}</dt>
          <dd>{t.rights}</dd>
        </dl>
      </section>
    </div>
  );
}
