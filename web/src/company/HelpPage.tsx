import type { Lang } from "../lang";
import { FAQ, FAQ_EN } from "./landing/faq";
import { FOLLOW_UP_TEXTS } from "./followUpTexts";
import { TEXTS } from "./publicTexts";

export function HelpPage({ lang = "it" }: { lang?: Lang }) {
  const t = TEXTS[lang].help;
  return (
    <div className="co-stack">
      <section className="co-card">
        <h2 className="co-h2">{t.companyTitle}</h2>
        <p className="co-lead">{t.company}</p>
        {t.note && <p className="co-muted co-top">{t.note}</p>}
      </section>
      <section className="co-card">
        <h2 className="co-h2">{t.candidateTitle}</h2>
        <p className="co-lead">{t.candidate}</p>
      </section>
      <section className="co-card">
        <h2 className="co-h2">{t.faqTitle}</h2>
        {[...(lang === "it" ? FAQ : FAQ_EN), ...t.faq, ...FOLLOW_UP_TEXTS[lang].faq].map((f) => (
          <details key={f.q} className="co-faq">
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
