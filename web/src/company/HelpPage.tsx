const STEPS = [
  { t: "Crea il candidato", d: "Dalla pagina Candidati inserisci nome ed email." },
  { t: "Invia il link", d: "Copia il link d'invito e mandalo al candidato: vale per una sola partita." },
  { t: "Il candidato gioca", d: "Legge cosa viene misurato, dà il consenso e gioca l'escape room." },
  { t: "Leggi il report", d: "Nel dettaglio del candidato trovi punteggi per competenza e metriche." },
];

const FAQ = [
  { q: "Quanto dura il gioco?", a: "Il gioco Sviluppatore ha 5 stanze di difficoltà crescente, dallo Stagista al Tech Lead: al massimo 50 minuti in tutto, con fino a 18 enigmi estratti a caso per ogni candidato. Il candidato sceglie il linguaggio tra 15. Il gioco Elettricista ha anch'esso 5 stanze di difficoltà crescente, al massimo 50 minuti in tutto, con prove pratiche e teoriche; non c'è la scelta del linguaggio. In tutti e due i giochi il menu di pausa non ferma il tempo." },
  { q: "Cosa vede il candidato?", a: "Prima di giocare vede cosa viene misurato e come saranno usati i dati; alla fine un riepilogo." },
  { q: "Come si calcola il punteggio?", a: "Lo calcola solo il server, per competenza, in base a correttezza, errori e aiuti usati. Il candidato non può influenzarlo dal browser." },
  { q: "Il punteggio decide chi assumere?", a: "No. È un supporto alla decisione: decide una persona." },
  { q: "Il candidato può giocare più volte?", a: "No, ogni link permette una sola partita." },
];

export function HelpPage() {
  return (
    <div className="co-stack">
      <section className="co-card">
        <h2 className="co-h2">Guida rapida</h2>
        <ol className="co-steps co-steps-col">
          {STEPS.map((s, i) => (
            <li key={s.t}>
              <span className="co-step-n">{i + 1}</span>
              <div>
                <strong>{s.t}</strong>
                <p className="co-muted">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="co-card">
        <h2 className="co-h2">Domande frequenti</h2>
        {FAQ.map((f) => (
          <details key={f.q} className="co-faq">
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
