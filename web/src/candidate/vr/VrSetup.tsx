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
        position: "fixed", inset: 0, zIndex: 60, background: "#0f172a", color: PAPER, fontFamily: SANS,
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflow: "auto",
      }}
    >
      <div style={{ display: "grid", gap: 14, justifyItems: "center", textAlign: "center", maxWidth: 420 }}>
        <h2 style={{ margin: 0, fontSize: 24 }}>Modalità VR</h2>
        {peerConnected ? (
          <>
            <p role="status" style={{ margin: 0, fontWeight: 700, fontSize: 18 }}>
              Joystick collegato. Metti il telefono nel visore
            </p>
            <button type="button" onClick={() => void enter()} style={{ ...pxButton, fontSize: 18, padding: "12px 24px" }}>
              Entra in VR
            </button>
          </>
        ) : (
          <>
            <p role="status" style={{ margin: 0, color: SOFT }}>
              Apri sul secondo telefono il link o inquadra il QR, poi inserisci il codice
            </p>
            <div
              aria-label="QR code per il joystick"
              style={{ background: PAPER, padding: 8, width: 256, height: 256 }}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <div aria-label={`Codice ${code}`} style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 44, letterSpacing: 12 }}>
              {code}
            </div>
            <p style={{ margin: 0, color: SOFT, fontSize: 14 }}>In attesa del joystick...</p>
          </>
        )}
        <button type="button" onClick={onClose} style={{ ...pxButtonSecondary, fontSize: 15 }}>
          Torna alla pausa
        </button>
      </div>
    </div>
  );
}
