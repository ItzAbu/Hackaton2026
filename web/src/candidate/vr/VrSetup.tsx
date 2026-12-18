import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { requestGyroPermission } from "../../game/engine/vr/gyro";
import { setVr } from "../../game/engine/vr/vrState";
import { INK, PAPER, SANS, SOFT, pxButton, pxButtonSecondary } from "../pixelStyle";

export interface VrSetupProps {
  code: string;
  peerConnected: boolean;
  /** torna alla pausa */
  onClose: () => void;
  /** la VR è attiva: chiude la pausa e riprende la partita */
  onEnter: () => void;
}

/**
 * Layout: in verticale una colonna; in orizzontale (telefono sdraiato nel visore) QR a sinistra
 * e testi a destra. Tutto deve stare senza scorrere a 844x390 e 667x375.
 */
const CSS = `
.vr-setup{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;width:100%;height:100%;max-width:880px;margin:0 auto;text-align:center}
.vr-qr{box-sizing:border-box;flex-shrink:0;width:min(60dvh,40vw,256px);height:min(60dvh,40vw,256px);padding:8px;background:${PAPER}}
.vr-qr svg{display:block;width:100%;height:100%}
.vr-info{display:grid;gap:12px;justify-items:center;min-width:0}
@media (orientation: landscape){
.vr-setup{flex-direction:row;gap:28px}
.vr-info{justify-items:start;text-align:left}
}
`;

/**
 * Schermata a tutto schermo per la modalità VR: QR e codice per il telefono-joystick,
 * poi "Entra in VR" (il clic chiede anche il giroscopio).
 */
export function VrSetup({ code, peerConnected, onClose, onEnter }: VrSetupProps) {
  const [svg, setSvg] = useState("");
  const url = `${location.origin}/pad/${code}`;

  useEffect(() => {
    let alive = true;
    QRCode.toString(url, { type: "svg", margin: 1, width: 240, color: { dark: INK, light: PAPER } })
      .then((s) => {
        if (alive) setSvg(s);
      })
      .catch(() => {
        if (alive) setSvg("");
      });
    return () => {
      alive = false;
    };
  }, [url]);

  async function enter() {
    // il permesso del giroscopio va chiesto nello stesso clic; senza giroscopio si guarda con il tocco
    try {
      await requestGyroPermission();
    } catch {
      /* nessun giroscopio: si entra lo stesso */
    }
    setVr({ active: true, padConnected: true });
    onEnter();
  }

  return (
    <div
      role="dialog"
      aria-label="Modalità VR"
      style={{
        position: "fixed", inset: 0, height: "100dvh", boxSizing: "border-box", zIndex: 60,
        background: "#0f172a", color: PAPER, fontFamily: SANS, overflow: "auto",
        paddingTop: "max(12px, env(safe-area-inset-top))",
        paddingRight: "max(12px, env(safe-area-inset-right))",
        paddingBottom: "max(12px, env(safe-area-inset-bottom))",
        paddingLeft: "max(12px, env(safe-area-inset-left))",
      }}
    >
      <style>{CSS}</style>
      <div className="vr-setup">
        {!peerConnected && (
          <div
            className="vr-qr"
            aria-label="QR code per il joystick"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}
        <div className="vr-info">
          <h2 style={{ margin: 0, fontSize: 20 }}>Modalità VR</h2>
          {peerConnected ? (
            <>
              <p role="status" style={{ margin: 0, fontWeight: 700, fontSize: 14 }}>
                Joystick collegato. Metti il telefono nel visore
              </p>
              <button type="button" onClick={() => void enter()} style={{ ...pxButton, fontSize: 16, padding: "12px 24px" }}>
                Entra in VR
              </button>
            </>
          ) : (
            <>
              <p role="status" style={{ margin: 0, color: SOFT, fontSize: 14 }}>
                Apri sul secondo telefono il link o inquadra il QR, poi inserisci il codice
              </p>
              <div
                aria-label={`Codice ${code}`}
                style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: "clamp(28px, 8dvh, 44px)", letterSpacing: 12, lineHeight: 1.1 }}
              >
                {code}
              </div>
              <p style={{ margin: 0, color: SOFT, fontSize: 14 }}>In attesa del joystick...</p>
            </>
          )}
          <button type="button" onClick={onClose} style={{ ...pxButtonSecondary, fontSize: 14 }}>
            Torna alla pausa
          </button>
        </div>
      </div>
    </div>
  );
}
