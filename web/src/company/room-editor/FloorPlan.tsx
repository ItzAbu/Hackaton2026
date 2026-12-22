import type { CSSProperties } from "react";
import type { RoomDraft, RoomEnvironment } from "./types";
import { propName } from "./draft";

/** Pianta dall'alto disegnata dai dati dell'ambiente. Senza onSelect è solo un disegno. */
export function FloorPlan({ env, items = [], selected, onSelect }: {
  env: RoomEnvironment; items?: RoomDraft["items"]; selected?: string; onSelect?: (point: string) => void;
}) {
  const at = (x: number, z: number, rotationY = 0) =>
    ({ "--x": `${(x / env.width + 0.5) * 100}%`, "--y": `${(z / env.depth + 0.5) * 100}%`, "--turn": `${-rotationY}rad` }) as CSSProperties;
  const points = env.points.map((p, i) => {
    const item = items.find((x) => x.point === p.id);
    const cls = `re-point${item ? " re-full" : ""}`;
    if (!onSelect) return <i key={p.id} className={cls} style={at(p.x, p.z, p.rotationY)} />;
    return (
      <button key={p.id} type="button" className={cls} style={at(p.x, p.z, p.rotationY)} aria-pressed={selected === p.id}
        aria-label={`Punto ${i + 1}, ${p.label}: ${item ? propName(env, item) : "vuoto"}${item?.activity ? ", con attività" : ""}`}
        onClick={() => onSelect(p.id)}>
        <b>{i + 1}</b>
      </button>
    );
  });
  const style = { aspectRatio: `${env.width} / ${env.depth}` };
  if (!onSelect) return <span className="re-plan re-plan-mini" style={style} aria-hidden="true"><i className="re-door" />{points}</span>;
  return (
    <div className="re-plan" style={style} role="group" aria-label={`Pianta della stanza, ${env.points.length} punti`}>
      <span className="re-door" aria-hidden="true"><small>Porta</small></span>
      <span className="re-start" aria-hidden="true">Partenza</span>
      {points}
    </div>
  );
}
