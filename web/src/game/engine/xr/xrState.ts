/**
 * Sessione WebXR immersiva (visore con browser, es. Meta Quest 3), condivisa senza React.
 * Nulla di quello che passa da qui (testa, mani, controller) si salva o si invia.
 */
import { useEffect, useState } from "react";
import { Vector3 } from "three";
import { clearPresses } from "../vr/vrState";

let session: XRSession | null = null;

export const xrState = {
  /** sessione immersiva aperta */
  active: false,
  /** sessione in apertura, o chiusa dal gioco a fine stanza: il candidato non è uscito da solo */
  hold: false,
  /** l'ultima sessione si è chiusa dal visore, non dal gioco */
  lost: false,
};

/** Raggio del controller attivo in coordinate del mondo, aggiornato dal Player a ogni frame. */
export const xrPointer = {
  tracked: false,
  origin: new Vector3(),
  dir: new Vector3(0, 0, -1),
  /** distanza del punto colpito, per la lunghezza del raggio disegnato; null = niente di colpito */
  hitDist: null as number | null,
};

const listeners = new Set<() => void>();
export function onXrChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function update(next: XRSession | null, hold: boolean, lost = false): void {
  session = next;
  xrState.active = next !== null;
  xrState.hold = hold;
  xrState.lost = lost;
  xrPointer.tracked = false;
  xrPointer.hitDist = null;
  clearPresses();
  listeners.forEach((f) => f());
}

export const xrSession = (): XRSession | null => session;

/** Apre la sessione. Va chiamata in modo SINCRONO nel clic. false se il visore o il candidato rifiutano. */
export function requestXr(): Promise<boolean> {
  if (!navigator.xr) return Promise.resolve(false);
  const req = navigator.xr.requestSession("immersive-vr", { requiredFeatures: ["local-floor"] });
  update(session, true);
  return req.then(
    (s) => {
      s.addEventListener("end", () => {
        if (session === s) update(null, false, true);
      });
      update(s, false);
      return true;
    },
    () => {
      update(session, false);
      return false;
    },
  );
}

/** Chiude la sessione. `hold` vero a fine stanza: la regola dei 30 s non parte finché la pagina resta visibile. */
export function endXr(hold = false): void {
  const s = session;
  if (!s) return;
  update(null, hold);
  void s.end().catch(() => {});
}

export function useXrActive(): boolean {
  const [on, setOn] = useState(xrState.active);
  useEffect(() => onXrChange(() => setOn(xrState.active)), []);
  return on;
}

/** true solo se il browser può aprire una sessione VR immersiva. */
export function useXrSupported(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let alive = true;
    navigator.xr?.isSessionSupported("immersive-vr").then(
      (v) => {
        if (alive) setOk(v);
      },
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);
  return ok;
}
