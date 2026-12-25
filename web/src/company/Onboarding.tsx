import { useState } from "react";
import { getFlag, setFlag } from "./localstore";
import { Link } from "./router";
import { useAccess } from "./team";
import type { CandidateListItem } from "./types";
import { Progress } from "./ui";

// Card "Primi passi": calcolata dai dati; l'utente può chiuderla e la chiusura resta nel browser.
export function Onboarding({ rows }: { rows: CandidateListItem[] }) {
  const [closed, setClosed] = useState(() => getFlag("dismissed"));
  // i primi passi cominciano da un invito
  const { edit } = useAccess();
  if (closed || !edit) return null;

  const steps: { label: string; done: boolean; to: string }[] = [
    { label: "Crea il primo candidato", done: rows.length > 0, to: "/company/candidates" },
    { label: "Un candidato ha dato il consenso", done: rows.some((c) => c.status !== "invited" && c.status !== "expired") || rows.some((c) => c.startedAt != null), to: "/company/candidates" },
    { label: "Una partita è conclusa", done: rows.some((c) => c.status === "finished"), to: "/company/candidates" },
    { label: "Apri un report", done: getFlag("report"), to: "/company/candidates" },
    { label: "Prova il confronto", done: getFlag("compare"), to: "/company/compare" },
  ];
  const n = steps.filter((s) => s.done).length;
  // Tutti i passi completati: la card sparisce da sola.
  if (n === steps.length) return null;

  return (
    <section className="co-card co-onboard" aria-labelledby="co-h-onb">
      <div className="co-row-between">
        <h2 className="co-h2" id="co-h-onb">Primi passi</h2>
        <button
          type="button"
          className="co-btn co-btn-secondary"
          onClick={() => { setFlag("dismissed"); setClosed(true); }}
        >
          Chiudi
        </button>
      </div>
      <p className="co-caption">{n} di {steps.length} completati</p>
      <Progress value={n} max={steps.length} label="Avanzamento dei primi passi" />
      <ol className="co-steps co-top">
        {steps.map((s) => (
          <li key={s.label} className={s.done ? "co-step-done" : ""}>
            <span className="co-step-mark" aria-hidden="true">{s.done ? "✓" : ""}</span>
            <span className="co-step-text">
              {s.done ? s.label : <Link to={s.to}>{s.label}</Link>}
            </span>
            <span className="co-caption">{s.done ? "(fatto)" : ""}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
