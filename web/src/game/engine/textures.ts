import { useEffect, useMemo, useState } from "react";
import {
  CanvasTexture,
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

function makeCanvasTexture(repeat: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d");
  if (g) draw(g);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return pixelate(t);
}

/** Moquette ocra a quadretti (16x16, generata via codice). */
export function useCarpetTexture(repeat: number): Texture {
  const tex = useMemo(
    () =>
      makeCanvasTexture(repeat, (g) => {
        g.fillStyle = "#a8743a";
        g.fillRect(0, 0, 16, 16);
        g.fillStyle = "#9a6a34";
        g.fillRect(0, 0, 8, 8);
        g.fillRect(8, 8, 8, 8);
        // qualche puntino per la grana
        g.fillStyle = "#b5813f";
        for (const [x, y] of [[2, 3], [5, 6], [11, 2], [13, 5], [3, 11], [6, 14], [10, 10], [14, 13]]) g.fillRect(x, y, 1, 1);
      }),
    [repeat],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Pannelli del controsoffitto (16x16): un riquadro chiaro con fuga scura. */
export function useCeilingTexture(repeat: number): Texture {
  const tex = useMemo(
    () =>
      makeCanvasTexture(repeat, (g) => {
        g.fillStyle = "#cfcfc6";
        g.fillRect(0, 0, 16, 16);
        g.fillStyle = "#e4e4dc";
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = "#d6d6cd";
        for (const [x, y] of [[4, 4], [9, 6], [6, 11], [12, 12], [3, 9]]) g.fillRect(x, y, 1, 1);
      }),
    [repeat],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

export type PatternKind = "checker" | "tiles" | "stripes" | "noise";

/** Texture 16x16 generata via codice, in stile pixel. */
export function usePatternTexture(kind: PatternKind, c1: string, c2: string, repeatX: number, repeatY: number): Texture {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = c1;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = c2;
      if (kind === "checker") {
        g.fillRect(0, 0, 8, 8);
        g.fillRect(8, 8, 8, 8);
      } else if (kind === "tiles") {
        g.fillRect(0, 0, 16, 1);
        g.fillRect(0, 0, 1, 16);
      } else if (kind === "stripes") {
        for (let x = 0; x < 16; x += 4) g.fillRect(x, 0, 1, 16);
        for (const [x, y] of [[2, 3], [9, 11], [14, 6]]) g.fillRect(x, y, 1, 3);
      } else {
        for (const [x, y] of [[2, 3], [5, 6], [11, 2], [13, 5], [3, 11], [6, 14], [10, 10], [14, 13]]) g.fillRect(x, y, 1, 1);
      }
      g.fillStyle = "rgba(255,255,255,0.07)";
      for (const [x, y] of [[4, 9], [12, 8], [7, 2], [1, 14]]) g.fillRect(x, y, 1, 1);
    }
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    return pixelate(t);
  }, [kind, c1, c2, repeatX, repeatY]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}
