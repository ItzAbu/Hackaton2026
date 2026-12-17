// Anteprime del prodotto in miniatura, fatte con HTML e SVG. I valori sono d'esempio, non dati reali.
import type { ReactNode } from "react";

function Dots() {
  return (
    <span className="lp-dots" aria-hidden="true">
      <i /><i /><i />
    </span>
  );
}

function Panel({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`lp-panel ${className}`}>
      <div className="lp-panel-bar">
        <Dots />
        <span>{title}</span>
      </div>
      <div className="lp-panel-body">{children}</div>
    </div>
  );
}

/** Contenitore con inclinazione 3D: il pannello principale davanti, uno secondario dietro. */
export function Stage({ back, front, label, flip }: { back: ReactNode; front: ReactNode; label: string; flip?: boolean }) {
  return (
    <figure className={`lp-stage${flip ? " lp-stage-flip" : ""}`} aria-label={label}>
      <div className="lp-tilt" aria-hidden="true">
        <div className="lp-layer-back">{back}</div>
        <div className="lp-layer-front">{front}</div>
      </div>
      <figcaption className="lp-stage-cap">Esempio illustrativo con dati di prova</figcaption>
    </figure>
  );
}

const ROWS: { n: string; s: string; label: string; cls: string; v: number }[] = [
  { n: "A", s: "Candidato A", label: "completato", cls: "finished", v: 82 },
  { n: "B", s: "Candidato B", label: "completato", cls: "finished", v: 64 },
  { n: "C", s: "Candidato C", label: "in gioco", cls: "playing", v: 0 },
  { n: "D", s: "Candidato D", label: "consenso dato", cls: "consented", v: 0 },
  { n: "E", s: "Candidato E", label: "invitato", cls: "invited", v: 0 },
];

export function CandidatesMock() {
  return (
    <Stage
      label="Anteprima: elenco dei candidati con stato e punteggio"
      back={
        <Panel title="Distribuzione dei punteggi">
          <svg viewBox="0 0 300 130" className="lp-svg">
            {[0, 1, 2].map((i) => <line key={i} x1="0" x2="300" y1={20 + i * 40} y2={20 + i * 40} stroke="rgba(255,255,255,.07)" />)}
            {[18, 34, 70, 52, 24].map((h, i) => (
              <rect key={i} x={14 + i * 56} y={120 - h * 1.3} width="34" height={h * 1.3} rx="5" fill={i === 2 ? "#8b8cf6" : "rgba(255,255,255,.22)"} />
            ))}
          </svg>
        </Panel>
      }
      front={
        <Panel title="Candidati">
          <ul className="lp-rows">
            {ROWS.map((r) => (
              <li key={r.n}>
                <span className="co-avatar co-avatar-md" aria-hidden="true">{r.n}</span>
                <span className="lp-row-name">{r.s}</span>
                <span className={`co-badge-pill co-badge-${r.cls}`}>{r.label}</span>
                <span className="lp-bar"><i style={{ width: `${r.v}%` }} /></span>
                <span className="lp-row-v">{r.v ? `${r.v}%` : "-"}</span>
              </li>
            ))}
          </ul>
        </Panel>
      }
    />
  );
}

const SKILLS = [
  { n: "Lettura del codice", v: 80 },
  { n: "Debug", v: 60 },
  { n: "Logica", v: 72 },
];

export function ReportMock() {
  return (
    <Stage
      flip
      label="Anteprima: punteggio per competenza e guida al colloquio"
      back={
        <Panel title="Guida al colloquio">
          <ol className="lp-questions">
            <li>Come cambierebbe il risultato dello snippet se modificassimo la condizione?</li>
            <li>Oltre alla correzione, come faresti in modo che un errore simile non si ripresenti?</li>
            <li>Come descriveresti a parole i passi della ricerca binaria?</li>
          </ol>
        </Panel>
      }
      front={
        <Panel title="Report del candidato">
          <p className="lp-big">72<span>/100</span></p>
          <ul className="lp-skills">
            {SKILLS.map((s) => (
              <li key={s.n}>
                <span>{s.n}</span>
                <span className="lp-bar"><i style={{ width: `${s.v}%` }} /></span>
                <span className="lp-row-v">{s.v}%</span>
              </li>
            ))}
          </ul>
          <p className="lp-mini-cap">Punteggi calcolati dal server</p>
        </Panel>
      }
    />
  );
}

const CMP = ["#8b8cf6", "#d4d4d8", "#5eb8c9"];
const CMP_DATA = [
  [0.8, 0.6, 0.72],
  [0.55, 0.75, 0.6],
  [0.68, 0.5, 0.82],
];

export function CompareMock() {
  const W = 300, H = 140, base = 120;
  return (
    <Stage
      label="Anteprima: confronto tra tre candidati per competenza"
      back={
        <Panel title="Metriche a confronto">
          <table className="lp-table">
            <tbody>
              {[["Tempo totale", "12:40", "15:05", "09:58"], ["Tentativi", "7", "9", "6"], ["Aiuti usati", "1", "0", "2"]].map((r) => (
                <tr key={r[0]}>
                  {r.map((c, i) => <td key={i} className={i === 0 ? "lp-td-h" : ""}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      }
      front={
        <Panel title="Confronto per competenza">
          <svg viewBox={`0 0 ${W} ${H}`} className="lp-svg">
            {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2={W} y1={base - i * 33} y2={base - i * 33} stroke="rgba(255,255,255,.07)" />)}
            {[0, 1, 2].map((g) =>
              CMP_DATA.map((d, k) => (
                <rect key={`${g}-${k}`} x={20 + g * 96 + k * 26} y={base - d[g] * 100} width="20" height={d[g] * 100} rx="3" fill={CMP[k]} />
              )),
            )}
          </svg>
          <ul className="lp-legend">
            {["A", "B", "C"].map((l, k) => (
              <li key={l}><span className="co-cmp-mark" style={{ background: CMP[k] }}>{l}</span>Candidato {l}</li>
            ))}
          </ul>
        </Panel>
      }
    />
  );
}
