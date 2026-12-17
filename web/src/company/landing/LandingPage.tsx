import { useEffect, type ReactNode } from "react";
import "./landing.css";
import { PRODUCT_NAME } from "../brand";
import { Icon, type IconName } from "../icons";
import { Link } from "../router";
import { CandidatesMock, CompareMock, ReportMock } from "./Mockups";
import { Chevron, LandingFooter, LandingNav, Reveal } from "./parts";

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "plus", title: "Crea l'invito", text: "Inserisci nome ed email del candidato e ottieni un link personale, valido per una sola partita." },
  { icon: "cube", title: "Il candidato gioca", text: "Legge cosa viene misurato, dà il consenso e affronta le stanze del suo ruolo, direttamente dal browser." },
  { icon: "chart", title: "Leggi il report", text: "Nel dettaglio trovi i punteggi per competenza, le metriche e una guida al colloquio." },
];

const TRUST: { icon: IconName; title: string; text: string }[] = [
  { icon: "shield", title: "Consenso prima di giocare", text: "Il candidato vede cosa viene misurato e perché. Senza consenso non parte alcun dato." },
  { icon: "eye", title: "Cosa non si raccoglie", text: "Niente webcam, microfono, schermo, IP né stime di emozioni o personalità." },
  { icon: "clock", title: "Conservati 180 giorni", text: "Poi i dati vengono cancellati in automatico. La cancellazione anticipata è possibile a richiesta." },
  { icon: "users", title: "Decide una persona", text: "Il punteggio è un supporto: non esclude nessuno in automatico." },
];

function ProductSection({ title, text, bullets, children, reverse }: { title: string; text: string; bullets: string[]; children: ReactNode; reverse?: boolean }) {
  return (
    <div className={`lp-product${reverse ? " lp-product-rev" : ""}`}>
      <Reveal className="lp-product-text">
        <h3>
          {title} <Chevron />
        </h3>
        <p>{text}</p>
        <ul className="lp-bullets">
          {bullets.map((b) => <li key={b}>{b}</li>)}
        </ul>
      </Reveal>
      <Reveal className="lp-product-mock" delay={120}>{children}</Reveal>
    </div>
  );
}

export function LandingPage() {
  useEffect(() => {
    document.title = `${PRODUCT_NAME} · Valuta i candidati con un'escape room`;
  }, []);

  return (
    <div className="lp">
      <LandingNav />
      <main>
        <section className="lp-hero" aria-labelledby="lp-h1">
          <div className="lp-hero-inner">
            <Reveal>
              <p className="lp-eyebrow">Valutazione dei candidati, in forma di gioco</p>
              <h1 id="lp-h1">Valuta le competenze dei candidati con un&apos;escape room</h1>
              <p className="lp-sub">
                Per ogni ruolo una stanza 3D con enigmi di difficoltà crescente. Tu ricevi un report per competenza e una guida al colloquio, il candidato sa sempre cosa viene misurato.
              </p>
              <div className="lp-hero-cta">
                <Link to="/company/login?tab=register" className="co-btn co-btn-primary lp-btn-lg">
                  Prova gratis <Chevron />
                </Link>
                <a href="#come-funziona" className="co-btn co-btn-secondary lp-btn-lg">Come funziona</a>
              </div>
              <p className="lp-hero-note">Decide sempre una persona: il punteggio non filtra nessuno in automatico.</p>
            </Reveal>
          </div>
        </section>

        <section id="come-funziona" className="lp-section" aria-labelledby="lp-steps">
          <Reveal className="lp-head">
            <h2 id="lp-steps">Come funziona</h2>
            <p>Tre passi, dall&apos;invito al report, senza installare nulla.</p>
          </Reveal>
          <ol className="lp-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <Reveal delay={i * 90} className="lp-step">
                  <span className="lp-step-n">0{i + 1}</span>
                  <span className="lp-step-icon"><Icon name={s.icon} size={22} /></span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        <section id="prodotto" className="lp-section lp-products" aria-labelledby="lp-prod">
          <Reveal className="lp-head">
            <h2 id="lp-prod">Tutto quello che serve per decidere</h2>
            <p>Dal quadro generale al singolo candidato, con numeri che puoi spiegare.</p>
          </Reveal>
          <ProductSection
            title="Panoramica dei candidati"
            text="Segui ogni invito dalla creazione al completamento e capisci a colpo d'occhio come procede il processo."
            bullets={[
              "Stato di ogni candidato, da invitato a completato",
              "Imbuto del processo e distribuzione dei punteggi",
              "Benchmark interno con i candidati già conclusi",
            ]}
          >
            <CandidatesMock />
          </ProductSection>
          <ProductSection
            reverse
            title="Report per competenza"
            text="Nel dettaglio del candidato trovi punteggi, metriche e una sintesi che descrive solo il compito svolto, con domande utili per il colloquio."
            bullets={[
              "Punteggi calcolati dal server, non alterabili dal browser",
              "Metriche su tempi, tentativi e aiuti",
              "Guida al colloquio con domande suggerite dai risultati",
            ]}
          >
            <ReportMock />
          </ProductSection>
          <ProductSection
            title="Confronto tra candidati"
            text="Metti fianco a fianco fino a quattro candidati, per competenza e per metrica, e discutine con il tuo team."
            bullets={[
              "Grafico per competenza con lettere A-D",
              "Tabella con i valori migliori evidenziati",
              "Pagina pronta da stampare",
            ]}
          >
            <CompareMock />
          </ProductSection>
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
            <Link to="/company/privacy" className="lp-textlink">
              Leggi tutti i dettagli su privacy e dati <Chevron />
            </Link>
          </Reveal>
        </section>

        <section className="lp-cta" aria-labelledby="lp-cta-h">
          <Reveal>
            <h2 id="lp-cta-h">Prova {PRODUCT_NAME} con la tua azienda</h2>
            <p>Crea l&apos;account, invita il primo candidato e leggi il report.</p>
            <div className="lp-hero-cta">
              <Link to="/company/login?tab=register" className="co-btn co-btn-primary lp-btn-lg">
                Prova gratis <Chevron />
              </Link>
              <Link to="/company/login" className="co-btn co-btn-secondary lp-btn-lg">Accedi</Link>
            </div>
          </Reveal>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
