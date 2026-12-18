import { useEffect, useMemo } from "react";
import { CanvasTexture, LinearFilter, type Texture } from "three";
import { build, speckle, SZ } from "../textures";

/** Cartongesso grezzo: un foglio (1.2 x 2.4 m) per tessera; fuga stuccata a sinistra e in basso, viti a vista. */
export function useDrywallTexture(face: string, joint: string, repeatX: number, repeatY: number): Texture {
  const tex = useMemo(
    () =>
      build(`drywall${face}${joint}`, repeatX, repeatY, (g, rnd) => {
        g.fillStyle = face;
        g.fillRect(0, 0, SZ, SZ);
        speckle(g, rnd, 0.07);
        // aloni di polvere e macchie di stucco
        for (let k = 0; k < 5; k++) {
          g.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.08)";
          g.fillRect(Math.floor(rnd() * 26), Math.floor(rnd() * 26), 4 + Math.floor(rnd() * 5), 3 + Math.floor(rnd() * 5));
        }
        // fughe stuccate: striscia chiara con ombra
        g.fillStyle = joint;
        g.fillRect(0, 0, 3, SZ);
        g.fillRect(0, SZ - 3, SZ, 3);
        g.fillStyle = "rgba(0,0,0,0.12)";
        g.fillRect(3, 0, 1, SZ);
        g.fillRect(0, SZ - 4, SZ, 1);
        // teste delle viti
        for (let y = 2; y < SZ - 5; y += 7) {
          g.fillStyle = "rgba(60,50,40,0.45)";
          g.fillRect(8, y, 1, 1);
          g.fillRect(24, y, 1, 1);
        }
      }),
    [face, joint, repeatX, repeatY],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Massetto grigio (2 m per tessera): crepe, macchie e segni di tracciatura (linee azzurre, rosse tratteggiate). */
export function useScreedTexture(c1: string, c2: string, repeatX: number, repeatY: number): Texture {
  const tex = useMemo(
    () =>
      build(`screed${c1}${c2}`, repeatX, repeatY, (g, rnd) => {
        g.fillStyle = c1;
        g.fillRect(0, 0, SZ, SZ);
        g.fillStyle = c2;
        for (let k = 0; k < 140; k++) g.fillRect(Math.floor(rnd() * SZ), Math.floor(rnd() * SZ), 1 + (rnd() < 0.3 ? 1 : 0), 1);
        speckle(g, rnd, 0.1);
        for (let k = 0; k < 4; k++) {
          g.fillStyle = `rgba(0,0,0,${(0.03 + rnd() * 0.05).toFixed(3)})`;
          g.fillRect(Math.floor(rnd() * 24), Math.floor(rnd() * 24), 5 + Math.floor(rnd() * 6), 4 + Math.floor(rnd() * 6));
        }
        // crepa
        g.fillStyle = "rgba(30,30,30,0.35)";
        let x = 6 + Math.floor(rnd() * 8);
        for (let y = 0; y < 14; y++) {
          x += Math.floor(rnd() * 3) - 1;
          g.fillRect(x, y + 14, 1, 1);
        }
        // tracciatura
        g.fillStyle = "rgba(70,120,210,0.75)";
        g.fillRect(4, 0, 1, SZ);
        g.fillStyle = "rgba(210,70,60,0.7)";
        for (let xx = 0; xx < SZ; xx += 4) g.fillRect(xx, 21, 2, 1);
        g.fillStyle = "rgba(235,200,60,0.8)";
        g.fillRect(3, 20, 3, 1);
        g.fillRect(4, 19, 1, 3);
      }),
    [c1, c2, repeatX, repeatY],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Solaio in cemento grigio scuro (3 m per tessera): macchie pixelate, qualche foro e segno di cassero. */
export function useSlabTexture(repeatX: number, repeatY: number): Texture {
  const tex = useMemo(
    () =>
      build("slab", repeatX, repeatY, (g, rnd) => {
        g.fillStyle = "#6d7173";
        g.fillRect(0, 0, SZ, SZ);
        for (let k = 0; k < 9; k++) {
          g.fillStyle = rnd() < 0.5 ? "rgba(30,32,34,0.22)" : "rgba(170,175,178,0.16)";
          g.fillRect(Math.floor(rnd() * 28), Math.floor(rnd() * 28), 3 + Math.floor(rnd() * 6), 2 + Math.floor(rnd() * 6));
        }
        speckle(g, rnd, 0.12);
        g.fillStyle = "rgba(20,20,20,0.35)";
        for (let k = 0; k < 6; k++) g.fillRect(Math.floor(rnd() * SZ), Math.floor(rnd() * SZ), 1, 1);
        g.fillStyle = "rgba(0,0,0,0.18)";
        g.fillRect(0, 0, SZ, 1);
        g.fillRect(0, 0, 1, SZ);
      }),
    [repeatX, repeatY],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Strisce oblique rosse e bianche del nastro di cantiere. */
export function useHazardTexture(repeatX: number): Texture {
  const tex = useMemo(
    () =>
      build("hazard", repeatX, 1, (g) => {
        for (let y = 0; y < SZ; y++) {
          for (let x = 0; x < SZ; x++) {
            g.fillStyle = (x + y) % 16 < 8 ? "#d8382a" : "#f2eee2";
            g.fillRect(x, y, 1, 1);
          }
        }
      }),
    [repeatX],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

let glow: CanvasTexture | null = null;
/** Alone morbido condiviso (sprite additivo) per lampade e fari. */
export function glowTexture(): Texture {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,0.45)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  glow = new CanvasTexture(c);
  glow.magFilter = LinearFilter;
  glow.minFilter = LinearFilter;
  glow.generateMipmaps = false;
  return glow;
}
