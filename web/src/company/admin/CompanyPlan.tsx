import { useState, type FormEvent } from "react";
import { PLANS, RESOURCE_LABEL, formatDay, planName } from "../plans";
import type { PlanResource, PlanView } from "../types";
import { Progress, useToast } from "../ui";
import { adminApi, type AdminCompany, type PlanChange, type PlanPatch } from "./api";
import { fDateTime } from "./fmt";

const FIELD_LABEL: Record<string, string> = { plan: "Piano", planStatus: "Stato", planRenewsAt: "Rinnovo", planRequested: "Richiesta di piano", aiEnabled: "Nostra IA" };

function valueText(field: string, v: string | null): string {
  if (v === null) return field === "planRequested" ? "chiusa" : "nessuno";
  if (field === "planRenewsAt") return formatDay(v);
  if (field === "planStatus") return v === "suspended" ? "sospeso" : "attivo";
  if (field === "aiEnabled") return v === "true" ? "accesa" : "spenta";
  return planName(v);
}

/** Piano, stato, rinnovo e IA di un'azienda, con consumo e storico delle modifiche. */
export function CompanyPlan({ company: c, changes, onChanged }: { company: AdminCompany; changes: PlanChange[]; onChanged: () => void }) {
  const [plan, setPlan] = useState(c.plan);
  const [status, setStatus] = useState(c.planStatus);
  const [renewsAt, setRenewsAt] = useState(c.planRenewsAt ?? "");
  const [ai, setAi] = useState(c.aiEnabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  async function apply(patch: PlanPatch, done: string) {
    setBusy(true);
    setError(null);
    try {
      await adminApi.setPlan(c.id, patch);
      if (patch.plan) setPlan(patch.plan);
      toast.show(done);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    } finally {
      setBusy(false);
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    void apply({ plan, planStatus: status, planRenewsAt: renewsAt || null, aiEnabled: ai }, "Abbonamento salvato.");
  }

  return (
    <section className="co-card co-stack" aria-labelledby="ad-h-plan">
      <h2 className="co-h2" id="ad-h-plan">Abbonamento</h2>
      {c.demo && <p>Questa azienda ospita la demo pubblica: le partite della demo non hanno limiti di piano.</p>}
      {c.planRequested && (
        <div className="co-alert">
          <p><strong>Ha chiesto il piano {planName(c.planRequested)}.</strong> Ora ha {planName(c.plan)}.</p>
          <div className="co-actions">
            <button type="button" className="co-btn co-btn-primary" disabled={busy} onClick={() => void apply({ plan: c.planRequested! }, `Piano ${planName(c.planRequested!)} assegnato.`)}>Assegna {planName(c.planRequested)}</button>
            <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => void apply({ planRequested: null }, "Richiesta chiusa.")}>Chiudi la richiesta</button>
          </div>
        </div>
      )}
      <ul className="co-list co-plan-usage" aria-label="Consumo">
        {(Object.keys(RESOURCE_LABEL) as PlanResource[]).map((r) => {
          const { used, max } = c.usage[r];
          return (
            <li key={r}>
              <span className="co-row-between"><span>{RESOURCE_LABEL[r]}</span><strong>{max === null ? `${used}, senza limite` : `${used} su ${max}`}</strong></span>
              {max !== null && <Progress value={Math.min(used, max)} max={max} label={RESOURCE_LABEL[r]} />}
            </li>
          );
        })}
      </ul>
      <form className="co-form" onSubmit={save}>
        <div className="co-form-grid">
          <label className="co-field">
            <span>Piano</span>
            <select value={plan} onChange={(e) => setPlan(e.target.value as PlanView["plan"])}>
              {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="co-field">
            <span>Stato</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as PlanView["planStatus"])}>
              <option value="active">Attivo</option>
              <option value="suspended">Sospeso</option>
            </select>
          </label>
          <label className="co-field">
            <span>Rinnovo (facoltativo)</span>
            <input type="date" value={renewsAt} onChange={(e) => setRenewsAt(e.target.value)} />
          </label>
        </div>
        <label className="ad-check">
          <input type="checkbox" className="co-check" checked={ai} onChange={(e) => setAi(e.target.checked)} />
          <span>Creazioni con la nostra IA (supplemento)</span>
        </label>
        <p className="co-caption">Sospeso: si fermano nuovi inviti, giochi, stanze e creazioni con l'IA. Chi è già invitato gioca. Un rinnovo passato non blocca nulla da solo.</p>
        {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
        <div className="co-actions">
          <button type="submit" className="co-btn co-btn-primary" disabled={busy}>{busy ? "Salvo..." : "Salva abbonamento"}</button>
        </div>
      </form>
      <h3 className="co-h2">Storico</h3>
      {changes.length === 0 ? <p className="co-muted">Nessuna modifica.</p> : (
        <ul className="co-list">
          {changes.map((h) => (
            <li key={h.id}>
              {FIELD_LABEL[h.field] ?? h.field}: {valueText(h.field, h.before)} → {valueText(h.field, h.after)}
              <span className="co-caption co-block ad-wrap">{fDateTime(h.createdAt)}, {h.changedBy}</span>
            </li>
          ))}
        </ul>
      )}
      {toast.node}
    </section>
  );
}
