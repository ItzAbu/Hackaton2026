// Area utente di chi è nel team di un'azienda: apre l'area aziende o lascia il team.
import { useState } from "react";
import { clearToken as clearCompanyToken } from "../api";
import { TEAM_ROLE } from "../team";
import { candidateApi, type TeamInfo } from "./api";
import { OpenCompanyButton } from "./OpenCompanyButton";

export function TeamCard({ team, onLeft }: { team: TeamInfo; onLeft: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    if (!window.confirm(`Lasciare il team di ${team.companyName}? Perdi subito l'accesso ai suoi candidati. Per rientrare serve un nuovo invito.`)) return;
    setBusy(true);
    setError(null);
    try {
      await candidateApi.leaveTeam();
      clearCompanyToken();
      onLeft();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
      setBusy(false);
    }
  }

  return (
    <section className="cp-card cp-stack" aria-labelledby="cp-team-h">
      <h2 id="cp-team-h" className="cp-h2">Sei nel team di {team.companyName}</h2>
      <p className="cp-muted">
        {team.closed ? "L'azienda è chiusa: la sua area non si apre più." : `Il tuo ruolo: ${TEAM_ROLE[team.role].label.toLowerCase()}. ${TEAM_ROLE[team.role].can}`}
      </p>
      {!team.closed && <OpenCompanyButton />}
      <div>
        <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => void leave()}>{busy ? "Esco..." : "Lascia il team"}</button>
      </div>
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
    </section>
  );
}
