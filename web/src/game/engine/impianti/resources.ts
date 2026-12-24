// Risorse di three condivise tra la parete di montaggio e i componenti nella stanza.
import { useEffect } from "react";
import { CanvasTexture, MeshStandardMaterial, NearestFilter, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import type { NetworkMaterial } from "../../../types/api";

/** Libera una risorsa di three quando cambia o si smonta. */
export function useDisposable<T extends { dispose: () => void } | null>(value: T): T {
  useEffect(() => () => value?.dispose(), [value]);
  return value;
}

/** Due righe di colore lungo il cavo (giallo-verde). */
function stripes(c1: string, c2: string): Texture {
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 2;
  const g = c.getContext("2d");
  [c1, c2].forEach((color, y) => {
    if (!g) return;
    g.fillStyle = color;
    g.fillRect(0, y, 1, 1);
  });
  const t = new CanvasTexture(c);
  t.wrapT = RepeatWrapping;
  t.repeat.set(1, 2);
  t.magFilter = t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Un materiale di three per ogni cavo o tubo offerto. */
export function cableMaterials(materials: NetworkMaterial[]) {
  const byId = new Map(materials.map(({ id, color, color2 }) => [id, new MeshStandardMaterial({ roughness: 0.55, ...(color2 ? { map: stripes(color, color2) } : { color }) })]));
  return { byId, dispose: () => byId.forEach((m) => { m.map?.dispose(); m.dispose(); }) };
}
