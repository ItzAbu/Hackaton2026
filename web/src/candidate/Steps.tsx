import { MONO } from "./pixelStyle";
import { BrandLogo } from "../company/brand/Logo";

const STEPS = ["Informativa", "Istruzioni", "Prova", "Fine"];

/** Barra dei passi fissa in alto: logo che riporta al sito, poi 1 Informativa, 2 Istruzioni, 3 Prova, 4 Fine. current va da 1 a 4. */
export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav
      aria-label="Avanzamento"
      style={{
        position: "fixed", top: 0, left: 0, right: 0, height: 44, zIndex: 5, display: "flex", gap: 0,
        alignItems: "stretch", justifyContent: "center", fontFamily: MONO, fontSize: 13,
        background: "#2b2118", borderBottom: "3px solid #c98a2b", overflow: "hidden", paddingLeft: 76,
      }}
    >
      <a
        href="/"
        aria-label="Torna al sito SkillEscape"
        title="Torna al sito SkillEscape"
        // durante la prova il tempo continua a scorrere: si chiede conferma prima di uscire
        onClick={(e) => { if (current === 3 && !confirm("Vuoi uscire dalla prova? Il tempo continua a scorrere.")) e.preventDefault(); }}
        style={{ position: "absolute", left: 12, top: 0, bottom: 0, display: "flex", alignItems: "center" }}
      >
        <BrandLogo height={30} />
      </a>
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <span
            key={label}
            aria-current={active ? "step" : undefined}
            style={{
              display: "flex", alignItems: "center", gap: 6, padding: "0 14px", whiteSpace: "nowrap",
              borderRight: i < STEPS.length - 1 ? "2px solid #5b4a38" : "none",
              background: active ? "#c98a2b" : "transparent",
              color: active ? "#2b2118" : done ? "#f3e9cf" : "#cdbf9f",
              fontWeight: active ? 800 : 500,
            }}
          >
            <span
              aria-hidden
              style={{
                width: 20, height: 20, display: "inline-flex", alignItems: "center", justifyContent: "center",
                border: `2px solid ${active ? "#2b2118" : done ? "#f3e9cf" : "#8c7a5e"}`, fontSize: 12,
              }}
            >
              {done ? "\u2713" : n}
            </span>
            {label}
          </span>
        );
      })}
    </nav>
  );
}
