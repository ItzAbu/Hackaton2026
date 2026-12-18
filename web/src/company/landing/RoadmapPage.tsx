// Roadmap pubblica: cosa c'è già, cosa è in preparazione e cosa viene dopo. Testo per chi visita il sito.
// La rotta "/roadmap" la avvolge in PublicPage (routes.tsx); la home mostra la stessa linea (Roadmap) nella sezione #roadmap.

type Phase = { label: string; items: string[] };

const PHASES: Phase[] = [
  {
    label: "Fatto",
    items: [
      "Accesso per aziende e per candidati, con account facoltativo per il candidato",
      "Richiesta di accesso aziendale, approvata dall'amministratore del servizio",
      "Escape room 3D con stanze di difficoltà crescente per i ruoli sviluppatore ed elettricista",
      "Inviti ai candidati via email, con QR code",
      "Area aziende: panoramica, elenco candidati, confronto, giochi e report scaricabili in CSV",
      "Pagine pubbliche con privacy e aiuto",
    ],
  },
  {
    label: "In corso",
    items: ["Cookie Policy e Termini di servizio"],
  },
  {
    label: "Prossimo",
    items: ["Un altro ruolo di gioco, se c'è tempo"],
  },
];

// Fase in corso: la linea è piena fino a qui.
const CURRENT = PHASES.findIndex((p) => p.label === "In corso");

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
        Ecco a che punto siamo e cosa arriva dopo. Lo stato è scritto accanto a ogni gruppo di voci.
      </p>
      <Roadmap headingLevel={2} />
    </>
  );
}
