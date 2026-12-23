// Roadmap pubblica: le tappe che riguardano chi usa il prodotto, con la data prevista (testi in ../publicTexts.ts).
// La rotta "/roadmap" la avvolge in PublicPage (BiPage.tsx).
import { useLang } from "../../lang";
import { TEXTS } from "../publicTexts";

// Prossima tappa: con il segno giallo. Da spostare avanti quando una tappa è raggiunta.
const CURRENT = 1;

/** Registro delle tappe, una riga per data. */
export function Roadmap({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const [lang] = useLang();
  const t = TEXTS[lang].roadmap;
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <ol className="lp-road">
      {t.phases.map((phase, i) => (
        <li
          key={phase.label}
          className={`lp-road-step ${i < CURRENT ? "is-done" : i === CURRENT ? "is-current" : "is-next"}`}
          aria-current={i === CURRENT ? "step" : undefined}
        >
          <H className="lp-road-h">{phase.label}</H>
          {i === CURRENT && <p className="lp-road-now">{t.next}</p>}
          <ul className="lp-road-list">
            {phase.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

export function RoadmapPage() {
  const [lang] = useLang();
  return (
    <>
      <p className="lp-road-intro">{TEXTS[lang].roadmap.intro}</p>
      <Roadmap headingLevel={2} />
    </>
  );
}
