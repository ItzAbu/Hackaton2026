// Controlla che le prop del catalogo stiano bene nei layout del motore (web/src/game/engine/layouts.ts):
// dentro la stanza, non dentro i mobili, e raggiungibili a piedi dal punto di partenza.
// Il file del frontend è solo letto (import dinamico): se manca, i test si saltano.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROLES, getRoom, roleRoomIds } from "./catalog.js";
import { decorBoxes, placementProblems, unreachable, type Box } from "./custom/layout-rules.js";

const url = new URL("../../../web/src/game/engine/layouts.ts", import.meta.url);
const L_ENGINE: any = existsSync(url) ? await import(/* @vite-ignore */ url.href) : null;

// Misure di docs/room-schema.md e docs/proposte/impianti.md per ciò che il motore non ha ancora: appena arriva nel web vale il motore.
const PLANNED_LAYOUTS = Object.fromEntries(
  Object.entries({
    "contabile-ingresso": [10, 8], "contabile-archivio": [12, 10], "contabile-ufficio": [12, 10], "contabile-riunioni": [10, 8], "contabile-direzione": [12, 10],
    "assistenza-accoglienza": [10, 8], "assistenza-resi": [12, 10], "assistenza-centralino": [12, 10], "assistenza-turni": [10, 8], "assistenza-direzione": [12, 10],
    "idraulica-bagno": [10, 8], "idraulica-cucina": [12, 10], "idraulica-lavanderia": [10, 8], "idraulica-centrale": [12, 10], "idraulica-direzione": [12, 10],
  }).map(([k, [width, depth]]) => [k, { width, depth, items: [] }]),
);
const PLANNED_PROPS = { "filing-cabinet": [1.0, 0.6], "ledger-shelf": [1.6, 0.4], "calculator-desk": [1.8, 0.8], safe: [0.8, 0.7], boiler: [0.8, 0.5], sink: [0.9, 0.6], manifold: [0.9, 0.3], "pipe-rack": [1.6, 0.6] };

describe.skipIf(!L_ENGINE)("prop nei layout", () => {
  for (const roomId of Object.keys(ROLES).flatMap(roleRoomIds)) {
    const room = getRoom(roomId)!;
    describe(`${room.id} (${room.scene.layout})`, () => {
      const { footprint } = L_ENGINE;
      const PROP_SIZE = { ...PLANNED_PROPS, ...L_ENGINE.PROP_SIZE };
      const L = { ...PLANNED_LAYOUTS, ...L_ENGINE.LAYOUT_DEFS }[room.scene.layout];
      const decor = decorBoxes(L_ENGINE, L);
      const props = room.scene.props.filter((p) => p.type !== "door").map((p) => {
        const [w, d] = PROP_SIZE[p.type] ?? [1, 1];
        return { id: p.id, box: footprint(p.position[0], p.position[2], w, d, p.rotationY ?? 0) as Box };
      });

      it("il layout esiste", () => expect(L).toBeTruthy());

      it("prop dentro la stanza e fuori dai mobili", () => {
        expect(placementProblems(L, decor, props)).toEqual([]);
      });

      it("tutte le prop e la porta raggiungibili dalla partenza", () => {
        const boxes = [...decor, ...props].map((p) => p.box);
        const targets = room.scene.props.map((p) => ({ id: p.id, x: p.position[0], z: p.position[2] }));
        expect(unreachable(L, boxes, targets)).toEqual([]);
      });
    });
  }
});
