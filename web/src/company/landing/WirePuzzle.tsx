// Enigma dimostrativo della home: quattro fili aggrovigliati, uno porta al faretto. Scritto per questa pagina:
// non viene da server/src/rooms, perciò la risposta può stare nel browser.
import { useState } from "react";
import type { HomeTexts } from "./texts";
import { LAMP, WIRES } from "./wires";

const W = 400, STEP = 74;
const x = (col: number) => W / 8 + (W / 4) * col;
const H = STEP * (WIRES[0].length - 1);

/** Curva da un livello al successivo, dal basso verso l'alto. */
const path = (cols: number[]) =>
  cols.slice(1).reduce((d, col, i) => {
    const y = H - STEP * i;
    return `${d}C${x(cols[i])} ${y - STEP * 0.6} ${x(col)} ${y - STEP * 0.4} ${x(col)} ${y - STEP}`;
  }, `M${x(cols[0])} ${H}`);

const NAMES = ["A", "B", "C", "D"];

export function WirePuzzle({ t, onSolved }: { t: HomeTexts["puzzle"]; onSolved: () => void }) {
  const [on, setOn] = useState<number | null>(null);
  const [errors, setErrors] = useState(0);
  const deviceOf = (wire: number) => WIRES[wire].at(-1)!;
  const solved = on !== null && deviceOf(on) === LAMP;

  function flip(i: number) {
    if (solved || i === on) return;
    setOn(i);
    if (deviceOf(i) === LAMP) onSolved();
    else setErrors(errors + 1);
  }

  return (
    <div className="lp-wires">
      <ol className="lp-devices">
        {t.devices.map((name, i) => (
          <li key={name} className={on !== null && deviceOf(on) === i ? "is-on" : undefined}><i aria-hidden="true" />{name}</li>
        ))}
      </ol>
      <svg viewBox={`0 0 ${W} ${H}`} fill="none" aria-hidden="true">
        {WIRES.map((cols, i) => (
          <g key={i} className={on === i ? "is-on" : undefined}><path d={path(cols)} /><path d={path(cols)} /></g>
        ))}
      </svg>
      {/* Lo stesso enigma a parole, per chi non vede il disegno */}
      <ul className="co-sr">
        {t.devices.map((name, i) => <li key={name}>{t.device(name, i + 1)}</li>)}
        {WIRES.map((cols, i) => <li key={i}>{t.wire(NAMES[i], cols.map((c) => c + 1))}</li>)}
      </ul>
      <div className="lp-switches" role="group" aria-label={t.switches}>
        {NAMES.map((name, i) => (
          <button key={name} type="button" aria-pressed={on === i} aria-disabled={solved || undefined} aria-label={t.switch(name)} onClick={() => flip(i)}>{name}</button>
        ))}
      </div>
      <p className="lp-wire-say" role="status">
        {on === null ? t.start : solved ? t.solved(errors) : t.wrong(t.devices[deviceOf(on)])}
      </p>
    </div>
  );
}
