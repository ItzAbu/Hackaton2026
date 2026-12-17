import { Link } from "./router";

// Contenuto fedele a docs/dati.md: nessuna promessa in più.
export function PrivacyPage() {
  return (
    <div className="co-stack">
      <p className="co-lead">
        Il gioco misura come il candidato svolge il compito. Ecco cosa si raccoglie, per quanto tempo e chi lo vede.
      </p>
      <div className="co-grid-cards">
        <section className="co-card">
          <h2 className="co-h2">Cosa si raccoglie</h2>
          <ul className="co-checks">
            <li>Nome ed email del candidato, tenuti in una tabella separata dai dati di gioco.</li>
            <li>Eventi di gioco con un identificativo pseudonimo: ingresso e uscita dalla stanza, interazioni con gli oggetti, apertura degli enigmi, risposte inviate, modifiche alle risposte, aiuti richiesti.</li>
            <li>Posizione nella stanza, campionata ogni 2 secondi.</li>
            <li>Perdite di focus della finestra e incolla (solo il numero di caratteri, non il contenuto).</li>
            <li>Classe del dispositivo, fascia di larghezza dello schermo e fps medio, per controllare l'equità del confronto.</li>
            <li>Il consenso, con testo e versione, registrato prima del primo evento.</li>
          </ul>
        </section>
        <section className="co-card">
          <h2 className="co-h2">Cosa non si raccoglie</h2>
          <ul className="co-crosses">
            <li>Webcam, microfono, schermo, posizione geografica.</li>
            <li>Movimenti grezzi del mouse e tasti premuti.</li>
            <li>Stime di emozioni, stress, personalità, salute, età, genere, origine.</li>
            <li>Indirizzi IP e impronte del dispositivo.</li>
            <li>Domande su opinioni, vita privata, famiglia, salute.</li>
          </ul>
        </section>
      </div>
      <section className="co-card">
        <h2 className="co-h2">Conservazione e chi vede cosa</h2>
        <dl className="co-dl">
          <dt>Conservazione</dt>
          <dd>180 giorni dalla fine della sessione, poi cancellazione automatica.</dd>
          <dt>Cancellazione anticipata</dt>
          <dd>
            A richiesta. Dal <Link to="/company/candidates">dettaglio del candidato</Link> si può cancellare
            subito ogni suo dato, con il pulsante di cancellazione.
          </dd>
          <dt>Chi vede cosa</dt>
          <dd>Ogni azienda vede solo i propri candidati: punteggi e metriche, non gli eventi grezzi. Il gestore della piattaforma vede l'elenco di tutti i candidati (nome, email, azienda, stato, punteggio in percentuale) per gestire il servizio e le richieste di cancellazione.</dd>
          <dt>Chi decide</dt>
          <dd>Decide una persona: il punteggio non esclude nessuno in automatico. Il candidato può chiedere spiegazioni e revisione.</dd>
          <dt>Equità</dt>
          <dd>Le metriche di tempo non devono penalizzare chi ha una connessione lenta o dispositivi diversi.</dd>
        </dl>
      </section>
    </div>
  );
}
