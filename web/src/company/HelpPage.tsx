import type { Lang } from "../lang";
import { FAQ, FAQ_EN } from "./landing/faq";
import { TEXTS } from "./publicTexts";

export function HelpPage({ lang = "it" }: { lang?: Lang }) {
  const t = TEXTS[lang].help;
  return (
    <div className="co-stack">
      <section className="co-card">
        <h2 className="co-h2">{t.guide}</h2>
        <ol className="co-questions">
          {t.steps.map((s) => (
            <li key={s.t}>
              <strong>{s.t}</strong>
              <p className="co-muted">{s.d}</p>
            </li>
          ))}
        </ol>
        {t.note && <p className="co-muted co-top">{t.note}</p>}
      </section>
      <section className="co-card">
        <h2 className="co-h2">{t.faqTitle}</h2>
        {[...t.faq, ...(lang === "it" ? FAQ : FAQ_EN)].map((f) => (
          <details key={f.q} className="co-faq">
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
