import { ComingSoon, SoonButton, SoonField } from "./ComingSoon";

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

