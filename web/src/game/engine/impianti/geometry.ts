// Dai dati della parete alle geometrie: pezzi fusi in una mesh sola, cavi da un elenco di punti 3D, targhette con una texture sola.
import { BoxGeometry, BufferAttribute, type BufferGeometry, CanvasTexture, Color, Curve, CylinderGeometry, Matrix4, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { crisp } from "../textures";
import type { Shape } from "./shapes";
import { PLATE_Z, type Plate, type Route } from "./wall";

/** Fonde i pezzi: una mesh sola con i colori nei vertici. */
export function mergeShapes(shapes: Shape[]): BufferGeometry {
  const H = Math.PI / 2;
  const unit: Record<Shape["k"], BufferGeometry> = {
    box: new BoxGeometry(), ball: new SphereGeometry(0.5, 10, 8),
    x: new CylinderGeometry(0.5, 0.5, 1, 14).rotateZ(H), y: new CylinderGeometry(0.5, 0.5, 1, 14), z: new CylinderGeometry(0.5, 0.5, 1, 18).rotateX(H),
    ring: new TorusGeometry(0.465, 0.035, 6, 24).scale(1, 1, 1 / 0.07),
  };
  const color = new Color(), m = new Matrix4();
  const parts = shapes.map(({ k, p, s, c }) => {
    const g = unit[k].clone().applyMatrix4(m.makeScale(...s).setPosition(...p));
    const n = g.getAttribute("position").count, colors = new Float32Array(n * 3);
    color.set(c);
    for (let i = 0; i < n; i++) color.toArray(colors, i * 3);
    return g.setAttribute("color", new BufferAttribute(colors, 3));
  });
  const merged = mergeGeometries(parts);
  [...parts, ...Object.values(unit)].forEach((g) => g.dispose());
  return merged;
}

class Polyline extends Curve<Vector3> {
  constructor(private readonly points: Vector3[]) { super(); }
  private at(u: number, step: number) {
    const last = this.points.length - 1;
    return this.points[Math.max(0, Math.min(last, Math.round(u * last) + step))];
  }
  override getPointAt(u: number, out = new Vector3()) { return out.copy(this.at(u, 0)); }
  override getTangentAt(u: number, out = new Vector3()) { return out.subVectors(this.at(u, 1), this.at(u, -1)).normalize(); }
}

/** Cavo o tubo lungo un elenco di punti 3D qualsiasi: su una parete, tra due pareti o sul soffitto. */
export const cableGeometry = (points: Vector3[], radius: number): BufferGeometry => new TubeGeometry(new Polyline(points), points.length - 1, radius, 8);

/** Arrotonda gli spigoli: ogni punto intermedio diventa una piccola curva. */
export function rounded(points: Vector3[], radius: number): Vector3[] {
  return points.flatMap((p, i) => {
    if (i === 0 || i === points.length - 1) return [p];
    const toward = (q: Vector3) => p.clone().lerp(q, Math.min(0.45, radius / (p.distanceTo(q) || 1)));
    const a = toward(points[i - 1]), b = toward(points[i + 1]);
    const bend = (t: number) => a.clone().lerp(p, t).lerp(p.clone().lerp(b, t), t);
    return [a, bend(0.33), bend(0.67), b];
  });
}

/**
 * Punti 3D di un cavo della parete: i tratti verticali passano davanti a quelli orizzontali, gli scarichi grossi restano dietro a tutto.
 * thick = diametro dello scarico più grosso già posato. ends = altezza dei due morsetti dal pannello; un cavo che esce dalla parete ne ha uno solo.
 */
export function wallCablePoints({ points, size }: Route, thick: number, ends: number[]): Vector3[] {
  const r = size / 2, drain = size > 0.04;
  const z = (i: number) => PLATE_Z + r + (drain ? 0 : thick + (points[i][0] === points[i - 1][0] ? 0.034 : 0.003));
  const out = [new Vector3(...points[0], ends[0])];
  for (let i = 1; i < points.length; i++) {
    const a = new Vector3(...points[i - 1], z(i)), b = new Vector3(...points[i], z(i));
    // dal morsetto il cavo scende subito sulla sua corsia; a ogni spigolo passa da un piano all'altro
    const short = Math.min(0.03, a.distanceTo(b) * 0.3);
    out.push(i === 1 ? a.clone().lerp(b, short / a.distanceTo(b)) : a, i === points.length - 1 ? b.clone().lerp(a, short / a.distanceTo(b)) : b);
  }
  return [...out, new Vector3(...points[points.length - 1], ends[1] ?? z(points.length - 1))];
}

/* ---------- targhette ---------- */

const FONT = "px Barlow, 'Segoe UI', Arial, sans-serif";
interface Fit { size: number; lines: string[] }

/** Il testo più grande possibile, su una riga o due. */
function fit(g: CanvasRenderingContext2D, text: string, w: number, h: number): Fit {
  g.font = `600 100${FONT}`;
  const words = text.split(" ");
  const options = [[text], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")])];
  return options
    .map((lines): Fit => ({ lines, size: Math.min((h * 0.86) / lines.length, (w * 100) / Math.max(...lines.map((l) => g.measureText(l).width))) }))
    .reduce((best, o) => (o.size > best.size ? o : best));
}

const PX = 900; // pixel per metro
const SHEET = 1024;

/** Tutte le targhette in una mesh e una texture sole. */
export function plateSheet(plates: Plate[]): { geometry: BufferGeometry; texture: CanvasTexture; dispose: () => void } | null {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d");
  if (!g || !plates.length) return null;
  let x = 0, y = 0, row = 0;
  const spots = plates.map((p) => {
    const w = Math.round(p.w * PX), h = Math.round(p.h * PX);
    if (x + w > SHEET) [x, y, row] = [0, y + row + 4, 0];
    const spot = { x, y, w, h };
    x += w + 4;
    row = Math.max(row, h);
    return spot;
  });
  canvas.width = SHEET;
  canvas.height = y + row;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const parts = plates.map((p, i) => {
    const s = spots[i];
    g.fillStyle = p.dark ? "#0b1f4d" : "#ffffff";
    g.fillRect(s.x, s.y, s.w, s.h);
    const { size, lines } = fit(g, p.text, s.w - 12, s.h);
    g.font = `600 ${size}${FONT}`;
    g.fillStyle = p.dark ? "#ffffff" : "#0b1f4d";
    lines.forEach((l, k) => g.fillText(l, s.x + s.w / 2, s.y + s.h / 2 + (k - (lines.length - 1) / 2) * size + size * 0.05));
    const plane = new PlaneGeometry(p.w, p.h).rotateX(p.tilt ?? 0).translate(p.x, p.y, p.z), uv = plane.getAttribute("uv");
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (s.x + uv.getX(v) * s.w) / SHEET, 1 - (s.y + (1 - uv.getY(v)) * s.h) / canvas.height);
    return plane;
  });
  const geometry = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  const texture = crisp(new CanvasTexture(canvas));
  return { geometry, texture, dispose: () => { geometry.dispose(); texture.dispose(); } };
}
