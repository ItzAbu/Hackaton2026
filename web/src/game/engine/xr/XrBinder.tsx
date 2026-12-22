import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { endXr, onXrChange, useXrActive, xrSession } from "./xrState";

/** true mentre three disegna nel visore. */
export function useXrPresenting(): boolean {
  const xr = useThree((s) => s.gl.xr);
  return useSyncExternalStore(
    (fn) => {
      xr.addEventListener("sessionstart", fn);
      xr.addEventListener("sessionend", fn);
      return () => {
        xr.removeEventListener("sessionstart", fn);
        xr.removeEventListener("sessionend", fn);
      };
    },
    () => xr.isPresenting,
  );
}

/** Contenuto che non va montato in sessione, nemmeno mentre si apre o si chiude (le mani hanno una camera propria). */
export function FlatOnly({ children }: { children: ReactNode }) {
  const active = useXrActive();
  const presenting = useXrPresenting();
  return active || presenting ? null : children;
}

// fuori dal componente: con StrictMode chi rimonta deve poter annullare la chiusura di chi si è smontato
let closing: number | undefined;

/** Aggancia al renderer la sessione aperta dal clic (anche prima che il Canvas esista) e la chiude con la scena. */
export function XrBinder() {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);

  useEffect(() => {
    window.clearTimeout(closing);
    const bind = () => {
      const s = xrSession();
      if (!s || gl.xr.getSession() === s) return;
      gl.xr.setSession(s).catch((e: unknown) => {
        console.warn("Sessione VR non agganciata", e);
        if (xrSession() === s) endXr();
      });
    };
    // in sessione three ignora i ridimensionamenti: all'uscita si riprende la misura attuale della pagina
    const resize = () => {
      const { size, viewport } = get();
      gl.setPixelRatio(viewport.dpr);
      gl.setSize(size.width, size.height);
    };
    gl.xr.addEventListener("sessionend", resize);
    const off = onXrChange(bind);
    bind();
    return () => {
      off();
      gl.xr.removeEventListener("sessionend", resize);
      closing = window.setTimeout(() => endXr(true), 0);
    };
  }, [gl, get]);

  return null;
}
