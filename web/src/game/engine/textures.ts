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
