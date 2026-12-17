import { useMemo } from "react";

// Mano pixel-art con l'indice puntato verso l'alto. o=contorno s=pelle d=ombra c=polsino
const MAP = [
  "......oo........",
  ".....osso.......",
  ".....osdo.......",
  ".....osdo.......",
  ".....osdo.......",
  ".....osdo.oo....",
  ".....osdooso.oo.",
  ".....ossssdosso.",
  "...oossssssssdo.",
  "..ossssssssssdo.",
  "..osssssssssssdo",
  "..ossssssssssdo.",
  "..ossssssssssdo.",
  "...ossssssssdo..",
  "....oddddddddo..",
  "....occccccccco.",
  "....occccccccco.",
  "....occccccccco.",
  "....occccccccco.",
  "....oooooooooo..",
];

const CSS = `
@keyframes hand-walk { 0%,100% { transform: translate(0,0) } 25% { transform: translate(-3px,5px) } 50% { transform: translate(0,0) } 75% { transform: translate(3px,5px) } }
.hand-walk { animation: hand-walk 0.6s steps(4) infinite; }
@media (prefers-reduced-motion: reduce) { .hand-walk { animation: none; } }
`;

const W = MAP[0].length;
const H = MAP.length;

/** Mirino: puntino al centro, mano col dito puntato in basso a destra e etichetta dell'oggetto puntato. */
export function HandOverlay({ label, moving }: { label: string | null; moving: boolean }) {
  const active = label !== null;
  const colors = useMemo(
    () => ({
      o: "#1b1b1b",
      s: active ? "#ffe27a" : "#f4efe2",
      d: active ? "#d8b44a" : "#c9bfa6",
      c: "#7fb2e0",
    }),
    [active],
  );
  const rects = useMemo(() => {
    const out: { x: number; y: number; w: number; ch: string }[] = [];
    MAP.forEach((row, y) => {
      let x = 0;
      while (x < W) {
        const ch = row[x];
        if (ch === ".") { x++; continue; }
        let e = x;
        while (e < W && row[e] === ch) e++;
        out.push({ x, y, w: e - x, ch });
        x = e;
      }
    });
    return out;
  }, []);

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden>
      <style>{CSS}</style>
      <div style={{ position: "absolute", left: "50%", top: "50%", width: 6, height: 6, marginLeft: -3, marginTop: -3, background: "#fff6d8", boxShadow: "0 0 0 2px #1b1b1b, 0 0 0 3px rgba(255,255,255,0.35)" }} />
      {label && (
        <div
          style={{
            position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -150%)",
            background: "#1a1410", color: "#fff6d8", padding: "2px 8px", border: "2px solid #ffe27a",
            fontFamily: "ui-monospace, Consolas, 'Courier New', monospace", fontSize: 14, whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      )}
      <div style={{ position: "absolute", left: "56%", bottom: "-3%", height: "18%", aspectRatio: `${W} / ${H}` }}>
        <div style={{ width: "100%", height: "100%", transform: "rotate(-12deg)", transformOrigin: "50% 100%" }}>
          <div className={moving ? "hand-walk" : undefined} style={{ width: "100%", height: "100%" }}>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" shapeRendering="crispEdges">
              {rects.map((r) => (
                <rect key={`${r.x},${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={colors[r.ch as keyof typeof colors]} />
              ))}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
