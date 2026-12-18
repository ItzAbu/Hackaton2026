// Roadmap pubblica: le tappe principali con la data prevista. Testo per chi visita il sito.
// La rotta "/roadmap" la avvolge in PublicPage (routes.tsx); la home mostra la stessa linea (Roadmap) nella sezione #roadmap.

type Phase = { label: string; items: string[] };

const PHASES: Phase[] = [
  {
    label: "28 dicembre 2026",
    items: [
      "Invio della richiesta di finanziamento “ON - Oltre Nuove imprese a tasso zero” di Invitalia",
      "Avvio delle pratiche di costituzione della S.r.l.",
    ],
  },
  {
    label: "15 marzo 2027",
    items: ["Fine dello sviluppo della web app (MVP)", "Primi ambienti 3D e VR", "Test interni"],
  },
  {
    label: "30 aprile 2027",
    items: ["Lancio ufficiale della piattaforma", "Attivazione dei piani in abbonamento", "Avvio del marketing B2B"],
  },
  {
    label: "1 settembre 2027",
    items: ["Prime aziende pilota della regione", "Partecipazione a eventi HR", "Raggiungimento del break-even"],
  },
];

// Prossima tappa: evidenziata, la linea è piena fino a qui. Da spostare avanti quando una tappa è raggiunta.
const CURRENT = 0;

/** Linea di avanzamento con le tappe (orizzontale, verticale su telefono). Usata nella home e in /roadmap. */
export function Roadmap({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <ol className="lp-road">
      {PHASES.map((phase, i) => (
        <li
          key={phase.label}
          className={`lp-road-step ${i < CURRENT ? "is-done" : i === CURRENT ? "is-current" : "is-next"}`}
          aria-current={i === CURRENT ? "step" : undefined}
        >
          <span className="lp-road-dot" aria-hidden="true" />
          <H className="lp-road-h">
            <span className="lp-road-tag">{phase.label}</span>
          </H>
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
  return (
    <>
      <p className="lp-road-intro">
        Le tappe principali, con la data prevista. È evidenziata la prossima.
      </p>
      <Roadmap headingLevel={2} />
    </>
  );
}
