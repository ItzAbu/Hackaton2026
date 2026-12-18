// Roadmap pubblica: cosa c'è già, cosa è in preparazione e cosa viene dopo. Testo per chi visita il sito.
// La rotta "/roadmap" la avvolge in PublicPage (routes.tsx).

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

export function RoadmapPage() {
  return (
    <div className="lp-road">
      <p className="lp-road-intro">
        Ecco a che punto siamo e cosa arriva dopo. Lo stato è scritto accanto a ogni gruppo di voci.
      </p>
      {PHASES.map((phase) => (
        <section key={phase.label} className="lp-road-sec" aria-labelledby={`road-${phase.label}`}>
          <h2 id={`road-${phase.label}`}>
            <span className="lp-road-tag">{phase.label}</span>
          </h2>
          <ul className="lp-road-list">
            {phase.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
