import { useEffect } from "react";
import "./landing.css";
import { COMPANY_LEGAL_NAME, PRODUCT_NAME, TAGLINE } from "../brand";
import { BrandLogo } from "../brand/Logo";
import { Icon, type IconName } from "../icons";
import { Link } from "../router";
import { AuthBackdrop } from "../AuthBackdrop";
import { Chevron, LandingFooter, LandingNav, Reveal } from "./parts";

const DEMO_LINK = "/candidate/register?next=company";

// Report di esempio per la vetrina: dati fittizi, sempre etichettati "Esempio" in pagina.
const EXAMPLE_ROWS: { name: string; score: number }[] = [
  { name: "Candidato A", score: 82 },
  { name: "Candidato B", score: 67 },
  { name: "Candidato C", score: 54 },
];
const EXAMPLE_SKILLS: { label: string; value: number }[] = [
  { label: "Problem solving", value: 78 },
  { label: "Precisione", value: 64 },
  { label: "Uso degli aiuti", value: 41 },
];

const COMPANY_STEPS: { t: string; d: string }[] = [
  { t: "Crea l'account e chiedi l'accesso", d: "Ti registri come utente e chiedi l'accesso per la tua azienda: lo approva l'amministratore." },
  { t: "Scegli il piano e il gioco", d: "Scegli il piano, poi seleziona le sfide o gli scenari VR più adatti al ruolo." },
  { t: "Invita i candidati", d: "Inserisci nome ed email e ottieni un link personale per ogni candidato." },
  { t: "Leggi il report completo", d: "Ricevi report sulle reali capacità di problem solving dei candidati." },
];

const CANDIDATE_STEPS: { t: string; d: string }[] = [
  { t: "Iscriviti gratuitamente", d: "Crei il tuo account in pochi secondi, oppure giochi direttamente dal link ricevuto dall'azienda." },
  { t: "Affronta sfide pratiche", d: "Escape room e prove coinvolgenti, direttamente dal browser." },
  { t: "Metti in mostra il tuo talento", d: "Dimostri quello che sai fare, oltre il CV." },
];

const BENEFITS: { icon: IconName; title: string; text: string }[] = [
  { icon: "shield", title: "Valutazione oggettiva e meritocratica", text: "Meno bias legati al CV: contano le competenze dimostrate sul campo." },
  { icon: "cube", title: "Esperienza coinvolgente e innovativa", text: "Gamification e realtà virtuale rendono la selezione stimolante." },
  { icon: "team", title: "Multisettoriale e scalabile via cloud", text: "Una soluzione adatta ad aziende di qualsiasi settore e dimensione." },
  { icon: "chart", title: "Reportistica dettagliata", text: "Report pronti per il team HR, inclusi in tutti i piani." },
];

const PLANS: { name: string; price: string; target: string; rows: [string, boolean][]; pro?: boolean }[] = [
  {
    name: "Starter",
    price: "€490",
    target: "Ideale per piccole imprese e startup.",
    rows: [["Fino a 50 candidati al mese", true], ["Massimo 3 giochi", true], ["Fruizione da browser, senza VR", false], ["Reportistica completa inclusa", true]],
  },
  {
    name: "Pro",
    price: "€1.490",
    target: "Ideale per PMI in crescita.",
    pro: true,
    rows: [["Fino a 250 candidati al mese", true], ["Massimo 8 giochi", true], ["Supporto visori VR incluso", true], ["Reportistica completa inclusa", true]],
  },
  {
    name: "Enterprise",
    price: "€3.990",
    target: "Ideale per grandi aziende.",
    rows: [["Candidati illimitati", true], ["Giochi illimitati", true], ["Supporto visori VR incluso", true], ["Reportistica completa inclusa", true]],
  },
];

// bar: stesso valore di n, usato per la barra di confronto (scala sul massimo).
const STATS: { n: string; bar: number; title: string; text: string }[] = [
  { n: "+8,1%", bar: 8.1, title: "Recruitment software, mondo", text: "CAGR: da 3,77 mld USD (2026) a 5,3 mld USD (2030)." },
  { n: "+7,6%", bar: 7.6, title: "Recruitment software, Italia", text: "CAGR: da 92,4 mln USD (2026) a 122,2 mln USD (2030)." },
  { n: "+25,24%", bar: 25.24, title: "Gamification, mondo", text: "CAGR: da 36,46 mld USD (2026) a 112,32 mld USD (2031)." },
];
const STATS_MAX = 25.24;

const TEAM: { name: string; role: string }[] = [
  { name: "Abu Shahid Islam", role: "Full-stack Developer" },
  { name: "Nikita Simakov", role: "Front-end Developer" },
  { name: "Oleh Odokii", role: "Back-end Developer" },
  { name: "Francesco Muzi", role: "Back-end Developer" },
  { name: "Matteo Scoccianti", role: "Front-end Developer & Business Planner" },
  { name: "Federico Russo", role: "Public Relations (PR)" },
];

const initials = (n: string) => n.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

const TRUST: { icon: IconName; title: string; text: string }[] = [
  { icon: "shield", title: "Consenso prima di giocare", text: "Il candidato vede cosa viene misurato e perché. Senza consenso non parte alcun dato." },
  { icon: "eye", title: "Cosa non si raccoglie", text: "Niente webcam, microfono, schermo, IP né stime di emozioni o personalità." },
  { icon: "clock", title: "Conservati 180 giorni", text: "Poi i dati vengono cancellati in automatico. La cancellazione anticipata è possibile a richiesta." },
  { icon: "users", title: "Decide una persona", text: "Il punteggio è un supporto: non esclude nessuno in automatico." },
];

const FAQ: { q: string; a: string }[] = [
  { q: "Quali dati raccoglie il gioco?", a: "Solo quelli legati al compito: risposte, tempi, tentativi, aiuti usati e alcuni segnali sul comportamento in gioco (per esempio quante volte si lascia la finestra). Niente webcam, microfono, schermo, indirizzo IP né stime di emozioni o personalità." },
  { q: "Quanto dura una partita?", a: "Dipende dal ruolo e dalle stanze: ogni stanza ha un tempo limite, mostrato prima di iniziare. L'invito ha una scadenza, quindi puoi scegliere tu quando giocare." },
  { q: "Su quali dispositivi si gioca?", a: "Da un computer con un browser recente, senza installare nulla. Il gioco è pensato per tastiera e mouse; su telefono e tablet l'esperienza può essere limitata. Il supporto ai visori VR è incluso nei piani Pro ed Enterprise." },
  { q: "Chi decide chi assumere?", a: "Una persona. Il punteggio è un supporto alla decisione: non esclude nessun candidato in automatico e va letto insieme al colloquio." },
  { q: "Come funziona la cancellazione dei dati?", a: "I dati dei candidati vengono cancellati in automatico dopo 180 giorni. La cancellazione anticipata è possibile a richiesta; chi ha un account utente può eliminarlo in qualsiasi momento." },
  { q: "Il candidato vede il proprio punteggio?", a: "No: punteggi e metriche li vede l'azienda che l'ha invitato (e il gestore della piattaforma solo in percentuale). Il candidato vede lo stato dei suoi inviti e può sempre rivolgersi all'azienda per chiarimenti." },
  { q: "Quanto costa?", a: "Per candidati, studenti e lavoratori esterni è completamente gratuito. Per le aziende ci sono tre piani annuali, Starter, Pro ed Enterprise: trovi prezzi e differenze nella sezione Prezzi." },
  { q: "Serve un account per giocare?", a: "No. Basta il link d'invito. L'account utente è gratuito e serve a ritrovare tutti gli inviti in un posto solo." },
];

export function LandingPage() {
  useEffect(() => {
    document.title = `${PRODUCT_NAME} · ${TAGLINE}`;
  }, []);

  return (
    <div className="lp">
      <LandingNav />
      <main>
        <section className="lp-hero" aria-labelledby="lp-h1">
          <AuthBackdrop />
          <div className="lp-hero-shade" aria-hidden="true" />
          <div className="lp-hero-inner">
            <Reveal>
              <div className="lp-hero-logo"><BrandLogo height={110} /></div>
              <h1 id="lp-h1">Trasforma la selezione del personale in un&apos;esperienza immersiva</h1>
              <p className="lp-sub">
                Valuta le reali competenze pratiche dei candidati con escape room virtuali, sfide interattive e realtà virtuale.
              </p>
              <div className="lp-hero-cta">
                <Link to={DEMO_LINK} className="co-btn co-btn-primary lp-btn-lg">
                  Richiedi una demo <Chevron />
                </Link>
                <Link to="/candidate/register" className="co-btn co-btn-secondary lp-btn-lg">Partecipa gratis</Link>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="lp-intro" aria-labelledby="lp-intro-h">
          <Reveal>
            <h2 id="lp-intro-h">Un&apos;escape room per ogni ruolo</h2>
            <p>
              Recruiting gamificato con escape room 3D, sfide pratiche e realtà virtuale. Per ogni ruolo stanze di difficoltà crescente, giocabili dal browser: conta quello che il candidato sa fare, non solo il CV.
            </p>
          </Reveal>
        </section>

        <section className="lp-section lp-showcase" aria-labelledby="lp-show">
          <Reveal className="lp-head">
            <h2 id="lp-show">Il report per il team HR</h2>
            <p>Un esempio di come si presentano i risultati: dati fittizi, a scopo illustrativo.</p>
          </Reveal>
          <Reveal className="lp-tilt-stage">
            <div className="lp-tilt">
              <div className="lp-card lp-card-main">
                <div className="lp-card-head">
                  <span>Report di esempio</span>
                  <span className="lp-tag">Esempio</span>
                </div>
                <ul className="lp-rows">
                  {EXAMPLE_ROWS.map((r) => (
                    <li key={r.name}>
                      <div className="lp-row-top"><span>{r.name}</span><span>{r.score}%</span></div>
                      <div className="lp-track"><i style={{ width: `${r.score}%` }} /></div>
                    </li>
                  ))}
                </ul>
                <p className="lp-card-foot">Punteggi fittizi. Il punteggio supporta la decisione, non la sostituisce.</p>
              </div>
              <div className="lp-card lp-card-float">
                <div className="lp-card-head">
                  <span>Competenze</span>
                  <span className="lp-tag">Esempio</span>
                </div>
                <ul className="lp-rows">
                  {EXAMPLE_SKILLS.map((s) => (
                    <li key={s.label}>
                      <div className="lp-row-top"><span>{s.label}</span><span>{s.value}%</span></div>
                      <div className="lp-track"><i style={{ width: `${s.value}%` }} /></div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </section>

        <section id="come-funziona" className="lp-section" aria-labelledby="lp-steps">
          <Reveal className="lp-head">
            <h2 id="lp-steps">Come funziona</h2>
            <p>Per le aziende e per i candidati, senza installare nulla.</p>
          </Reveal>
          <div className="lp-cols">
            <Reveal>
              <div className="lp-col">
                <span className="lp-col-tag">Per le aziende</span>
                <h3>Dalla scelta del piano al report</h3>
                <ol>
                  {COMPANY_STEPS.map((s) => (
                    <li key={s.t}><strong>{s.t}</strong>{s.d}</li>
                  ))}
                </ol>
              </div>
            </Reveal>
            <Reveal delay={90}>
              <div className="lp-col lp-col-b">
                <span className="lp-col-tag">Per i candidati</span>
                <h3>Gratis, dal browser</h3>
                <ol>
                  {CANDIDATE_STEPS.map((s) => (
                    <li key={s.t}><strong>{s.t}</strong>{s.d}</li>
                  ))}
                </ol>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="perche" className="lp-band" aria-labelledby="lp-why">
          <div className="lp-band-in">
            <Reveal className="lp-head">
              <h2 id="lp-why">Perché scegliere {PRODUCT_NAME}</h2>
            </Reveal>
            <ul className="lp-trust">
              {BENEFITS.map((t, i) => (
                <li key={t.title}>
                  <Reveal delay={i * 70} className="lp-trust-card">
                    <span className="lp-step-icon"><Icon name={t.icon} size={22} /></span>
                    <h3>{t.title}</h3>
                    <p>{t.text}</p>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="prezzi" className="lp-section" aria-labelledby="lp-price">
          <Reveal className="lp-head">
            <h2 id="lp-price">Prezzi</h2>
            <p>Tre piani annuali scalabili. La reportistica completa è inclusa in tutti.</p>
          </Reveal>
          <ul className="lp-plans">
            {PLANS.map((p, i) => (
              <li key={p.name}>
                <Reveal delay={i * 80} className="lp-plan-wrap">
                  <div className={`lp-plan${p.pro ? " lp-plan-pro" : ""}`}>
                    {p.pro && <span className="lp-plan-badge">Consigliato</span>}
                    <h3>{p.name}</h3>
                    <p className="lp-plan-for">{p.target}</p>
                    <p className="lp-plan-price">{p.price}<span>/ anno</span></p>
                    <ul>
                      {p.rows.map(([r, ok]) => (
                        <li key={r} className={ok ? "" : "lp-no"}>{r}</li>
                      ))}
                    </ul>
                    <Link to={DEMO_LINK} className={`co-btn ${p.pro ? "co-btn-primary" : "co-btn-secondary"}`}>
                      Scegli {p.name} <Chevron />
                    </Link>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
          <Reveal>
            <div className="lp-free">
              <strong>Per candidati e studenti è gratis</strong>
              <span>L&apos;utilizzo della piattaforma per candidati, studenti e lavoratori esterni è completamente gratuito.</span>
            </div>
          </Reveal>
        </section>

        <section id="mercato" className="lp-section" aria-labelledby="lp-now">
          <Reveal className="lp-head">
            <h2 id="lp-now">Perché adesso</h2>
            <p>Il recruiting digitale e la gamification crescono: è il momento di cambiare il modo di selezionare.</p>
          </Reveal>
          <ul className="lp-stats">
            {STATS.map((s, i) => (
              <li key={s.title}>
                <Reveal delay={i * 80} className="lp-stat">
                  <span className="lp-stat-n">{s.n}</span>
                  <span className="lp-track lp-stat-bar" aria-hidden="true"><i style={{ width: `${(s.bar / STATS_MAX) * 100}%` }} /></span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
          <p className="lp-note">Stime di mercato 2026-2031</p>
        </section>

        <section id="chi-siamo" className="lp-section" aria-labelledby="lp-team">
          <Reveal className="lp-head">
            <h2 id="lp-team">Chi siamo</h2>
            <p>Il team di {COMPANY_LEGAL_NAME}</p>
          </Reveal>
          <ul className="lp-team">
            {TEAM.map((m, i) => (
              <li key={m.name}>
                <Reveal delay={(i % 3) * 70} className="lp-member">
                  <span className="lp-avatar" aria-hidden="true">{initials(m.name)}</span>
                  <div>
                    <h3>{m.name}</h3>
                    <p>{m.role}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </section>

        <section id="contatti" className="lp-section" aria-labelledby="lp-contact">
          <Reveal>
            <div className="lp-contact">
              <h2 id="lp-contact" className="lp-contact-h">Richiedi una demo</h2>
              <p>
                Vuoi vedere {PRODUCT_NAME} in azione? Crea il tuo account e richiedi l&apos;accesso per la tua azienda. Ci trovi anche a eventi e conferenze dedicati al mondo HR.
              </p>
              <div className="lp-hero-cta">
                <Link to={DEMO_LINK} className="co-btn co-btn-primary lp-btn-lg">
                  Richiedi una demo <Chevron />
                </Link>
              </div>
            </div>
          </Reveal>
        </section>

        <section id="trasparenza" className="lp-section" aria-labelledby="lp-trust">
          <Reveal className="lp-head">
            <h2 id="lp-trust">Trasparenza e dati</h2>
            <p>Raccogliamo solo ciò che serve a valutare come si svolge il compito, e lo diciamo con chiarezza.</p>
          </Reveal>
          <ul className="lp-trust">
            {TRUST.map((t, i) => (
              <li key={t.title}>
                <Reveal delay={i * 70} className="lp-trust-card">
                  <span className="lp-step-icon"><Icon name={t.icon} size={22} /></span>
                  <h3>{t.title}</h3>
                  <p>{t.text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
          <Reveal className="lp-center">
            <Link to="/privacy" className="lp-textlink">
              Leggi tutti i dettagli su privacy e dati <Chevron />
            </Link>
          </Reveal>
        </section>

        <section id="faq" className="lp-section lp-faq-sec" aria-labelledby="lp-faq">
          <Reveal className="lp-head">
            <h2 id="lp-faq">Domande frequenti</h2>
            <p>Le risposte alle domande più comuni, per aziende e candidati.</p>
          </Reveal>
          <Reveal className="lp-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </Reveal>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
