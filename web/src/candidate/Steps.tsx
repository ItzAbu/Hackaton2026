import { BrandLogo } from "../company/brand/Logo";

const STEPS = ["Informativa", "Istruzioni", "Prova", "Fine"];

/** Barra fissa in alto: logo che riporta al sito e la linea dei quattro passi. current va da 1 a 4. */
export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav className="gm-steps" aria-label="Avanzamento">
      <a
        href="/"
        aria-label="Torna al sito SkillEscape"
        title="Torna al sito SkillEscape"
        // durante la prova il tempo continua a scorrere: si chiede conferma prima di uscire
        onClick={(e) => { if (current === 3 && !confirm("Vuoi uscire dalla prova? Il tempo continua a scorrere.")) e.preventDefault(); }}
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
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
