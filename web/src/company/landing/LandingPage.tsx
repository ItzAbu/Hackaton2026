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

const CANDIDATE: { icon: IconName; title: string; text: string }[] = [
  { icon: "key", title: "Ricevi l'invito", text: "L'azienda ti manda un link personale, per email o come QR code. Vale per una sola partita e ha una scadenza." },
  { icon: "cube", title: "Gioca dal browser", text: "Nessuna installazione: basta un computer con un browser recente. Puoi giocare quando vuoi, entro la scadenza." },
  { icon: "users", title: "Account utente facoltativo", text: "Puoi giocare anche solo col link. Con un account vedi tutti i tuoi inviti in un unico posto." },
  { icon: "shield", title: "Consenso e trasparenza", text: "Prima di iniziare vedi cosa viene misurato e perché. Senza il tuo consenso non parte alcun dato." },
];

const FAQ: { q: string; a: string }[] = [
  { q: "Quali dati raccoglie il gioco?", a: "Solo quelli legati al compito: risposte, tempi, tentativi, aiuti usati e alcuni segnali sul comportamento in gioco (per esempio quante volte si lascia la finestra). Niente webcam, microfono, schermo, indirizzo IP né stime di emozioni o personalità." },
  { q: "Quanto dura una partita?", a: "Dipende dal ruolo e dalle stanze: ogni stanza ha un tempo limite, mostrato prima di iniziare. L'invito ha una scadenza, quindi puoi scegliere tu quando giocare." },
  { q: "Su quali dispositivi si gioca?", a: "Da un computer con un browser recente, senza installare nulla. Il gioco è pensato per tastiera e mouse; su telefono e tablet l'esperienza può essere limitata." },
  { q: "Chi decide chi assumere?", a: "Una persona. Il punteggio è un supporto alla decisione: non esclude nessun candidato in automatico e va letto insieme al colloquio." },
  { q: "Come funziona la cancellazione dei dati?", a: "I dati dei candidati vengono cancellati in automatico dopo 180 giorni. La cancellazione anticipata è possibile a richiesta; chi ha un account utente può eliminarlo in qualsiasi momento." },
  { q: "Il candidato vede il proprio punteggio?", a: "No: punteggi e metriche li vede l'azienda che l'ha invitato (e il gestore della piattaforma solo in percentuale). Il candidato vede lo stato dei suoi inviti e può sempre rivolgersi all'azienda per chiarimenti." },
  { q: "Quanto costa?", a: "Piani in arrivo: oggi il servizio è gratuito per la prova. Prima di qualsiasi pagamento ti avvisiamo con chiarezza." },
  { q: "Serve un account per giocare?", a: "No. Basta il link d'invito. L'account utente è facoltativo e serve solo a ritrovare tutti gli inviti in un posto solo." },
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
                <Link to="/candidate/register?next=company" className="co-btn co-btn-primary lp-btn-lg">
                  Prova gratis <Chevron />
                </Link>
                <a href="#come-funziona" className="co-btn co-btn-secondary lp-btn-lg">Come funziona</a>
              </div>
              <p className="lp-hero-note">Come iniziare: crea il tuo account utente, chiedi l'accesso per la tua azienda e inizi a invitare i candidati.</p>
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
            <Link to="/privacy" className="lp-textlink">
              Leggi tutti i dettagli su privacy e dati <Chevron />
            </Link>
          </Reveal>
        </section>

        <section id="candidati" className="lp-section" aria-labelledby="lp-cand">
          <Reveal className="lp-head">
            <h2 id="lp-cand">Per i candidati</h2>
            <p>Hai ricevuto un invito? Ecco cosa aspettarti.</p>
          </Reveal>
          <ul className="lp-trust">
            {CANDIDATE.map((t, i) => (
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
            <div className="lp-hero-cta">
              <Link to="/candidate/register" className="co-btn co-btn-secondary lp-btn-lg">Crea un account utente</Link>
              <Link to="/candidate/login" className="lp-textlink">Hai già un account? Accedi <Chevron /></Link>
            </div>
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

        <section className="lp-cta" aria-labelledby="lp-cta-h">
          <Reveal>
            <h2 id="lp-cta-h">Prova {PRODUCT_NAME} con la tua azienda</h2>
            <p>Tre passi: crea il tuo account utente, chiedi l&apos;accesso per la tua azienda (lo approva l&apos;amministratore), poi invita il primo candidato e leggi il report.</p>
            <div className="lp-hero-cta">
              <Link to="/candidate/register?next=company" className="co-btn co-btn-primary lp-btn-lg">
                Prova gratis <Chevron />
              </Link>
              <Link to="/company/login" className="co-btn co-btn-secondary lp-btn-lg">Area aziende</Link>
            </div>
          </Reveal>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
