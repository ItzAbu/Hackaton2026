import { BrandLogo } from "../company/brand/Logo";
import { tr, trKey } from "../game/text";

const STEPS = [trKey("Informativa"), trKey("Istruzioni"), trKey("Prova"), trKey("Fine")];

/** Barra fissa in alto: logo che riporta al sito e la linea dei quattro passi. current va da 1 a 4. */
export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav className="gm-steps" aria-label={tr("Avanzamento")}>
      <a
        href="/"
        aria-label={tr("Torna al sito SkillEscape")}
        title={tr("Torna al sito SkillEscape")}
        // durante la prova il tempo continua a scorrere: si chiede conferma prima di uscire
        onClick={(e) => { if (current === 3 && !confirm(tr("Vuoi uscire dalla prova? Il tempo continua a scorrere."))) e.preventDefault(); }}
      >
        <BrandLogo height={36} />
      </a>
      <ol>
        {STEPS.map((label, i) => {
          const done = i + 1 < current;
          const active = i + 1 === current;
          return (
            <li key={label} className={done ? "is-done" : undefined} aria-current={active ? "step" : undefined}>
              <span className={`gm-node${done ? " is-done" : active ? " is-now" : ""}`} aria-hidden />
              <span>{tr(label)}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
