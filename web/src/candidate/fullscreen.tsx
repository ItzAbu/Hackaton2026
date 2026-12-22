import { useEffect, useRef, useState } from "react";
import { INK, PAPER, SANS, MONO, pxButton, pxButtonSecondary } from "./pixelStyle";
import { onXrChange, xrState } from "../game/engine/xr/xrState";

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
    const sync = () => {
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
    const tick = () => {
      if (deadline.current === null) return;
      const ms = deadline.current - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0 && !expired.current) {
        expired.current = true;
        cb.current();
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

/**
 * Pannello opaco, grande e ad alto contrasto. In modalità "fullscreen" il clic su "Torna a schermo intero"
 * chiede lo schermo intero in modo sincrono; in modalità "visibility" (niente schermo intero) "Riprendi" chiude solo l'overlay.
 */
export function FullscreenOverlay({
  secondsLeft, onReturn, mode = "fullscreen", onVr,
}: { secondsLeft: number; onReturn: () => void; mode?: "fullscreen" | "visibility"; onVr?: () => void }) {
  const visibility = mode === "visibility";
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="fs-title"
      style={{
        position: "fixed", inset: 0, zIndex: 1000, background: "#000", display: "flex", alignItems: "center",
        justifyContent: "center", fontFamily: SANS, pointerEvents: "auto",
      }}
    >
      <div
        style={{
          background: INK, color: PAPER, border: `6px solid ${PAPER}`, boxShadow: "8px 8px 0 #f29a4a",
          padding: "32px 40px", maxWidth: 640, width: "90%", textAlign: "center",
        }}
      >
        <h1 id="fs-title" style={{ margin: "0 0 12px", fontSize: 34, fontWeight: 800 }}>
          {visibility ? "Sei uscito dalla prova" : "Sei uscito dallo schermo intero"}
        </h1>
        <p style={{ margin: "0 0 16px", fontSize: 20 }}>
          {visibility
            ? "Torna nella pagina entro il tempo indicato, altrimenti la prova termina."
            : "Rientra entro il tempo indicato, altrimenti la prova termina."}
        </p>
        <div
          role="timer"
          aria-label={`Secondi rimasti: ${secondsLeft}`}
          style={{
            fontFamily: MONO, fontSize: 96, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums",
            color: secondsLeft <= 10 ? "#ff8a7a" : "#ffb255", margin: "8px 0 24px",
          }}
        >
          {secondsLeft}
        </div>
        <button style={{ ...pxButton, fontSize: 24, padding: "16px 36px" }} onClick={onReturn} autoFocus>
          {visibility ? "Riprendi" : "Torna a schermo intero"}
        </button>
        {onVr && (
          <button style={{ ...pxButtonSecondary, fontSize: 18, padding: "12px 24px", marginTop: 14 }} onClick={onVr}>
            Rientra in VR con il visore
          </button>
        )}
      </div>
    </div>
  );
}
