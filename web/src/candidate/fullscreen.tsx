import { useEffect, useRef, useState } from "react";
import { onXrChange, xrState } from "../game/engine/xr/xrState";
import { tr } from "../game/text";

export const FULLSCREEN_GRACE_SEC = 30;

export function fullscreenSupported(): boolean {
  return typeof document !== "undefined" && !!document.fullscreenEnabled && !!document.documentElement.requestFullscreen;
}

export function isFullscreen(): boolean {
  return !!document.fullscreenElement;
}

/**
 * Chiede lo schermo intero. Va chiamata in modo SINCRONO nel gestore del clic.
 * Si risolve a true se il browser lo ha concesso, a false se non supportato o rifiutato.
 */
export function requestFullscreenNow(): Promise<boolean> {
  try {
    if (!fullscreenSupported()) return Promise.resolve(false);
    // se il browser non risponde entro 3 s la prova parte senza la regola
    const timeout = new Promise<boolean>((r) => window.setTimeout(() => r(isFullscreen()), 3000));
    return Promise.race([
      Promise.resolve(document.documentElement.requestFullscreen()).then(
        () => {
          tryLandscape();
          void lockEsc();
          return true;
        },
        () => false,
      ),
      timeout,
    ]);
  } catch {
    return Promise.resolve(false);
  }
}

/** Blocco di Esc a schermo intero (Chrome, Edge): il tasto arriva al gioco; tenuto premuto fa uscire sempre. */
function keyboard() {
  const k = (navigator as unknown as { keyboard?: { lock?: (codes: string[]) => Promise<void>; unlock?: () => void } }).keyboard;
  return k?.lock ? k : undefined;
}
let escGranted = false;
async function lockEsc(): Promise<void> {
  try {
    await keyboard()?.lock?.(["Escape"]);
    escGranted = !!keyboard();
  } catch {
    escGranted = false; // rifiutato: Esc esce dallo schermo intero, come negli altri browser
  }
}
/** Il browser sa bloccare Esc: per le istruzioni, prima di avviare la prova. */
export const escLockSupported = () => fullscreenSupported() && !!keyboard();
/** Esc ora arriva al gioco invece di far uscire dallo schermo intero. */
export const escLocked = () => escGranted && isFullscreen();
/** A prova finita Esc torna a far uscire dallo schermo intero. */
export function releaseEsc(): void {
  if (escGranted) keyboard()?.unlock?.();
  escGranted = false;
}

/** Dopo lo schermo intero prova a bloccare l'orientamento orizzontale; dove non si può, va ignorato. */
function tryLandscape(): void {
  try {
    const o = screen.orientation as unknown as { lock?: (t: string) => Promise<void> } | undefined;
    o?.lock?.call(screen.orientation, "landscape")?.catch?.(() => {});
  } catch {
    /* non supportato */
  }
}

/** "Fuori" dalla prova: mai in sessione XR; con hold (apertura o chiusura dal gioco) solo a pagina nascosta. */
export function isOutside(
  xr: { active: boolean; hold: boolean },
  page: { supported: boolean; fullscreen: boolean; hidden: boolean },
): boolean {
  if (xr.active) return false;
  if (xr.hold) return page.hidden;
  return page.supported ? !page.fullscreen : page.hidden;
}

const pageState = () => ({ supported: fullscreenSupported(), fullscreen: isFullscreen(), hidden: document.visibilityState === "hidden" });

/**
 * Guardia dello schermo intero. Se `enabled` e il candidato esce dallo schermo intero parte il conto
 * alla rovescia (scadenza assoluta con Date.now(): continua anche senza focus). Alla scadenza chiama onExpire una volta.
 * Dove lo schermo intero non è supportato (iPhone) "fuori" vuol dire pagina nascosta (app in background, altra scheda).
 */
export function useFullscreenGuard(enabled: boolean, onExpire: () => void) {
  const [outside, setOutside] = useState(() => enabled && isOutside(xrState, pageState()));
  const [secondsLeft, setSecondsLeft] = useState(FULLSCREEN_GRACE_SEC);
  const deadline = useRef<number | null>(null);
  const expired = useRef(false);
  const cb = useRef(onExpire);
  useEffect(() => {
    cb.current = onExpire;
  });

  useEffect(() => {
    if (!enabled) {
      deadline.current = null;
      return;
    }
    const tick = () => {
      if (deadline.current === null) return;
      const ms = deadline.current - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0 && !expired.current) {
        expired.current = true;
        cb.current();
      }
    };
    const sync = () => {
      // a pagina sospesa il timer si ferma: la scadenza si controlla prima di azzerarla
      tick();
      if (expired.current) return;
      // conto già partito e richiesta XR in corso: non si azzera (un rifiuto non regala altri 30 s)
      if (deadline.current !== null && xrState.hold && isOutside({ active: false, hold: false }, pageState())) return;
      if (!isOutside(xrState, pageState())) {
        deadline.current = null;
        setOutside(false);
        setSecondsLeft(FULLSCREEN_GRACE_SEC);
      } else {
        if (deadline.current === null) deadline.current = Date.now() + FULLSCREEN_GRACE_SEC * 1000;
        setOutside(true);
      }
    };
    sync();
    tick();
    const id = window.setInterval(tick, 250);
    const onVisibility = () => {
      sync();
      tick();
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("visibilitychange", onVisibility);
    const offXr = onXrChange(sync);
    return () => {
      offXr();
      window.clearInterval(id);
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  /** Chiude solo l'overlay (modalità visibilità): se la pagina è ancora nascosta, torna al prossimo cambio. */
  const dismiss = () => setOutside(false);

  return { outside: enabled && outside, secondsLeft, dismiss };
}

/** Conto finito: la chiusura della prova va confermata dal server. */
export function ExpiredAlert({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="exp-title" className="gm-alert">
      <h1 id="exp-title">{tr("Il tempo per rientrare è finito")}</h1>
      {!failed ? <p>{tr("Chiusura in corso...")}</p> : (
        <>
          <p>{tr("La chiusura della prova non è arrivata al server. Controlla la connessione.")}</p>
          <button className="gm-btn gm-primary" onClick={onRetry} autoFocus>{tr("Riprova")}</button>
        </>
      )}
    </div>
  );
}

/**
 * Pannello opaco, grande e ad alto contrasto. In modalità "fullscreen" il clic su "Torna a schermo intero"
 * chiede lo schermo intero in modo sincrono; in modalità "visibility" (niente schermo intero) "Riprendi" chiude solo l'overlay.
 */
export function FullscreenOverlay({
  secondsLeft, onReturn, mode = "fullscreen", onVr,
}: { secondsLeft: number; onReturn: () => void; mode?: "fullscreen" | "visibility"; onVr?: () => void }) {
  const visibility = mode === "visibility";
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="fs-title" className="gm-alert">
      <h1 id="fs-title">{visibility ? tr("Sei uscito dalla prova") : tr("Sei uscito dallo schermo intero")}</h1>
      <p>
        {visibility
          ? tr("Torna nella pagina entro il tempo indicato, altrimenti la prova termina.")
          : tr("Rientra entro il tempo indicato, altrimenti la prova termina.")}
      </p>
      <div role="timer" aria-label={tr("Secondi rimasti: {0}", secondsLeft)} className={`gm-count${secondsLeft <= 10 ? " is-low" : ""}`}>
        {secondsLeft}
      </div>
      <button className="gm-btn gm-primary" onClick={onReturn} autoFocus>
        {visibility ? tr("Riprendi") : tr("Torna a schermo intero")}
      </button>
      {onVr && <button className="gm-btn" onClick={onVr}>{tr("Rientra in VR con il visore")}</button>}
    </div>
  );
}
