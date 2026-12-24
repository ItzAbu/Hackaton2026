import { useEffect, useState, type FormEvent } from "react";
import "./landing.css";
import { MAX_QUESTION, saveJobAd } from "../../guide/jobAd";
import { usePageLang, type Lang } from "../../lang";
import { RoomsPath, SkillBars } from "../DetailExtras";
import { buildInterview } from "../interview";
import { PLANS, type Plan } from "../plans";
import { Link, navigate } from "../router";
import { EXAMPLE } from "./example";
import { EXAMPLE_EN, AREAS_EN, QUESTIONS_EN } from "./exampleEn";
import { FAQ, FAQ_EN } from "./faq";
import { GAMES, SITE_IMAGE } from "./games";
import { LandingFooter, LandingNav, REGISTER } from "./parts";
import { HOME_TEXTS, type HomeTexts } from "./texts";
import { WirePuzzle } from "./WirePuzzle";

/** Righe del listino: una voce, un valore per piano (plans.ts). */
function priceRows(t: HomeTexts["prices"], lang: string): [string, (p: Plan) => string][] {
  const eur = new Intl.NumberFormat(lang === "it" ? "it-IT" : "en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: true });
  const upTo = (n: number | null) => (n === null ? t.unlimited : t.upTo(n));
  return [
    [t.year, (p) => eur.format(p.yearlyPriceEur)],
    [t.candidates, (p) => upTo(p.candidatesPerMonth)],
    [t.games, (p) => upTo(p.games)],
    [t.rooms, (p) => upTo(p.rooms)],
    [t.ai, (p) => upTo(p.aiPerMonth)],
  ];
}

/** main: il blu pieno è uno per schermata, in apertura è quello dell'annuncio */
function Actions({ t, main = true }: { t: HomeTexts["cta"]; main?: boolean }) {
  return (
    <div className="lp-actions">
      <Link to="/demo" className={`co-btn ${main ? "co-btn-primary" : "lp-btn-night"} lp-btn-lg`}>{t.demo}</Link>
      <Link to={REGISTER} className="co-btn lp-btn-night lp-btn-lg">{t.company}</Link>
    </div>
  );
}

/** La guida si apre con l'annuncio nel campo, senza inviarlo */
function JobAd({ t }: { t: HomeTexts["hero"] }) {
  const open = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    saveJobAd(String(new FormData(e.currentTarget).get("ad")));
    navigate("/guida");
  };
  return (
    <form className="lp-ad" onSubmit={open}>
      <label htmlFor="lp-ad">{t.ad}</label>
      <textarea id="lp-ad" name="ad" rows={3} required maxLength={MAX_QUESTION} aria-describedby="lp-ad-note" />
      <button type="submit" className="co-btn co-btn-primary lp-btn-lg">{t.send}</button>
      <p id="lp-ad-note">{t.note}</p>
    </form>
  );
}

/** Componenti e calcoli dell'area aziende; in inglese cambiano solo le parole. */
function SampleReport({ t, lang }: { t: HomeTexts["report"]; lang: Lang }) {
  const en = lang === "en";
  const example = en ? EXAMPLE_EN : EXAMPLE;
  const score = example.score!;
  return (
    <div className="lp-sheet lp-report-page">
      <p className="lp-report-name">{example.candidate.name} <span className="lp-tag">{t.tag}</span></p>
      <RoomsPath data={example} lang={lang} />
      <div className="co-cols">
        <section aria-labelledby="lp-h-score">
          <h3 className="co-h2" id="lp-h-score">{en ? "Score" : "Punteggio"}</h3>
          <p className="co-score-big">{score.total}<span> / {score.max}</span></p>
          <p>{t.score}</p>
          <SkillBars data={example} english={en ? AREAS_EN : undefined} />
        </section>
        <section aria-labelledby="lp-h-q">
          <h3 className="co-h2" id="lp-h-q">{en ? "Suggested interview questions" : "Domande suggerite per il colloquio"}</h3>
          <ol className="co-questions">
            {(en ? QUESTIONS_EN : buildInterview(EXAMPLE).personal).map((q) => (
              <li key={q.text}><p>{q.text}</p><p className="co-caption">{en ? "Linked to" : "Collegata a"}: {q.link}</p></li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

/** Ogni sezione con data-door ha la sua porta nel corridoio (SiteBackdrop.tsx): la prima a destra, poi alternate. */
export function LandingPage() {
  const [lang] = usePageLang();
  const t = HOME_TEXTS[lang];
  const [lit, setLit] = useState(false);

  useEffect(() => { document.title = t.title; }, [t]);
  useEffect(() => {
    // Arrivando da un'altra pagina con "/#sezione" il browser non scorre (la sezione nasce dopo il caricamento): lo fa qui.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className="lp lp-home">
      <LandingNav />
      <main id="contenuto" tabIndex={-1}>
        <section data-door className="lp-hero" aria-labelledby="lp-h1">
          <h1 id="lp-h1">{t.hero.h1}</h1>
          <p>{t.hero.text} {t.hero.langNote}</p>
          <JobAd t={t.hero} />
          <Actions t={t.cta} main={false} />
        </section>

        <section data-door id="come-funziona" className="lp-how" aria-labelledby="lp-h-how">
          <h2 id="lp-h-how">{t.how.h2}</h2>
          <div className="lp-sheet">
            <ol>
              {t.how.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
            </ol>
            <p className="lp-how-note">{t.how.note}</p>
          </div>
        </section>

        <section data-door className="lp-report" aria-labelledby="lp-h-report">
          <h2 id="lp-h-report">{t.report.h2}</h2>
          <p>{t.report.text}</p>
          <SampleReport t={t.report} lang={lang} />
        </section>

        <section data-door id="giochi" className="lp-games" aria-labelledby="lp-h-games">
          <h2 id="lp-h-games">{t.games.h2}</h2>
          <p>{t.games.text}</p>
          <div className="lp-games-row">
            <div className="lp-sheet">
              {t.games.list.map(([title, text, levels], i) => (
                <article key={title}>
                  <img src={GAMES[i].rooms[1].image} loading="lazy" width={1920} height={1080} alt={t.games.shot(title)} />
                  <div><h3>{title}</h3><p>{text}</p><p>{levels}</p></div>
                </article>
              ))}
              <p className="lp-games-own">{t.games.own}</p>
            </div>
            <div className={`lp-puzzle${lit ? " is-lit" : ""}`}>
              <img src={SITE_IMAGE} loading="lazy" width={2400} height={1350} alt={t.puzzle.shot} />
              <div>
                <h3>{t.puzzle.h3}</h3>
                <p>{t.puzzle.text}</p>
                <WirePuzzle t={t.puzzle} onSolved={() => setLit(true)} />
                {lit && <p><Link to="/demo">{t.puzzle.demo}</Link></p>}
                <p className="lp-small">{t.puzzle.note}</p>
              </div>
            </div>
          </div>
        </section>

        <section data-door id="prezzi" className="lp-prices" aria-labelledby="lp-h-prices">
          <h2 id="lp-h-prices">{t.prices.h2}</h2>
          <div className="lp-sheet">
            <p>{t.prices.text}</p>
            <table>
              <caption className="co-sr">{t.prices.caption}</caption>
              <thead>
                <tr><td />{PLANS.map((p) => <th key={p.id} scope="col">{p.name}</th>)}</tr>
              </thead>
              <tbody>
                {priceRows(t.prices, lang).map(([label, value]) => (
                  <tr key={label}><th scope="row">{label}</th>{PLANS.map((p) => <td key={p.id}>{value(p)}</td>)}</tr>
                ))}
              </tbody>
            </table>
            <p>{t.prices.report}</p>
          </div>
        </section>

        <section data-door className="lp-faq" aria-labelledby="lp-h-faq">
          <h2 id="lp-h-faq">{t.faq.h2}</h2>
          <div className="lp-sheet">
            {(lang === "it" ? FAQ : FAQ_EN).map(({ q, a }) => (
              <details key={q} className="co-faq"><summary>{q}</summary><p>{a}</p></details>
            ))}
            {/* Modulo nativo: apre /guida?q=..., la guida mette la domanda nel campo senza inviarla */}
            <form action="/guida">
              <label htmlFor="lp-q">{t.faq.label}</label>
              <input id="lp-q" name="q" type="text" required maxLength={500} autoComplete="off" placeholder={t.faq.placeholder} />
              <button type="submit" className="co-btn co-btn-secondary lp-btn-lg">{t.faq.send}</button>
              <p className="lp-small">{t.faq.note}</p>
            </form>
          </div>
        </section>

        <section data-door className="lp-end" aria-labelledby="lp-h-end">
          <h2 id="lp-h-end">{t.end.h2}</h2>
          <Actions t={t.cta} />
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
