// Tempo in più: scelta nell'invito e modifica prima dell'inizio. Il motivo non si chiede mai.
import { useId, useState } from "react";
import { api } from "./api";
import { EXTRA_TIMES } from "./followUp";
import type { CreatedCandidate, ExtraTime } from "./types";

export function ExtraTimeField({ value, onChange, disabled, label = "Tempo in più" }: {
  value: ExtraTime; onChange: (v: ExtraTime) => void; disabled?: boolean; label?: string;
}) {
  const note = useId();
  return (
    <div className="co-field">
      <label className="co-field">
        <span>{label}</span>
        <select value={value} onChange={(e) => onChange(Number(e.target.value) as ExtraTime)} disabled={disabled} aria-describedby={note}>
          {EXTRA_TIMES.map((p) => <option key={p} value={p}>{p ? `+${p}%` : "Nessuno"}</option>)}
        </select>
      </label>
      <span className="co-caption" id={note}>Non chiedere e non scrivere il motivo: può riguardare la salute.</span>
    </div>
  );
}

export function ExtraTimeCard({ id, value, onSaved }: { id: string; value: ExtraTime; onSaved: (v: ExtraTime, c: CreatedCandidate) => void }) {
  const [choice, setChoice] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      onSaved(choice, await api.setExtraTime(id, choice));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="co-card" aria-labelledby="co-h-extra">
      <h2 className="co-h2" id="co-h-extra">Tempo della prova</h2>
      <p>Si può cambiare finché il candidato non inizia. Allunga ogni stanza e non cambia il punteggio.</p>
      <div className="co-top"><ExtraTimeField value={choice} onChange={setChoice} disabled={saving} /></div>
      <div className="co-actions co-noprint">
        <button type="button" className="co-btn co-btn-secondary" disabled={saving || choice === value} onClick={() => void save()}>{saving ? "Salvo..." : "Salva il tempo"}</button>
      </div>
      <p className="co-caption co-top">Se hai già mandato il messaggio d'invito, avvisa il candidato: la durata scritta lì non si aggiorna.</p>
      {error && <p className="co-alert co-alert-err co-top" role="alert">{error}</p>}
    </section>
  );
}
