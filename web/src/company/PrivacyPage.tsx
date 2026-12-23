import type { Lang } from "../lang";
import { TEXTS } from "./publicTexts";
import { Link } from "./router";

// shortcut: .co-table non va a capo (nowrap); finché company.css non ha una variante a celle di testo, si fa qui.
const CELL = { whiteSpace: "normal", verticalAlign: "top", overflowWrap: "break-word", hyphens: "auto", paddingRight: 8 } as const;

// Contenuto fedele a docs/dati.md: nessuna promessa in più. Fa fede il testo italiano.
export function PrivacyPage({ lang = "it" }: { lang?: Lang }) {
  const t = TEXTS[lang].privacy;
  return (
    <div className="co-stack">
      {t.courtesy && <p className="co-muted">{t.courtesy}</p>}
      <p className="co-lead">{t.lead}</p>
      <section className="co-card">
        <h2 className="co-h2">{t.collectedTitle}</h2>
        <div className="co-scroll">
          <table className="co-table">
            <thead>
              <tr>{t.columns.map((c) => <th key={c} scope="col" style={CELL}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map(([data, why, who]) => (
                <tr key={data}>
                  <th scope="row" style={CELL}>{data}</th>
                  <td style={CELL}>{why}</td>
                  <td style={CELL}>{who}</td>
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
