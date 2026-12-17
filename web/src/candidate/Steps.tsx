import { MONO } from "./pixelStyle";

const STEPS = ["Informativa", "Istruzioni", "Prova", "Fine"];

/** Barra dei passi fissa in alto: 1 Informativa, 2 Istruzioni, 3 Prova, 4 Fine. current va da 1 a 4. */
export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav
      aria-label="Avanzamento"
      style={{
        position: "fixed", top: 0, left: 0, right: 0, height: 44, zIndex: 5, display: "flex", gap: 6,
        alignItems: "center", justifyContent: "center", padding: "0 8px", fontFamily: MONO, fontSize: 13,
        background: "#0b1220", borderBottom: "3px solid #e8eef8", overflow: "hidden",
      }}
    >
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <span
            key={label}
            aria-current={active ? "step" : undefined}
            style={{
              padding: "3px 8px",
              border: `2px solid ${active ? "#f29a4a" : done ? "#4cc38a" : "#4a5876"}`,
              color: active ? "#f29a4a" : done ? "#4cc38a" : "#9aa8c0",
              background: active ? "#1b1208" : "transparent",
              whiteSpace: "nowrap",
            }}
          >
            {done ? "\u2713" : n} {label}
          </span>
        );
      })}
    </nav>
  );
}
