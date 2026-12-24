// Impianto in tutta la stanza (docs/proposte/impianti.md): posto dei componenti su pareti e soffitto e percorso dei cavi tra un posto e l'altro.
import { Matrix4, Quaternion, Vector3, type Intersection, type Raycaster } from "three";
import type { NetworkData, NetworkLink, NetworkNode, NetworkPlace } from "../../../types/api";
import { wallCablePoints } from "./geometry";
import { terminalZ } from "./parts";
import { cableRoutes, FACE_Y } from "./route";
import { cableLift, controlPicker, deviceTargets, inRoom, PANEL_Z, PLATE_Z, type Route, type SceneTarget } from "./wall";

export interface RoomSize { width: number; depth: number; height: number }
/** Sistema di un piano su cui si lavora: x a destra, y in alto, z verso chi guarda. */
export interface Pose { position: Vector3; quaternion: Quaternion }
export interface BoardAt { position: [number, number, number]; rotationY?: number }
export interface RoomCable { index: number; material: string; size: number; corners: Vector3[] }
export interface RoomSpot { ref: string; node: NetworkNode; at: Vector3 }

const UP = new Vector3(0, 1, 0);
/** in ordine, girando verso destra: right = destra di chi guarda la parete da dentro */
const WALLS = ([["north", 1, 0], ["east", 0, 1], ["south", -1, 0], ["west", 0, -1]] as const)
  .map(([name, x, z]) => ({ name, right: new Vector3(x, 0, z), out: new Vector3(x, 0, z).cross(UP) }));

const half = (room: RoomSize, wall: number) => (wall % 2 ? room.width : room.depth) / 2;
const length = (room: RoomSize, wall: number) => (wall % 2 ? room.depth : room.width);
const wallFacing = (out: Vector3) => WALLS.reduce((best, w, i) => (w.out.dot(out) > WALLS[best].out.dot(out) ? i : best), 0);
/** punto della parete: u dal centro verso destra, y altezza, off distanza dal muro */
const onWall = (room: RoomSize, wall: number, u: number, y: number, off: number) =>
  WALLS[wall].right.clone().multiplyScalar(u).addScaledVector(WALLS[wall].out, off - half(room, wall)).setY(y);

export const toWorld = ({ position, quaternion }: Pose, p: Vector3): Vector3 => p.clone().applyQuaternion(quaternion).add(position);

const pose = (position: Vector3, right: Vector3, up: Vector3, out: Vector3): Pose =>
  ({ position, quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, out)) });

/** Un componente a soffitto ha l'alto verso la parete di montaggio: da lì e da sotto le scritte si leggono dritte. */
export function placePose({ surface, x, y }: NetworkPlace, room: RoomSize, board: BoardAt): Pose {
  const wall = WALLS.findIndex((w) => w.name === surface);
  if (wall >= 0) return pose(onWall(room, wall, x, y, 0), WALLS[wall].right, UP, WALLS[wall].out);
  const dx = board.position[0] - x, dz = board.position[2] - y, out = new Vector3(0, -1, 0);
  const up = Math.abs(dx) > Math.abs(dz) ? new Vector3(Math.sign(dx), 0, 0) : new Vector3(0, 0, Math.sign(dz) || 1);
  return pose(new Vector3(x, room.height, y), up.clone().cross(out), up, out);
}

const boardPose = ({ position, rotationY = 0 }: BoardAt): Pose => {
  const quaternion = new Quaternion().setFromAxisAngle(UP, rotationY);
  return { position: new Vector3(0, 0, PANEL_Z).applyQuaternion(quaternion).add(new Vector3(...position)), quaternion };
};

export const roomSpots = (data: NetworkData, room: RoomSize, board: BoardAt): RoomSpot[] => data.nodes.flatMap((node) => {
  if (!node.place) return [];
  const at = placePose(node.place, room, board);
  return node.terminals.map((t) => ({ ref: `${node.id}.${t.id}`, node, at: toWorld(at, new Vector3(t.x, t.y, terminalZ(node.type))) }));
});

/* ---------- percorso lungo le pareti ---------- */

const LANE = 0.035;
/** prima corsia, sotto il controsoffitto aperto dei cantieri. shortcut: dopo 8 cavi nello stesso tratto le corsie scendono davanti alla parete di montaggio, prevedere una seconda fila se un enigma ne ha di più */
const BAND = 0.3;
const mod = (v: number, n: number) => ((v % n) + n) % n;

interface Arc { start: number; length: number }

/** Tratto lungo le pareti, dalla parte più corta: dove inizia, quanto è lungo e gli angoli che incontra. */
function walk(room: RoomSize, from: { wall: number; u: number }, to: { wall: number; u: number }) {
  const starts = WALLS.map((_, i) => WALLS.slice(0, i).reduce((s, _w, k) => s + length(room, k), 0));
  const total = 2 * (room.width + room.depth);
  const [a, b] = [from, to].map(({ wall, u }) => starts[wall] + length(room, wall) / 2 + u);
  const right = mod(b - a, total), dir = right <= total / 2 ? 1 : -1, len = dir > 0 ? right : total - right;
  const corners = starts.map((s, wall) => ({ wall, at: mod(dir * (s - a), total) })).filter((c) => c.at > 0 && c.at < len).sort((p, q) => p.at - q.at);
  return { arc: { start: mod(dir > 0 ? a : b, total), length: len }, corners: corners.map((c) => c.wall), total };
}

const touches = (a: Arc, b: Arc, total: number) => mod(b.start - a.start, total) < a.length + LANE * 2 || mod(a.start - b.start, total) < b.length + LANE * 2;

/**
 * Cavi con almeno un capo nella stanza: dal morsetto in verticale fino alla fascia, lungo le pareti, poi giù o sul soffitto.
 * I tratti sulla parete di montaggio li disegna la parete: qui il cavo parte dal suo bordo in alto. Un cavo nuovo non sposta quelli già posati.
 */
export function roomCables(data: NetworkData, links: NetworkLink[], room: RoomSize, board: BoardAt): RoomCable[] {
  if (!links.length || !inRoom(data)) return [];
  const home = boardPose(board);
  const faces = [
    { pose: home, base: 0, ceiling: false, node: undefined, routes: cableRoutes(data, links) },
    ...data.nodes.flatMap((node) => (node.place
      ? [{ pose: placePose(node.place, room, board), base: FACE_Y, ceiling: node.place.surface === "ceiling", node, routes: cableRoutes(data, links, node) }] : [])),
  ];
  const lanes: Arc[][] = [], lift = cableLift(data.system);

  /** Tratto attorno a un capo: dal morsetto (o dal bordo della parete di montaggio) fino a sotto la fascia. */
  const end = (face: (typeof faces)[number], route: Route) => {
    const local = wallCablePoints(route, lift, [terminalZ(face.node?.type ?? "")]).map((p) => p.setY(p.y - face.base));
    const points = (face.node ? local : local.slice(-1)).map((p) => toWorld(face.pose, p));
    const last = points[points.length - 1], up = UP.clone().applyQuaternion(face.pose.quaternion), out = new Vector3(0, 0, 1).applyQuaternion(face.pose.quaternion);
    const wall = wallFacing(face.ceiling ? up.negate() : out), u = last.dot(WALLS[wall].right), off = PLATE_Z + lift + route.size / 2 + 0.034;
    // dal soffitto si scende dalla parete più vicina ai morsetti; dalla parete di montaggio il cavo torna contro il muro
    if (face.ceiling) points.push(onWall(room, wall, u, last.y, off));
    if (!face.node) points.push(last.clone().setY(last.y + 0.05), onWall(room, wall, u, last.y + 0.12, off));
    return { wall, u, off, points };
  };

  return links.flatMap((_link, index): RoomCable[] => {
    const parts = faces.flatMap((f) => f.routes.filter((r) => r.index === index).map((route) => ({ f, route })));
    const [first, second] = parts;
    if (!first || (!second && !first.f.node)) return [];
    const { material, size } = first.route;
    if (!second) { // tutti e due i capi sullo stesso componente
      const z = terminalZ(first.f.node!.type);
      return [{ index, material, size, corners: wallCablePoints(first.route, lift, [z, z]).map((p) => toWorld(first.f.pose, p.setY(p.y - first.f.base))) }];
    }
    const a = end(first.f, first.route), b = end(second.f, second.route), path = walk(room, a, b);
    let lane = lanes.findIndex((taken) => !taken.some((arc) => touches(arc, path.arc, path.total)));
    if (lane < 0) lane = lanes.push([]) - 1;
    lanes[lane].push(path.arc);
    const y = room.height - BAND - lane * LANE, flat = size / 2 + 0.003;
    const corner = (wall: number) => onWall(room, wall, flat - length(room, wall) / 2, y, flat);
    return [{ index, material, size, corners: [
      ...a.points, onWall(room, a.wall, a.u, y, a.off), onWall(room, a.wall, a.u, y, flat),
      ...path.corners.map(corner),
      onWall(room, b.wall, b.u, y, flat), onWall(room, b.wall, b.u, y, b.off), ...b.points.reverse(),
    ] }];
  });
}

/* ---------- mirino ---------- */

const seg = { ab: new Vector3(), ap: new Vector3(), ray: new Vector3(), best: new Vector3() };

/** Distanza di un punto da un cavo. */
function distance(p: Vector3, corners: Vector3[]): number {
  let best = Infinity;
  for (let i = 1; i < corners.length; i++) {
    const ab = seg.ab.subVectors(corners[i], corners[i - 1]), ap = seg.ap.subVectors(p, corners[i - 1]);
    best = Math.min(best, ap.addScaledVector(ab, -Math.max(0, Math.min(1, ap.dot(ab) / (ab.lengthSq() || 1)))).length());
  }
  return best;
}

/** quanto si può sbagliare la mira su un cavo */
const AIM = 0.035;

/** Componenti della stanza che si toccano fuori dai morsetti: bersaglio nel punto colpito. Un quadro montato qui ha la sua leva. */
export function devicePicker(puzzleId: string, data: NetworkData, room: RoomSize, board: BoardAt): (p: Vector3) => SceneTarget | null {
  const local = new Vector3();
  const devices = deviceTargets(puzzleId, data).flatMap(({ node, target }) => {
    if (!node.place) return [];
    const { position, quaternion } = placePose(node.place, room, board);
    const lever = controlPicker(puzzleId, { ...data, nodes: [{ ...node, x: 0, y: 0, place: undefined }] }, false);
    return [{ position, turn: quaternion.invert(), target, lever, w: node.w / 2 + 0.02, h: node.h / 2 + 0.02 }];
  });
  return (p) => {
    const hit = devices.find((d) => {
      local.subVectors(p, d.position).applyQuaternion(d.turn);
      return Math.abs(local.x) < d.w && Math.abs(local.y) < d.h && Math.abs(local.z) < 0.2;
    });
    return hit ? hit.lever(local.x, local.y) ?? hit.target : null; // local è rimasto quello del componente trovato
  };
}

/** Come targetPicker sulla parete, ma nello spazio: morsetto in pieno, poi cavo, poi morsetto vicino, poi l'apparato. */
export function roomPicker(puzzleId: string, spots: RoomSpot[], cables: RoomCable[], device: (p: Vector3) => SceneTarget | null = () => null): (p: Vector3) => SceneTarget | null {
  const terminals = spots.map((t) => ({ at: t.at, target: { puzzleId, terminal: t.ref } }));
  const wires = cables.map((c) => ({ ...c, target: { puzzleId, link: c.index } }));
  return (p) => {
    let near: SceneTarget | null = null, d = 0.085;
    for (const t of terminals) {
      const dt = p.distanceTo(t.at);
      if (dt < d) [near, d] = [t.target, dt];
    }
    if (near && d < 0.055) return near;
    let cable: SceneTarget | null = null, best = near ? 0.02 : AIM + 0.001;
    for (const w of wires) {
      const dw = Math.max(0, distance(p, w.corners) - w.size / 2);
      if (dw < best) [cable, best] = [w.target, dw];
    }
    return cable ?? near ?? device(p);
  };
}

/** Un filo è sottile e dietro non ha un pannello: il raggio lo prende anche se passa a 3 cm. */
export function cableRay(cables: RoomCable[]) {
  return function (this: Intersection["object"], raycaster: Raycaster, hits: Intersection[]) {
    let miss = AIM, distance = Infinity;
    for (const { corners, size } of cables) for (let i = 1; i < corners.length; i++) {
      const d = Math.max(0, Math.sqrt(raycaster.ray.distanceSqToSegment(corners[i - 1], corners[i], seg.ray)) - size / 2);
      const far = seg.ray.distanceTo(raycaster.ray.origin);
      if (d >= miss || far > raycaster.far) continue;
      [miss, distance] = [d, far];
      seg.best.copy(seg.ray);
    }
    if (distance < Infinity) hits.push({ distance, point: seg.best.clone(), object: this });
  };
}
