import { useEffect, useState } from "react";
import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";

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
        t.colorSpace = SRGBColorSpace;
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
