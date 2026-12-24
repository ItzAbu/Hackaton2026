import { trKey } from "../game/text";
/** three.js richiede WebGL 2: senza, la stanza non si carica. */
export function hasWebGL(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // solo una sonda: libera subito il contesto
    return !!gl;
  } catch {
    return false;
  }
}

export const NO_WEBGL_TEXT = trKey("Questo browser non riesce a mostrare la stanza 3D. Apri il link con un browser aggiornato, per esempio Chrome, Edge, Firefox o Safari.");
