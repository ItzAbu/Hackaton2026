import { trKey } from "../game/text";
/** three.js richiede WebGL 2: senza, si gioca dall'elenco degli enigmi. */
export function hasWebGL(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // solo una sonda: libera subito il contesto
    return !!gl;
  } catch {
    return false;
  }
}

export const NO_WEBGL_TEXT = trKey("Questo browser non riesce a mostrare la stanza 3D. Puoi giocare senza 3D: stessi enigmi, stesso tempo, stesso punteggio.");
