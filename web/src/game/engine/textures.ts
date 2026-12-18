import { useEffect, useMemo, useState } from "react";
import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from "three";

/** Look pixel: niente smussatura né mipmap. */
export function pixelate<T extends Texture>(t: T): T {
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

let maxAniso = 1;
/** Anisotropia massima della GPU (la imposta chi ha il renderer). */
export function setMaxAnisotropy(n: number) {
  maxAniso = Math.min(4, Math.max(1, n));
}

/** Per le texture con testo o righe sottili: filtro lineare con mipmap e anisotropia, niente scintillio. Va chiamata una volta, alla creazione. */
export function crisp<T extends Texture>(t: T): T {
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = maxAniso;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Carica una texture opzionale: se il file manca resta null (colore pieno), senza errori né Suspense. */
export function useOptionalTexture(name: string, repeatX: number, repeatY: number): Texture | null {
  const [tex, setTex] = useState<Texture | null>(null);
  useEffect(() => {
    let alive = true;
    let loaded: Texture | null = null;
    new TextureLoader().load(
      `${import.meta.env.BASE_URL}textures/${name}`,
      (t) => {
        if (!alive) return t.dispose();
        t.wrapS = t.wrapT = RepeatWrapping;
        t.repeat.set(repeatX, repeatY);
        pixelate(t);
        loaded = t;
        setTex(t);
      },
      undefined,
      () => {},
    );
    return () => {
      alive = false;
      loaded?.dispose();
    };
  }, [name, repeatX, repeatY]);
  return tex;
}


export const SZ = 32;

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rumore leggero pixel per pixel: punti un po' più scuri e un po' più chiari. */
export function speckle(g: CanvasRenderingContext2D, rnd: () => number, amount: number) {
  for (let y = 0; y < SZ; y++) {
    for (let x = 0; x < SZ; x++) {
      const v = rnd();
      if (v < 0.22) {
        g.fillStyle = `rgba(0,0,0,${(amount * (0.4 + rnd())).toFixed(3)})`;
        g.fillRect(x, y, 1, 1);
      } else if (v > 0.8) {
        g.fillStyle = `rgba(255,255,255,${(amount * 0.8 * (0.4 + rnd())).toFixed(3)})`;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
}

export function build(key: string, repeatX: number, repeatY: number, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = SZ;
  const g = c.getContext("2d");
  if (g) draw(g, rng(hashSeed(key)));
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return pixelate(t);
}

export type PatternKind = "checker" | "tiles" | "stripes" | "noise";

/** Texture 32x32 generata via codice (filtro Nearest): moquette, piastrelle, parquet. */
export function usePatternTexture(kind: PatternKind, c1: string, c2: string, repeatX: number, repeatY: number): Texture {
  const tex = useMemo(
    () =>
      build(`${kind}${c1}${c2}`, repeatX, repeatY, (g, rnd) => {
        g.fillStyle = c1;
        g.fillRect(0, 0, SZ, SZ);
        if (kind === "checker") {
          // trama della moquette a quadrotti
          g.fillStyle = c2;
          for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) if ((bx + by) % 2 === 0) g.fillRect(bx * 4, by * 4, 4, 4);
          speckle(g, rnd, 0.1);
        } else if (kind === "tiles") {
          // piastrella con fuga e bordo di luce
          g.fillStyle = "rgba(255,255,255,0.1)";
          g.fillRect(2, 2, SZ - 2, 1);
          g.fillRect(2, 2, 1, SZ - 2);
          g.fillStyle = c2;
          g.fillRect(0, 0, SZ, 1);
          g.fillRect(0, 0, 1, SZ);
          speckle(g, rnd, 0.05);
        } else if (kind === "stripes") {
          // assi di legno con venature
          for (let p = 0; p < 4; p++) {
            g.fillStyle = p % 2 ? c2 : c1;
            g.fillRect(p * 8, 0, 8, SZ);
            g.fillStyle = `rgba(0,0,0,${(0.04 + rnd() * 0.08).toFixed(3)})`;
            g.fillRect(p * 8, 0, 8, SZ);
            for (let k = 0; k < 7; k++) {
              g.fillStyle = `rgba(0,0,0,${(0.08 + rnd() * 0.1).toFixed(3)})`;
              g.fillRect(p * 8 + 1 + Math.floor(rnd() * 6), Math.floor(rnd() * SZ), 1, 3 + Math.floor(rnd() * 6));
            }
            g.fillStyle = "rgba(0,0,0,0.35)";
            g.fillRect(p * 8, 0, 1, SZ);
          }
          speckle(g, rnd, 0.04);
        } else {
          // moquette: fibre irregolari
          g.fillStyle = c2;
          for (let k = 0; k < 160; k++) g.fillRect(Math.floor(rnd() * SZ), Math.floor(rnd() * SZ), 1, 1 + (rnd() < 0.3 ? 1 : 0));
          speckle(g, rnd, 0.1);
        }
      }),
    [kind, c1, c2, repeatX, repeatY],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Intonaco della parete: macchioline appena visibili. */
export function usePlasterTexture(color: string, repeatX: number, repeatY: number): Texture {
  const tex = useMemo(
    () =>
      build(`plaster${color}`, repeatX, repeatY, (g, rnd) => {
        g.fillStyle = color;
        g.fillRect(0, 0, SZ, SZ);
        speckle(g, rnd, 0.05);
        for (let k = 0; k < 6; k++) {
          g.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,0.025)" : "rgba(255,255,255,0.03)";
          g.fillRect(Math.floor(rnd() * 28), Math.floor(rnd() * 28), 3 + Math.floor(rnd() * 4), 3 + Math.floor(rnd() * 4));
        }
      }),
    [color, repeatX, repeatY],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Controsoffitto a pannelli: griglia scura con spigolo chiaro, pannello forato. */
export function useCeilingTexture(c1: string, c2: string, repeatX: number, repeatY: number): Texture {
  const tex = useMemo(
    () =>
      build(`ceil${c1}${c2}`, repeatX, repeatY, (g, rnd) => {
        g.fillStyle = c1;
        g.fillRect(0, 0, SZ, SZ);
        for (let y = 4; y < SZ - 1; y += 3) {
          for (let x = 4 + ((y / 3) % 2); x < SZ - 1; x += 3) {
            if (rnd() < 0.7) {
              g.fillStyle = "rgba(0,0,0,0.09)";
              g.fillRect(x, y, 1, 1);
            }
          }
        }
        speckle(g, rnd, 0.03);
        g.fillStyle = c2;
        g.fillRect(0, 0, SZ, 2);
        g.fillRect(0, 0, 2, SZ);
        g.fillStyle = "rgba(255,255,255,0.35)";
        g.fillRect(2, 2, SZ - 2, 1);
        g.fillRect(2, 2, 1, SZ - 2);
      }),
    [c1, c2, repeatX, repeatY],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}
