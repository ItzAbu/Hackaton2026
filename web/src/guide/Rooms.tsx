// Le stanze lette dal catalogo, disegnate con la linea del sito (docs/design.md): ogni tratto è lungo quanto i suoi minuti.
import type { CSSProperties } from "react";
import { useT } from "./i18n";

export interface CatalogRooms {
  role: string;
  rooms: { id: string; title: string; level: number; minutes: number; skills: string[] }[];
}

const isRoom = (r: CatalogRooms["rooms"][number] | null) =>
  typeof r?.id === "string" && typeof r.title === "string" && Number.isInteger(r.level) && Number.isFinite(r.minutes) && r.minutes > 0 && r.minutes < 1000 &&
  Array.isArray(r.skills) && r.skills.every((s) => typeof s === "string");

/** Risultato di list_rooms (docs/agentic-web.md); null se manca un dato: non si disegna nulla */
export function readRooms(text: string): CatalogRooms | null {
  try {
    const { role, rooms } = JSON.parse(text);
    return typeof role === "string" && Array.isArray(rooms) && rooms.length > 0 && rooms.every(isRoom) ? { role, rooms } : null;
  } catch {
    return null;
  }
}

export function RoomsLine({ role, rooms }: CatalogRooms) {
  const t = useT();
  return (
    <section className="gd-rooms">
      <h3>{t.rooms.title(t.rooms.role(role))}</h3>
      <p className="co-caption">{t.rooms.total(rooms.length, rooms.reduce((sum, r) => sum + r.minutes, 0))}</p>
      <ol className="gd-line" style={{ "--rows": rooms.map((r) => `${r.minutes}fr`).join(" ") } as CSSProperties}>
        {rooms.map((r) => (
          <li key={r.id}>
            <b>{t.rooms.name(r.title)}</b>
            <span>{t.rooms.facts(r.level, r.minutes)}</span>
            <span>{r.skills.map((s) => t.rooms.skill(s, role)).join(", ")}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
