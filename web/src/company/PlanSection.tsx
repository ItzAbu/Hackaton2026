import { useState } from "react";
import { api } from "./api";
import { PLANS, RESOURCE_LABEL, formatCandidates, formatDay, formatGames, formatPrice, formatRooms, planName, planWarning } from "./plans";
import type { PlanResource, PlanView } from "./types";
import { Loader, Progress } from "./ui";
import { usePlan } from "./usePlan";

/** Impostazioni > Piano: stato, consumo e richiesta di un altro piano. Lo cambia solo l'amministratore. */
export function PlanSection({ onToast }: { onToast: (m: string) => void }) {
  const { plan, error, setPlan } = usePlan();
  const [busy, setBusy] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  async function ask(send: () => Promise<PlanView>, done: string) {
    setBusy(true);
    setAskError(null);
    try {
      setPlan(await send());
      onToast(done);
    } catch (e) {
      setAskError(e instanceof Error ? e.message : "Richiesta non riuscita.");
    } finally {
      setBusy(false);
    }
  }

  const resources = Object.keys(RESOURCE_LABEL) as PlanResource[];
  // da sospesa l'avviso è lo stesso per tutto: si scrive una volta
  const warnings = plan ? [...new Set(resources.filter((r) => r !== "aiCreations" || plan.aiEnabled).flatMap((r) => planWarning(plan, r) ?? []))] : [];
  return (
    <section className="co-card co-stack" aria-labelledby="set-plan-h">
      <h2 id="set-plan-h" className="co-h2">Piano</h2>
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
      {!plan && !error && <Loader />}
      {plan && (
        <>
          <p>
            <strong>{planName(plan.plan)}, {plan.planStatus === "suspended" ? "sospeso" : "attivo"}</strong>
            {plan.planRenewsAt && `. Rinnovo: ${formatDay(plan.planRenewsAt)}`}
          </p>
          {warnings.length > 0 && <div className="co-notice">{warnings.map((w) => <p key={w}>{w}</p>)}</div>}
          <ul className="co-list co-plan-usage" aria-label="Consumo">
            {resources.map((r) => {
              const { used, max } = plan.usage[r];
              const off = r === "aiCreations" && !plan.aiEnabled;
              return (
                <li key={r}>
                  <span className="co-row-between">
                    <span>{RESOURCE_LABEL[r]}</span>
                    <strong>{off ? "Non attive" : max === null ? `${used}, senza limite` : `${used} su ${max}`}</strong>
                  </span>
                  {!off && max !== null && <Progress value={Math.min(used, max)} max={max} label={RESOURCE_LABEL[r]} />}
                </li>
              );
            })}
          </ul>
          <p className="co-caption">
            Inviti e creazioni con l'IA ripartono da zero il {formatDay(plan.resetsOn)}. Un candidato cancellato resta nel conto del mese.
            {!plan.aiEnabled && " La nostra IA è un supplemento a richiesta. Con la tua chiave l'IA non ha limiti."}
          </p>
          {!plan.aiEnabled && (plan.aiRequested
            ? <p role="status"><strong>Hai chiesto la nostra IA.</strong> La attiva chi gestisce SkillEscape.</p>
            : <div><button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => void ask(api.requestOurAi, "Hai chiesto la nostra IA.")}>Chiedi la nostra IA</button></div>)}
          <h3 className="co-h2">Confronta i piani</h3>
          <div className="co-grid-cards">
            {PLANS.map((p) => (
              <div key={p.id} className="co-plan">
                <h4><strong>{p.name}</strong></h4>
                <p>{formatPrice(p.yearlyPriceEur)}</p>
                <ul className="co-list">
                  <li>{formatCandidates(p)}</li>
                  <li>{formatGames(p)}</li>
                  <li>{formatRooms(p)}</li>
                  <li>Nostra IA, a richiesta: {p.aiPerMonth} creazioni al mese</li>
                </ul>
                {p.id === plan.plan ? <p className="co-top"><strong>Il tuo piano</strong></p>
                  : p.id === plan.planRequested ? <p className="co-top" role="status"><strong>Richiesta inviata</strong></p>
                    : <button type="button" className="co-btn co-btn-secondary co-top" disabled={busy} onClick={() => void ask(() => api.requestPlan(p.id), `Hai chiesto il piano ${p.name}.`)}>Chiedi questo piano<span className="co-sr"> {p.name}</span></button>}
              </div>
            ))}
          </div>
          {askError && <p className="co-alert co-alert-err" role="alert">{askError}</p>}
          <p className="co-muted">
            Il cambio lo attiva chi gestisce SkillEscape. Oggi non si paga, ma i limiti del piano valgono già. Dal 30 aprile 2027 serve un abbonamento annuale. Chi gioca non paga mai.
          </p>
        </>
      )}
    </section>
  );
}
