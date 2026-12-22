import { useEffect } from "react";
import "./landing.css";
import { COMPANY_LEGAL_NAME, PRODUCT_NAME, TAGLINE } from "../brand";
import { skillName } from "../format";
import { PLANS, formatPrice, type Plan } from "../plans";
import { Link } from "../router";
import { LandingFooter, LandingNav } from "./parts";
import { Roadmap } from "./RoadmapPage";
import { RoomPanel } from "./RoomPanel";

const DEMO_LINK = "/candidate/register?next=company";

// Scheda di esempio: dati fittizi, sempre etichettati "Esempio" in pagina.
const EXAMPLE_SKILLS: [string, number][] = [
  ["sicurezza", 86],
  ["circuiti", 74],
  ["diagnosi", 61],
  ["calcolo", 55],
  ["normativa", 38],
];

type Item = { t: string; d: string };

const REPORT_PARTS: Item[] = [
  { t: "Punteggio per competenza", d: "Lo calcola il server da correttezza, errori e aiuti usati, con le stesse regole per tutti." },
  { t: "Enigma per enigma", d: "Cosa è stato risolto, in quanti tentativi e con quanti aiuti." },
  { t: "Domande per il colloquio", d: "Spunti legati al ruolo e alle competenze emerse nella partita." },
  { t: "Confronto tra candidati", d: "Affiancati, a parità di gioco. L'elenco si scarica in CSV." },
];

const COMPANY_STEPS: Item[] = [
  { t: "Crea l'account e chiedi l'accesso", d: "Ti registri come utente e chiedi l'accesso per la tua azienda: lo approva l'amministratore." },
  { t: "Scegli il piano e il gioco", d: "Oggi puoi scegliere tra Sviluppatore ed Elettricista." },
  { t: "Invita i candidati", d: "Inserisci nome ed email e ottieni un link personale per ogni candidato." },
  { t: "Leggi il report", d: "Lo trovi nella tua area quando il candidato ha finito, prima di incontrarlo." },
];

const CANDIDATE_STEPS: Item[] = [
  { t: "Apri il link dell'azienda", d: "Funziona senza account. Se ne crei uno, gratuito, ritrovi lì tutti i tuoi inviti." },
  { t: "Leggi cosa viene misurato", d: "Vedi quali dati si raccolgono e perché. La partita parte solo con il tuo consenso." },
  { t: "Gioca le stanze", d: "Dal browser, senza installare nulla. Ogni stanza ha un tempo limite, mostrato prima di iniziare." },
];

const PLAN_TARGET: Record<Plan["id"], string> = {
  starter: "Ideale per piccole imprese e startup.",
  pro: "Ideale per PMI in crescita.",
  enterprise: "Ideale per grandi aziende.",
};

const planRows = (p: Plan): string[] => [
  p.candidatesPerMonth === null ? "Candidati illimitati" : `Fino a ${p.candidatesPerMonth} candidati al mese`,
  p.games === null ? "Giochi illimitati" : `Massimo ${p.games} giochi`,
  p.vr ? "Supporto visori VR incluso" : "Fruizione da browser, senza VR",
];

const TRUST: Item[] = [
  { t: "Consenso prima di giocare", d: "Il candidato vede cosa viene misurato e perché. Senza consenso non parte alcun dato." },
  { t: "Cosa non si raccoglie", d: "Niente webcam, microfono, schermo, IP né stime di emozioni o personalità." },
  { t: "Conservati 180 giorni", d: "Poi i dati vengono cancellati in automatico. La cancellazione anticipata è possibile a richiesta." },
  { t: "Decide una persona", d: "Il punteggio è un supporto: non esclude nessuno in automatico." },
];

const TEAM: { name: string; role: string }[] = [
  { name: "Abu Shahid Islam", role: "Full-stack Developer" },
  { name: "Nikita Simakov", role: "Front-end Developer" },
  { name: "Oleh Odokii", role: "Back-end Developer" },
  { name: "Francesco Muzi", role: "Back-end Developer" },
  { name: "Matteo Scoccianti", role: "Front-end Developer & Business Planner" },
  { name: "Federico Russo", role: "Public Relations (PR)" },
];

const FAQ: { q: string; a: string }[] = [
  { q: "Quali dati raccoglie il gioco?", a: "Solo quelli legati al compito: risposte, tempi, tentativi, aiuti usati e alcuni segnali sul comportamento in gioco (per esempio quante volte si lascia la finestra). Niente webcam, microfono, schermo, indirizzo IP né stime di emozioni o personalità." },
  { q: "Quanto dura una partita?", a: "Dipende dal ruolo e dalle stanze: ogni stanza ha un tempo limite, mostrato prima di iniziare. L'invito ha una scadenza, quindi puoi scegliere tu quando giocare." },
  { q: "Su quali dispositivi si gioca?", a: "Da un computer con un browser recente, senza installare nulla. Il gioco è pensato per tastiera e mouse; su telefono e tablet l'esperienza può essere limitata. Il supporto ai visori VR è incluso nei piani Pro ed Enterprise." },
  { q: "Chi decide chi assumere?", a: "Una persona. Il punteggio è un supporto alla decisione: non esclude nessun candidato in automatico e va letto insieme al colloquio." },
  { q: "Come funziona la cancellazione dei dati?", a: "I dati dei candidati vengono cancellati in automatico dopo 180 giorni. La cancellazione anticipata è possibile a richiesta; chi ha un account utente può eliminarlo in qualsiasi momento." },
  { q: "Il candidato vede il proprio punteggio?", a: "No: punteggi e metriche li vede l'azienda che l'ha invitato (e il gestore della piattaforma solo in percentuale). Il candidato vede lo stato dei suoi inviti e può sempre rivolgersi all'azienda per chiarimenti." },
  { q: "Quanto costa?", a: "Per i candidati è completamente gratuito. Per le aziende ci sono tre piani annuali, Starter, Pro ed Enterprise: trovi prezzi e differenze nella sezione Prezzi." },
  { q: "Serve un account per giocare?", a: "No. Basta il link d'invito. L'account utente è gratuito e serve a ritrovare tutti gli inviti in un posto solo." },
];

function Defs({ items, className = "" }: { items: Item[]; className?: string }) {
  return (
    <dl className={`lp-defs ${className}`}>
      {items.map((r) => (
        <div key={r.t}><dt>{r.t}</dt><dd>{r.d}</dd></div>
      ))}
    </dl>
  );
}

function Steps({ title, items }: { title: string; items: Item[] }) {
  return (
    <div>
      <h3>{title}</h3>
      <ol className="lp-steps">
        {items.map((s) => (
          <li key={s.t}><strong>{s.t}</strong>{s.d}</li>
        ))}
      </ol>
    </div>
  );
}

export function LandingPage() {
  useEffect(() => {
    document.title = `${PRODUCT_NAME} · ${TAGLINE}`;
    // Arrivando da un'altra pagina con "/#sezione" il browser non scorre (la sezione nasce dopo il caricamento): lo fa qui.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className="lp">
      <LandingNav />
      <main id="contenuto" tabIndex={-1}>
        <section className="lp-hero" aria-labelledby="lp-h1">
          <div>
            <h1 id="lp-h1">Prima del colloquio, cinque stanze da risolvere</h1>
            <p className="lp-sub">
              {PRODUCT_NAME} mette i candidati in un&apos;escape room 3D costruita sul loro mestiere. Loro risolvono problemi
              tipici del ruolo, dal browser e in 50 minuti al massimo. Tu leggi com&apos;è andata, competenza per competenza.
            </p>
            <div className="lp-actions">
              <Link to={DEMO_LINK} className="co-btn co-btn-primary lp-btn-lg">Richiedi una demo</Link>
              <Link to="/demo" className="co-btn co-btn-secondary lp-btn-lg">Prova un gioco</Link>
            </div>
            <p className="lp-hero-note">
              Sei un candidato? <Link to="/candidate/register">Partecipa gratis</Link>
            </p>
          </div>
          <RoomPanel />
        </section>

        <section className="lp-section" aria-labelledby="lp-show">
          <div className="lp-head">
            <h2 id="lp-show">Cosa leggi quando la partita finisce</h2>
          </div>
          <div className="lp-report">
            <div className="lp-sheet">
              <div className="lp-sheet-head">
                <h3>Candidato A</h3>
                <span className="lp-tape">Esempio</span>
              </div>
              <table className="lp-scores">
                <caption>Gioco Elettricista, punteggio per competenza. Dati fittizi.</caption>
                <tbody>
                  {EXAMPLE_SKILLS.map(([skill, value]) => (
                    <tr key={skill}>
                      <th scope="row">{skillName(skill)}</th>
                      <td>
                        <div className="lp-score">
                          <span className="lp-gauge" aria-hidden="true"><i style={{ width: `${value}%` }} /></span>
                          {value}%
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="lp-sheet-foot">Il punteggio supporta la decisione, non la sostituisce.</p>
            </div>
            <Defs items={REPORT_PARTS} />
          </div>
        </section>

        <section id="come-funziona" className="lp-section" aria-labelledby="lp-steps">
          <div className="lp-head">
            <h2 id="lp-steps">Come funziona</h2>
          </div>
          <div className="lp-cols">
            <Steps title="Per le aziende" items={COMPANY_STEPS} />
            <Steps title="Per i candidati" items={CANDIDATE_STEPS} />
          </div>
        </section>

        <section id="perche" className="lp-section lp-split" aria-labelledby="lp-why">
          <div className="lp-head">
            <h2 id="lp-why">Cosa aggiunge al CV, e cosa no</h2>
          </div>
          <div className="lp-prose">
            <p>
              Un CV dice cosa una persona ha studiato e dove ha lavorato. Una partita mostra come affronta un guasto, un errore
              nel codice o una regola di sicurezza quando ha il problema davanti e il tempo che scorre.
            </p>
            <p>
              Non misura tutto: carattere, motivazione ed esperienza restano materia del colloquio. E i giochi pronti oggi sono
              due, Sviluppatore ed Elettricista. Se cerchi un altro ruolo, per ora non siamo lo strumento giusto.
            </p>
          </div>
        </section>

        <section id="prezzi" className="lp-section" aria-labelledby="lp-price">
          <div className="lp-head">
            <h2 id="lp-price">Prezzi</h2>
            <p>Tre piani annuali. La reportistica completa è inclusa in tutti. Per i candidati è gratis.</p>
          </div>
          <ul className="lp-plans">
            {PLANS.map((p) => (
              <li key={p.id} className="lp-plan">
                <div className="lp-plan-name">
                  <h3>{p.name}</h3>
                  {p.recommended && <span className="lp-tape">Consigliato</span>}
                  <p>{PLAN_TARGET[p.id]}</p>
                </div>
                <ul className="lp-plan-rows">
                  {planRows(p).map((r) => <li key={r}>{r}</li>)}
                </ul>
                <p className="lp-plan-price">{formatPrice(p.yearlyPriceEur)}</p>
                <Link to={DEMO_LINK} className={`co-btn ${p.recommended ? "co-btn-primary" : "co-btn-secondary"}`}>Scegli {p.name}</Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="trasparenza" className="lp-section lp-split" aria-labelledby="lp-trust">
          <div className="lp-head">
            <h2 id="lp-trust">Trasparenza e dati</h2>
            <p>Raccogliamo solo ciò che serve a valutare come si svolge il compito.</p>
            <p><Link to="/privacy">Leggi tutti i dettagli su privacy e dati</Link></p>
          </div>
          <Defs items={TRUST} className="lp-defs-2" />
        </section>

        <section id="roadmap" className="lp-section lp-split" aria-labelledby="lp-road-title">
          <div className="lp-head">
            <h2 id="lp-road-title">Roadmap</h2>
            <p>Le tappe principali, con la data prevista. La spia gialla segna la prossima.</p>
          </div>
          <Roadmap />
        </section>

        <section id="chi-siamo" className="lp-section lp-split" aria-labelledby="lp-team">
          <div className="lp-head">
            <h2 id="lp-team">Chi siamo</h2>
            <p>Il team di {COMPANY_LEGAL_NAME}</p>
          </div>
          <ul className="lp-team">
            {TEAM.map((m) => (
              <li key={m.name}><h3>{m.name}</h3><p>{m.role}</p></li>
            ))}
          </ul>
        </section>

        <section id="faq" className="lp-section lp-split" aria-labelledby="lp-faq">
          <div className="lp-head">
            <h2 id="lp-faq">Domande frequenti</h2>
          </div>
          <div className="lp-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="contatti" className="lp-contact" aria-labelledby="lp-contact">
          <div className="lp-contact-in">
            <h2 id="lp-contact">Vuoi usarlo per la tua azienda?</h2>
            <p>Crea il tuo account e richiedi l&apos;accesso. Prima, se vuoi, gioca tu una partita di prova.</p>
            <div className="lp-actions">
              <Link to={DEMO_LINK} className="co-btn lp-btn-lg lp-btn-light">Richiedi una demo</Link>
              <Link to="/demo" className="co-btn lp-btn-lg lp-btn-line">Prova un gioco</Link>
            </div>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
