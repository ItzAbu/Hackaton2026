import { useEffect, useRef, useState } from "react";
import { ACTIONS, keyLabel, resetBinds, setBind, type Action } from "../game/engine";
import { useBinds } from "./useBinds";
import { SettingsSection } from "./MusicControls";
import { useTouchMode } from "../game/input/device";
import { useXrSupported } from "../game/engine/xr/xrState";
import { XR_HELP } from "./xrText";
import { fullscreenSupported } from "./fullscreen";

const ACTION_NAMES: Record<Action, string> = {
  forward: "Avanti",
  back: "Indietro",
  left: "Sinistra",
  right: "Destra",
  pause: "Pausa",
};

export interface PauseMenuProps {
  confirmExit: boolean;
  ending: boolean;
  notice: string | null;
  onContinue: () => void;
  onAskExit: () => void;
  onConfirmExit: () => void;
  onCancelExit: () => void;
  /** entra nella VR immersiva del visore (mostrato solo se supportata) */
  onXr?: () => void;
}

export function PauseMenu(p: PauseMenuProps) {
  const [page, setPage] = useState<"main" | "binds" | "commands">("main");
  const binds = useBinds();
  const xr = useXrSupported();
  // su telefono/tablet i comandi sono fissi (joystick e tocco): niente personalizzazione dei tasti
  const touch = useTouchMode();
  const [capture, setCapture] = useState<{ action: Action; index: number } | null>(null);

  const sheet = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  // fuoco all'apertura e a ogni cambio di pagina interna
  useEffect(() => {
    sheet.current?.querySelector<HTMLElement>("[data-focus]")?.focus();
  }, [page, p.confirmExit]);
  // alla chiusura torna da dove si era aperto (su telefono il pulsante Pausa viene ricreato)
  useEffect(() => {
    const el = sheet.current;
    return () => {
      window.setTimeout(() => {
        if (el?.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
        const back = opener?.isConnected ? opener : document.querySelector<HTMLElement>(".gm-touch .gm-pause");
        back?.focus();
      });
    };
  }, [opener]);

  useEffect(() => {
    if (!capture) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (e.code !== "Escape") setBind(capture.action, capture.index, e.code);
      setCapture(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [capture]);

  let body: React.ReactNode;
  let foot: React.ReactNode = null;
  if (p.confirmExit) {
    body = (
      <>
        <h2 tabIndex={-1} data-focus>Terminare la prova?</h2>
        <p>Le stanze che non hai superato restano incomplete.</p>
      </>
    );
    foot = (
      <>
        <button className="gm-btn gm-primary" onClick={p.onConfirmExit}>Sì, termina</button>
        <button className="gm-btn" onClick={p.onCancelExit}>Annulla</button>
      </>
    );
  } else if (page === "binds") {
    body = (
      <>
        <h2 tabIndex={-1} data-focus>Tasti</h2>
        <div className="gm-binds">
          {ACTIONS.map((a) => (
            <Row key={a} label={ACTION_NAMES[a]}>
              {[0, 1].map((i) => {
                const on = capture?.action === a && capture.index === i;
                return (
                  <button
                    key={i}
                    className="gm-btn gm-small"
                    onClick={() => setCapture({ action: a, index: i })}
                    aria-label={`${ACTION_NAMES[a]}, tasto ${i + 1}`}
                  >
                    {on ? "Premi un tasto…" : keyLabel(binds[a][i] ?? "")}
                  </button>
                );
              })}
            </Row>
          ))}
        </div>
        {capture && <p>Premi il nuovo tasto, oppure Esc per annullare{fullscreenSupported() ? " (Esc esce anche dallo schermo intero)" : ""}.</p>}
        <p className="gm-soft">I tasti restano solo su questo computer.</p>
      </>
    );
    foot = (
      <>
        <button className="gm-btn gm-primary" onClick={() => { setCapture(null); setPage("main"); }}>Indietro</button>
        <button className="gm-btn" onClick={() => { setCapture(null); resetBinds(); }}>Ripristina predefiniti</button>
      </>
    );
  } else if (page === "commands") {
    body = (
      <>
        <h2 tabIndex={-1} data-focus>Comandi</h2>
        <ul className="gm-list" style={{ marginTop: 16 }}>
          <li>{legend(binds.forward)}, {legend(binds.left)}, {legend(binds.back)}, {legend(binds.right)}: muoviti</li>
          <li>Mouse: guarda intorno</li>
          <li>Clic con il dito puntato: interagisci</li>
          {fullscreenSupported() ? (
            <>
              <li>{legend(binds.pause)}: apre la pausa</li>
              <li>Esc: esce dallo schermo intero. Hai 30 secondi per rientrare.</li>
            </>
          ) : <li>{legend(binds.pause)} o Esc: apre la pausa</li>}
          <li>Se il mouse non si aggancia, clicca sulla scena</li>
          {xr && <li>{XR_HELP}</li>}
        </ul>
      </>
    );
    foot = <button className="gm-btn gm-primary" onClick={() => setPage("main")}>Indietro</button>;
  } else {
    body = (
      <>
        <div>
          <h2>Pausa</h2>
          <p className="gm-soft" style={{ margin: "6px 0 0" }}>Il tempo continua a scorrere.</p>
          {p.notice && <p role="alert" className="gm-err">{p.notice}</p>}
          <div className="gm-pause-menu">
            <button className="gm-btn gm-primary" data-focus onClick={p.onContinue}>Continua</button>
            {xr && p.onXr && <button className="gm-btn" onClick={p.onXr}>Entra in VR con il visore</button>}
            {!touch && <button className="gm-btn" onClick={() => setPage("binds")}>Tasti</button>}
            <button className="gm-btn" onClick={() => setPage("commands")}>Comandi</button>
            <button className="gm-btn" onClick={p.onAskExit} disabled={p.ending}>Termina prova</button>
          </div>
        </div>
        <SettingsSection />
      </>
    );
  }

  return (
    <div className="gm-dock">
      <div ref={sheet} className="gm-sheet gm-pause" role="dialog" aria-label="Pausa">
        <div className={`gm-sheet-body${foot ? " is-one" : ""}`}>{body}</div>
        {foot && <div className="gm-sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}

function legend(codes: string[]): string {
  return codes.filter(Boolean).map(keyLabel).join("/") || "-";
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span>{label}</span>
      {children}
    </>
  );
}
