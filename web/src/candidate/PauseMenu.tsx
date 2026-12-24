import { useEffect, useRef, useState } from "react";
import { ACTIONS, keyLabel, resetBinds, setBind, type Action } from "../game/engine";
import { useBinds } from "./useBinds";
import { SettingsSection } from "./MusicControls";
import { useTouchMode } from "../game/input/device";
import { useXrSupported } from "../game/engine/xr/xrState";
import { XR_HELP, XR_RULE } from "./xrText";
import { escLocked, fullscreenSupported } from "./fullscreen";
import { tr, trKey } from "../game/text";

const ACTION_NAMES: Record<Action, string> = {
  forward: trKey("Avanti"),
  back: trKey("Indietro"),
  left: trKey("Sinistra"),
  right: trKey("Destra"),
  turnLeft: trKey("Gira a sinistra"),
  turnRight: trKey("Gira a destra"),
  pause: trKey("Pausa"),
};

export interface PauseMenuProps {
  demo?: boolean;
  /** senza 3D: niente tasti e comandi per muoversi */
  flat?: boolean;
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
        <h2 tabIndex={-1} data-focus>{tr("Terminare la prova?")}</h2>
        <p>{tr("Le stanze che non hai superato restano incomplete.")}</p>
      </>
    );
    foot = (
      <>
        <button className="gm-btn gm-primary" onClick={p.onConfirmExit}>{tr("Sì, termina")}</button>
        <button className="gm-btn" onClick={p.onCancelExit}>{tr("Annulla")}</button>
      </>
    );
  } else if (page === "binds") {
    body = (
      <>
        <h2 tabIndex={-1} data-focus>{tr("Tasti")}</h2>
        <div className="gm-binds">
          {ACTIONS.map((a) => (
            <Row key={a} label={tr(ACTION_NAMES[a])}>
              {[0, 1].map((i) => {
                const on = capture?.action === a && capture.index === i;
                return (
                  <button
                    key={i}
                    className="gm-btn gm-small"
                    onClick={() => setCapture({ action: a, index: i })}
                    aria-label={tr("{0}, tasto {1}", tr(ACTION_NAMES[a]), i + 1)}
                  >
                    {on ? tr("Premi un tasto…") : keyLabel(binds[a][i] ?? "")}
                  </button>
                );
              })}
            </Row>
          ))}
        </div>
        {capture && <p>{tr("Premi il nuovo tasto, oppure Esc per annullare{0}.", fullscreenSupported() && !escLocked() ? tr(" (Esc esce anche dallo schermo intero)") : "")}</p>}
        <p className="gm-soft">{tr("I tasti restano solo su questo computer.")}</p>
      </>
    );
    foot = (
      <>
        <button className="gm-btn gm-primary" onClick={() => { setCapture(null); setPage("main"); }}>{tr("Indietro")}</button>
        <button className="gm-btn" onClick={() => { setCapture(null); resetBinds(); }}>{tr("Ripristina predefiniti")}</button>
      </>
    );
  } else if (page === "commands") {
    body = (
      <>
        <h2 tabIndex={-1} data-focus>{tr("Comandi")}</h2>
        <ul className="gm-list" style={{ marginTop: 16 }}>
          <li>{tr("{0}, {1}, {2}, {3}: muoviti", legend(binds.forward), legend(binds.left), legend(binds.back), legend(binds.right))}</li>
          <li>{tr("Mouse, {0} o {1}: guarda intorno", legend(binds.turnLeft), legend(binds.turnRight))}</li>
          <li>{tr("Clic, E o Invio con il dito puntato: interagisci")}</li>
          {fullscreenSupported() ? (
            <>
              <li>{tr("{0}: apre la pausa", legend(binds.pause))}</li>
              <li>{escLocked() ? tr("Esc: pausa. Per uscire dallo schermo intero tienilo premuto.") : tr("Esc: esce dallo schermo intero.")}{!p.demo && ` ${tr("Hai 30 secondi per rientrare.")}`}</li>
            </>
          ) : <li>{tr("{0} o Esc: apre la pausa", legend(binds.pause))}</li>}
          <li>{tr("Se il mouse non si aggancia, clicca sulla scena")}</li>
          {xr && <li>{tr(XR_HELP)}{!p.demo && ` ${tr(XR_RULE)}`}</li>}
        </ul>
      </>
    );
    foot = <button className="gm-btn gm-primary" onClick={() => setPage("main")}>{tr("Indietro")}</button>;
  } else {
    body = (
      <>
        <div>
          <h2>{tr("Pausa")}</h2>
          <p className="gm-soft" style={{ margin: "6px 0 0" }}>{tr("Il tempo continua a scorrere.")}</p>
          {p.notice && <p role="alert" className="gm-err">{p.notice}</p>}
          <div className="gm-pause-menu">
            <button className="gm-btn gm-primary" data-focus onClick={p.onContinue}>{tr("Continua")}</button>
            {xr && p.onXr && <button className="gm-btn" onClick={p.onXr}>{tr("Entra in VR con il visore")}</button>}
            {!touch && !p.flat && <button className="gm-btn" onClick={() => setPage("binds")}>{tr("Tasti")}</button>}
            {!p.flat && <button className="gm-btn" onClick={() => setPage("commands")}>{tr("Comandi")}</button>}
            <button className="gm-btn" onClick={p.onAskExit} disabled={p.ending}>{tr("Termina prova")}</button>
          </div>
        </div>
        <SettingsSection />
      </>
    );
  }

  return (
    <div className="gm-dock">
      <div ref={sheet} className="gm-sheet gm-pause" role="dialog" aria-label={tr("Pausa")}>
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
