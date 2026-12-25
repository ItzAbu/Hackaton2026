// Pagine /cookie e /termini: bozze, con l'avviso in cima. I testi stanno in legalTexts.ts.
import type { Lang } from "../lang";
import { LEGAL_TEXTS } from "./legalTexts";

export function LegalPage({ page, lang }: { page: "cookie" | "terms"; lang: Lang }) {
  const t = LEGAL_TEXTS[lang];
  return (
    <div className="co-stack">
      <div className="co-alert co-alert-err" role="note">
        <p><strong>{t.draft}</strong></p>
        <p>{t.note}</p>
      </div>
      {t[page].map((s) => (
        <section key={s.title} className="co-card">
          <h2 className="co-h2">{s.title}</h2>
          {s.text.map((p) => <p key={p} className="co-lead">{p}</p>)}
          {s.table && (
            <div className="co-scroll">
              <table className="co-table co-table-text">
                <thead><tr>{s.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody>
                  {s.table.rows.map(([what, why, keep]) => (
                    <tr key={what}><th scope="row">{what}</th><td>{why}</td><td>{keep}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
