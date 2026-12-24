// Impianti accesi: le stesse prove di stanze, demo, ambienti e modelli, con NETWORK_ENABLED a true. In fondo, lo stato spento.
import { expect, it, vi } from "vitest";
import { evaluatePuzzle } from "../answer.js";
import { compileRoom } from "../custom/compile.js";
import { checkDraft, roomDraftSchema, type Activity, type RoomDraft } from "../custom/draft.js";
import { ENVIRONMENTS } from "../custom/environments.js";
import { ROOM_TEMPLATES } from "../custom/templates.js";
import { ALL_ROOMS } from "../registry.js";
import { toPublicRoom } from "../catalog.js";
import "../catalog.test.js";
import "../custom/custom.test.js";
import "../custom/environments.test.js";
import "../custom/templates.test.js";
import "../demo/demo.test.js";
import "../layout.test.js";
import "../role-idraulico/idraulico.test.js";
import "../role-sistemista/sistemista.test.js";
import "./network.test.js";

vi.mock("./enabled.js", () => ({ NETWORK_ENABLED: true }));

const walls = (rooms: typeof ALL_ROOMS) => rooms.filter((r) => r.scene.props.some((p) => p.type === "install-wall")).map((r) => r.id);
const template = (id: string) => ROOM_TEMPLATES.find((t) => t.id === id)!.draft;
type Network = Extract<Activity, { kind: "network" }>;
const plan = template("impianto-elettrico").items[0].activity as Network;
const withNetwork = (change: Partial<Network>): RoomDraft => {
  const { items, ...draft } = template("impianto-elettrico");
  return { ...draft, items: [{ ...items[0], activity: { ...plan, ...change } }, ...items.slice(1)] };
};

it("accesi: parete nelle cinque stanze di elettricista, idraulico e sistemista e nella prima delle demo", () => {
  expect(walls(ALL_ROOMS)).toEqual(["el-apprendista", "el-aiuto", "el-qualificato", "el-specializzato", "el-responsabile",
    "id-apprendista", "id-aiuto", "id-qualificato", "id-specializzato", "id-responsabile",
    "si-apprendista", "si-tecnico", "si-sistemista", "si-specializzato", "si-responsabile", "demo-el-apprendista", "demo-id-apprendista", "demo-si-apprendista"]);
  expect(ALL_ROOMS.filter((r) => r.role === "elettricista" && !r.game).map((r) => r.puzzles.filter((p) => p.type === "network").length)).toEqual([2, 2, 2, 2, 2]);
  expect(ENVIRONMENTS.filter((e) => e.points.some((p) => p.props.some((x) => x.type === "install-wall"))).map((e) => e.id)).toEqual(["cantiere", "ufficio", "magazzino"]);
});

it.each(["impianto-elettrico", "impianto-idraulico"])("%s: la rete dell'azienda è la soluzione e non arriva al candidato", (id) => {
  const room = compileRoom(template(id), "az-prova");
  const { links } = template(id).items[0].activity as Network;
  expect(evaluatePuzzle(room.puzzles[0], { links })).toEqual({ valid: true, correct: true });
  expect(evaluatePuzzle(room.puzzles[0], { links: links.slice(1) })).toEqual({ valid: true, correct: false });
  const pub = JSON.stringify(toPublicRoom(room, { puzzleIds: room.puzzles.map((p) => p.id), states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 }));
  for (const key of ["solution", "nets", "groups", "links", "hints", "cell"]) expect(pub).not.toContain(`"${key}"`);
});

it.each<[string, Partial<Network>, string[]]>([
  ["appena creato", { nodes: [], links: [], materials: [] }, ["nodes", "materials", "links"]],
  ["posto occupato", { nodes: plan.nodes.map((n) => ({ ...n, cell: 0 })) }, ["nodes"]],
  ["id ripetuto", { nodes: [...plan.nodes, { ...plan.nodes[0], cell: 7 }] }, ["nodes"]],
  ["componente dell'altro impianto", { nodes: [...plan.nodes, { id: "w", type: "lavabo", cell: 7 }] }, ["nodes"]],
  ["nome di una proprietà interna", { nodes: [...plan.nodes, { id: "w", type: "constructor", cell: 7 }] }, ["nodes"]],
  ["etichetta lunga", { nodes: plan.nodes.map((n, i) => (i ? n : { ...n, label: "a".repeat(25) })) }, ["nodes.0.label"]],
  ["materiale usato ma non offerto", { materials: ["marrone", "blu"] }, ["materials"]],
  ["materiale dell'altro impianto", { materials: [...plan.materials, "calda"] }, ["materials"]],
  ["morsetto inesistente", { links: [...plan.links, { from: "q.L", to: "l.X", material: "marrone" }] }, ["links"]],
  ["morsetto con sé stesso", { links: [...plan.links, { from: "q.L", to: "q.L", material: "marrone" }] }, ["links"]],
  ["cavo che finisce in una scatola", { nodes: [...plan.nodes, { id: "s", type: "scatola", cell: 7 }], links: [...plan.links, { from: "q.L", to: "s.L", material: "marrone" }] }, ["links"]],
  ["troppi scambi", {
    system: "water", materials: ["fredda"], nodes: [0, 1, 2, 3, 4].map((cell) => ({ id: `c${cell}`, type: "collettore", cell })),
    links: [0, 1, 2, 3].map((n) => ({ from: `c${n}.1`, to: `c${n + 1}.in`, material: "fredda" })).concat({ from: "c4.1", to: "c0.in", material: "fredda" }),
  }, ["nodes"]],
])("impianto dell'azienda, errore: %s", (_name, change, fields) => {
  const draft = withNetwork(change);
  expect(roomDraftSchema.parse(draft)).toEqual(draft); // si salva comunque
  expect(checkDraft(draft).map((p) => p.path)).toEqual(fields.map((f) => `items.0.activity.${f}`));
  expect(() => compileRoom(draft, "az-prova")).toThrow();
});

it("spenti: nessun impianto in partite, demo, ambienti e modelli, e quelli delle bozze non si pubblicano", async () => {
  const draft = withNetwork({});
  vi.resetModules();
  vi.doMock("./enabled.js", () => ({ NETWORK_ENABLED: false }));
  const off = {
    ...(await import("../registry.js")), ...(await import("../custom/environments.js")),
    ...(await import("../custom/templates.js")), ...(await import("../custom/draft.js")),
  };
  expect(walls(off.ALL_ROOMS)).toEqual([]);
  expect(off.ALL_ROOMS.flatMap((r) => r.puzzles).filter((p) => p.type === "network")).toEqual([]);
  expect(JSON.stringify([off.ENVIRONMENTS, off.ROOM_TEMPLATES])).not.toMatch(/"network"|install-wall/);
  expect(off.checkDraft(draft).filter((p) => p.level === "error").map((p) => p.path)).toEqual(["items.0.prop"]);
});
