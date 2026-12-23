import { useEffect, useState } from "react";
import "./landing.css";
import { usePageLang } from "../../lang";
import { RoomsPath } from "../DetailExtras";
import { skillName } from "../format";
import { buildInterviewQuestions } from "../interview";
import { PLANS, type Plan } from "../plans";
import { Link } from "../router";
import { Progress } from "../ui";
import { EXAMPLE } from "./example";
import { GAMES, HERO_IMAGE, SITE_IMAGE } from "./games";
import { LandingFooter, LandingNav } from "./parts";
import { RoomLine } from "./RoomLine";
import { HOME_TEXTS, type HomeTexts } from "./texts";
import { WirePuzzle } from "./WirePuzzle";

const REGISTER = "/candidate/register?next=company";

/** Righe del listino: una voce, un valore per piano (plans.ts). */
function priceRows(t: HomeTexts["prices"], lang: string): [string, (p: Plan) => string][] {
  const eur = new Intl.NumberFormat(lang === "it" ? "it-IT" : "en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: true });
  const upTo = (n: number | null) => (n === null ? t.unlimited : t.upTo(n));
  return [
    [t.year, (p) => eur.format(p.yearlyPriceEur)],
    [t.candidates, (p) => upTo(p.candidatesPerMonth)],
    [t.games, (p) => upTo(p.games)],
  ];
}

export function LandingPage() {
  const [lang] = usePageLang();
  const t = HOME_TEXTS[lang];
  const [lit, setLit] = useState(false);
  const score = EXAMPLE.score!;

  useEffect(() => { document.title = t.title; }, [t]);
  useEffect(() => {
    // Arrivando da un'altra pagina con "/#sezione" il browser non scorre (la sezione nasce dopo il caricamento): lo fa qui.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className="lp lp-home">
      <LandingNav />
      <main id="contenuto" tabIndex={-1}>
        <section className="lp-hero" aria-labelledby="lp-h1">
          <img className="lp-hero-room" src={HERO_IMAGE} width={2400} height={1350} fetchPriority="high" alt={t.hero.shot} />
          <h1 id="lp-h1">{t.hero.h1}</h1>
          <div className="lp-hero-low">
            <p>{t.hero.text} {t.hero.langNote}</p>
            <Link to="/demo" className="co-btn co-btn-primary lp-btn-lg">{t.hero.cta}</Link>
          </div>
        </section>

        <section className={`lp-puzzle${lit ? " is-lit" : ""}`} aria-labelledby="lp-h-puzzle">
          <div className="lp-puzzle-room"><img src={SITE_IMAGE} loading="lazy" width={2400} height={1350} alt={t.puzzle.shot} /></div>
          <div className="lp-puzzle-panel">
            <h2 id="lp-h-puzzle">{t.puzzle.h2}</h2>
            <p>{t.puzzle.text}</p>
            <WirePuzzle t={t.puzzle} onSolved={() => setLit(true)} />
            <p className="lp-small">{t.puzzle.note}</p>
          </div>
        </section>

        <section id="come-funziona" className="lp-story" aria-labelledby="lp-h-match">
          <h2 id="lp-h-match">{t.match.h2}</h2>
          <p className="lp-story-sub lp-wide">{t.match.text}</p>
          <p className="lp-story-sub lp-tall">{t.match.textTall}</p>
          <RoomLine t={t.match} />
        </section>

        <section className="lp-report" aria-labelledby="lp-h-report">
          <div className="lp-report-head">
            <h2 id="lp-h-report">{t.report.h2}</h2>
            <p>{t.report.text}</p>
          </div>
          {/* Componenti e calcoli dell'area aziende, che per ora è solo in italiano */}
          <div className="lp-report-page" lang="it">
            <p className="lp-report-name">{EXAMPLE.candidate.name} <span className="lp-tag" lang={lang}>{t.report.tag}</span></p>
            <RoomsPath data={EXAMPLE} />
            <div className="co-cols">
              <section aria-labelledby="lp-h-score">
                <h3 className="co-h2" id="lp-h-score">Punteggio</h3>
                <p className="co-score-big">{score.total}<span> / {score.max}</span></p>
                <div className="co-skillbars">
                  {score.bySkill.map((s) => (
                    <div key={s.skill} className="co-skillrow">
                      <span>{skillName(s.skill)}</span>
                      <Progress value={s.score} max={s.max} label={`Competenza ${skillName(s.skill)}`} />
                      <span>{s.score}/{s.max}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section aria-labelledby="lp-h-q">
                <h3 className="co-h2" id="lp-h-q">Domande suggerite per il colloquio</h3>
                <ol className="co-questions">
                  {buildInterviewQuestions(EXAMPLE).slice(0, 3).map((q) => (
                    <li key={q.text}><p>{q.text}</p><p className="co-caption">Collegata a: {q.link}</p></li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        </section>

        <section className="lp-ask" aria-labelledby="lp-h-ask">
          <h2 id="lp-h-ask">{t.guide.h2}</h2>
          {/* Modulo nativo: apre /guida?q=..., la guida mette la domanda nel campo senza inviarla */}
          <form action="/guida">
            <input name="q" type="text" required maxLength={500} autoComplete="off" aria-label={t.guide.label} placeholder={t.guide.placeholder} />
            <button type="submit" className="co-btn co-btn-secondary lp-btn-lg">{t.guide.send}</button>
          </form>
          <ul>
            {t.guide.samples.map((q) => <li key={q}><Link to={`/guida?q=${encodeURIComponent(q)}`}>{q}</Link></li>)}
          </ul>
          <p className="lp-small">{t.guide.note}</p>
        </section>

        <section id="prezzi" className="lp-prices" aria-labelledby="lp-h-prices">
          <div>
            <h2 id="lp-h-prices">{t.prices.h2}</h2>
            <p>{t.prices.text}</p>
          </div>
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
          <div className="lp-prices-foot">
            <p>{t.prices.report}</p>
            <div>
              <p>{t.prices.next}</p>
              <Link to={REGISTER} className="co-btn co-btn-secondary lp-btn-lg">{t.prices.cta}</Link>
            </div>
          </div>
        </section>

        <section className="lp-data" aria-labelledby="lp-h-data">
          <h2 id="lp-h-data">{t.data.h2}</h2>
          {/* La linea, in scala con i giorni: la partita sta tutta nella prima tacca */}
          <p className="lp-keep"><span>{t.data.start}</span><span>{t.data.end}</span></p>
          <p className="lp-data-text">{t.data.text}</p>
          <p>{t.data.who} <Link to="/privacy">{t.data.link}</Link></p>
        </section>

        <section className="lp-end" aria-labelledby="lp-h-end">
          <img src={GAMES[1].rooms[0].image} loading="lazy" width={1920} height={1080} alt={t.end.shot} />
          <div>
            <h2 id="lp-h-end">{t.end.h2}</h2>
            <p>{t.end.text}</p>
            <Link to="/demo" className="co-btn co-btn-primary lp-btn-lg">{t.end.cta}</Link>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
