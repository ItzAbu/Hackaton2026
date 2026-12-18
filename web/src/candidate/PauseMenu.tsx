import { useEffect, useState } from "react";
import { ACTIONS, keyLabel, resetBinds, setBind, type Action } from "../game/engine";
import { SOFT, fmtTime, pxBox, pxButton, pxButtonSecondary } from "./pixelStyle";
import { useBinds } from "./useBinds";
import { SettingsSection } from "./MusicControls";
import { useTouchMode } from "../game/input/device";

export type PauseMode = "none" | "pending" | "paused" | "nopause" | "exhausted";

const ACTION_NAMES: Record<Action, string> = {
  forward: "Avanti",
  back: "Indietro",
  left: "Sinistra",
  right: "Destra",
  pause: "Pausa",
};

export interface PauseMenuProps {
  mode: PauseMode;
  pauseLeft: number;
  confirmExit: boolean;
  ending: boolean;
  notice: string | null;
  onContinue: () => void;
  onAskExit: () => void;
  onConfirmExit: () => void;
  onCancelExit: () => void;
  /** apre la schermata "Modalità VR" (solo su telefono/tablet) */
  onVr?: () => void;
  vrActive?: boolean;
  onExitVr?: () => void;
}

export function PauseMenu(p: PauseMenuProps) {
  const [page, setPage] = useState<"main" | "binds" | "commands">("main");
  const binds = useBinds();
  // su telefono/tablet i comandi sono fissi (joystick e tocco): niente personalizzazione dei tasti
  const touch = useTouchMode();
  const [capture, setCapture] = useState<{ action: Action; index: number } | null>(null);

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

  const box: React.CSSProperties = { ...pxBox, width: 460, maxWidth: "92%", padding: 20, maxHeight: "92%", overflow: "auto" };

  let body: React.ReactNode;
  if (p.confirmExit) {
    body = (
      <>
        <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Terminare la prova?</h2>
        <p style={{ marginTop: 0 }}>Le stanze che non hai superato restano incomplete.</p>
        <div style={{ display: "flex", gap: 10 }}>
          <button style={pxButton} onClick={p.onConfirmExit}>Sì, termina</button>
          <button style={pxButtonSecondary} onClick={p.onCancelExit}>Annulla</button>
        </div>
      </>
    );
  } else if (page === "binds") {
    body = (
      <>
        <h2 style={{ margin: "0 0 8px", fontSize: 22 }}>Tasti</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 8, alignItems: "center" }}>
          {ACTIONS.map((a) => (
            <Row key={a} label={ACTION_NAMES[a]}>
              {[0, 1].map((i) => {
                const on = capture?.action === a && capture.index === i;
                return (
                  <button
                    key={i}
                    style={{ ...pxButtonSecondary, minWidth: 110, padding: "6px 10px" }}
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
        {capture && <p style={{ color: SOFT, marginBottom: 0 }}>Premi il nuovo tasto, oppure Esc per annullare.</p>}
        <p style={{ color: SOFT, fontSize: 14 }}>I tasti restano solo su questo computer.</p>
        <div style={{ display: "flex", gap: 10 }}>
          <button style={pxButtonSecondary} onClick={() => { setCapture(null); resetBinds(); }}>Ripristina predefiniti</button>
          <button style={pxButton} onClick={() => { setCapture(null); setPage("main"); }}>Indietro</button>
        </div>
      </>
    );
  } else if (page === "commands") {
    body = (
      <>
        <h2 style={{ margin: "0 0 8px", fontSize: 22 }}>Comandi</h2>
        <ul style={{ margin: "0 0 12px", paddingLeft: 20 }}>
          <li>{legend(binds.forward)}, {legend(binds.left)}, {legend(binds.back)}, {legend(binds.right)}: muoviti</li>
          <li>Mouse: guarda intorno</li>
          <li>Clic con il dito puntato: interagisci</li>
          <li>{legend(binds.pause)} o Esc: apre la pausa</li>
          <li>Se il mouse non si aggancia, clicca sulla scena</li>
        </ul>
        <button style={pxButton} onClick={() => setPage("main")}>Indietro</button>
      </>
    );
  } else {
    body = (
      <>
        <h2 style={{ margin: "0 0 4px", fontSize: 22 }}>{p.mode === "paused" ? "In pausa" : "Pausa"}</h2>
        {p.mode === "paused" && (
          <p style={{ margin: "0 0 12px", color: SOFT }}>
            Il tempo è fermo. Pausa rimasta: <strong aria-label="Pausa rimasta">{fmtTime(p.pauseLeft)}</strong>
          </p>
        )}
        {p.mode === "exhausted" && <p role="status" style={{ margin: "0 0 12px", color: "#ffb255" }}>Pausa esaurita: la prova riprende</p>}
        {p.mode === "nopause" && (
          <p role="status" style={{ margin: "0 0 12px", color: "#ffb255" }}>
            Il tempo continua a scorrere: hai esaurito i minuti di pausa
          </p>
        )}
        {p.mode === "pending" && <p style={{ margin: "0 0 12px", color: SOFT }}>Metto in pausa...</p>}
        {p.notice && <p role="alert" style={{ color: "#ff8a7a" }}>{p.notice}</p>}
        <div style={{ display: "grid", gap: 10 }}>
          <button style={pxButton} onClick={p.onContinue}>Continua</button>
          {touch && p.onVr && !p.vrActive && <button style={pxButtonSecondary} onClick={p.onVr}>Modalità VR</button>}
          {p.vrActive && p.onExitVr && <button style={pxButtonSecondary} onClick={p.onExitVr}>Esci dalla VR</button>}
          {!touch && <button style={pxButtonSecondary} onClick={() => setPage("binds")}>Tasti</button>}
          <button style={pxButtonSecondary} onClick={() => setPage("commands")}>Comandi</button>
          <button style={pxButtonSecondary} onClick={p.onAskExit} disabled={p.ending}>Termina prova</button>
        </div>
        <SettingsSection />
      </>
    );
  }

  return (
    // unico menu di pausa: scurimento leggero e uniforme dietro, la scena resta visibile
    <div
      style={{
        position: "absolute", inset: 0, zIndex: 20, display: "flex", alignItems: "center", justifyContent: "center",
        pointerEvents: "auto", background: "rgba(0,0,0,0.35)",
      }}
    >
      <div style={box} role="dialog" aria-label="Pausa">{body}</div>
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
