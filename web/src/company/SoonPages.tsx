import { ComingSoon, SoonButton, SoonField } from "./ComingSoon";
import { DEV_ROOMS } from "./rooms";
import { PLANS, formatCandidates, formatGames, formatPrice } from "./plans";

const STEPS = ["Ruolo e ambientazione", "Enigmi", "Tempo e punteggio", "Anteprima e pubblicazione"];

export function CreateGamePage() {
  return (
    <ComingSoon title="Crea gioco" intro="Qui potrai creare una nuova escape room per un ruolo della tua azienda.">
      <ol className="co-steps" aria-label="Passi della procedura">
        {STEPS.map((s, i) => (
          <li key={s} className={i === 0 ? "co-step-current" : ""} aria-current={i === 0 ? "step" : undefined}>
            <span className="co-step-n">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <section className="co-card">
        <h2 className="co-h2">1. Ruolo e ambientazione</h2>
        <div className="co-form-grid">
          <SoonField label="Nome del gioco" value="Es. Sala server" />
          <SoonField label="Ruolo" type="select" value="Sviluppatore software" />
          <SoonField label="Ambientazione" type="select" value="Sala server" />
          <SoonField label="Descrizione per il candidato" type="area" wide value="Cosa farà il candidato e quali competenze verranno misurate." />
        </div>
        <div className="co-actions">
          <SoonButton>Indietro</SoonButton>
          <SoonButton kind="primary">Avanti</SoonButton>
        </div>
      </section>
    </ComingSoon>
  );
}

export function EditGamePage({ id }: { id: string }) {
  return (
    <ComingSoon title="Modifica gioco" intro={`Qui potrai modificare il gioco (${id}): enigmi, tempo e aiuti.`}>
      <section className="co-card">
        <h2 className="co-h2">Enigmi</h2>
        <ul className="co-list">
          {DEV_ROOMS.map((p) => (
            <li key={p.id} className="co-list-row">
              <span>
                <strong>Livello {p.level}</strong> <span className="co-muted">· {p.title}, {p.puzzles} enigmi</span>
              </span>
              <span className="co-actions">
                <SoonButton>Sposta su</SoonButton>
                <SoonButton>Sposta giù</SoonButton>
                <SoonButton>Modifica</SoonButton>
                <SoonButton>Duplica</SoonButton>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="co-card">
        <h2 className="co-h2">Tempo e aiuti</h2>
        <div className="co-form-grid">
          <SoonField label="Tempo limite (minuti)" value="50" />
          <SoonField label="Aiuti per enigma" value="2" />
        </div>
        <div className="co-actions">
          <SoonButton kind="primary">Salva modifiche</SoonButton>
        </div>
      </section>
    </ComingSoon>
  );
}

export function PositionsPage() {
  return (
    <ComingSoon title="Posizioni" intro="Qui potrai creare le offerte di lavoro e collegarle a un gioco.">
      <section className="co-card">
        <div className="co-row-between">
          <h2 className="co-h2">Posizioni aperte</h2>
          <SoonButton kind="primary">Nuova posizione</SoonButton>
        </div>
        <div className="co-form-grid">
          <SoonField label="Titolo della posizione" value="Sviluppatore software junior" />
          <SoonField label="Gioco collegato" type="select" value="Sala server" />
          <SoonField label="Scadenza inviti (giorni)" value="14" />
        </div>
      </section>
    </ComingSoon>
  );
}

export function ReportsPage() {
  return (
    <ComingSoon title="Report" intro="Qui potrai esportare i risultati e confrontare i candidati.">
      <section className="co-card">
        <div className="co-row-between">
          <h2 className="co-h2">Esporta e confronta</h2>
          <span className="co-actions">
            <SoonButton>Esporta PDF</SoonButton>
            <SoonButton>Esporta CSV</SoonButton>
          </span>
        </div>
        <div className="co-form-grid">
          <SoonField label="Candidato A" type="select" value="Seleziona un candidato" />
          <SoonField label="Candidato B" type="select" value="Seleziona un candidato" />
        </div>
        <p className="co-muted">Il confronto è un supporto alla decisione: decide una persona.</p>
      </section>
    </ComingSoon>
  );
}

export function TeamPage() {
  return (
    <ComingSoon title="Team" intro="Qui potrai invitare i colleghi e assegnare i ruoli.">
      <section className="co-card">
        <h2 className="co-h2">Invita un collega</h2>
        <div className="co-form-grid">
          <SoonField label="Email del collega" value="nome@azienda.it" />
          <SoonField label="Ruolo" type="select" value="Recruiter" />
        </div>
        <div className="co-actions">
          <SoonButton kind="primary">Invia invito</SoonButton>
        </div>
      </section>
    </ComingSoon>
  );
}

export function SettingsPage() {
  return (
    <ComingSoon title="Impostazioni" intro="Qui potrai modificare i dati dell'azienda e l'informativa mostrata ai candidati.">
      <section className="co-card">
        <h2 className="co-h2">Dati azienda</h2>
        <div className="co-form-grid">
          <SoonField label="Nome azienda" value="La tua azienda" />
          <SoonField label="Logo" value="Nessun file selezionato" />
          <SoonField label="Testo dell'informativa" type="area" wide value="Testo aggiuntivo mostrato al candidato prima di giocare." />
        </div>
        <div className="co-actions">
          <SoonButton kind="primary">Salva</SoonButton>
        </div>
      </section>
      <section className="co-card">
        <h2 className="co-h2">Piano</h2>
        <p>
          <strong>Periodo di prova: nessun piano attivo</strong>
        </p>
        <div className="co-grid-cards">
          {PLANS.map((p) => (
            <div key={p.id}>
              <h3 className="co-h2">
                {p.name}
                {p.recommended ? " (consigliato)" : ""}
              </h3>
              <p>
                <strong>{formatPrice(p.yearlyPriceEur)}</strong>
              </p>
              <ul className="co-list">
                <li>{formatCandidates(p)}</li>
                <li>{formatGames(p)}</li>
                <li>{p.vr ? "Realtà virtuale inclusa" : "Senza realtà virtuale"}</li>
              </ul>
            </div>
          ))}
        </div>
        <p className="co-muted">L'attivazione dei piani arriverà presto. I candidati usano il servizio gratis.</p>
      </section>
    </ComingSoon>
  );
}
