// Pezzi semplici con cui si disegnano parete e componenti: geometry.ts li fonde in una mesh sola.
export type V3 = [number, number, number];
/** box, cilindro lungo x, y o z, sfera, anello sottile attorno a z; s = ingombro */
export interface Shape { k: "box" | "x" | "y" | "z" | "ball" | "ring"; p: V3; s: V3; c: string }

/** base = piano da cui sporge il pezzo */
export const box = (x: number, y: number, base: number, w: number, h: number, d: number, c: string): Shape => ({ k: "box", p: [x, y, base + d / 2], s: [w, h, d], c });
export const disc = (x: number, y: number, base: number, r: number, d: number, c: string): Shape => ({ k: "z", p: [x, y, base + d / 2], s: [r * 2, r * 2, d], c });
export const ring = (x: number, y: number, z: number, r: number, d: number, c: string): Shape => ({ k: "ring", p: [x, y, z], s: [r * 2, r * 2, d], c });
/** tubi: z è l'asse */
export const rodX = (x: number, y: number, z: number, len: number, d: number, c: string): Shape => ({ k: "x", p: [x, y, z], s: [len, d, d], c });
export const rodY = (x: number, y: number, z: number, len: number, d: number, c: string): Shape => ({ k: "y", p: [x, y, z], s: [d, len, d], c });

export const at = (x: number, y: number, shapes: Shape[]): Shape[] => shapes.map((s) => ({ ...s, p: [s.p[0] + x, s.p[1] + y, s.p[2]] }));
