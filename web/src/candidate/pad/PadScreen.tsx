import { useEffect, useRef, useState, type CSSProperties } from "react";
import { connectPad, type PadLink, type PadLinkStatus } from "../../services/padLink";
import { isPadCode, type PadButton, type PadMsg } from "../../services/padProtocol";
import { Joystick } from "../Joystick";
import { INK, PAPER, SANS, SOFT, pxButton, pxButtonSecondary } from "../pixelStyle";

/** Il joystick invia al massimo 30 volte al secondo, e solo se lo stato è cambiato. */
const STICK_MS = 33;

const press: CSSProperties = { touchAction: "none", userSelect: "none", WebkitTouchCallout: "none", borderRadius: 0 };

const full: CSSProperties = {
  position: "fixed", inset: 0, background: "#0f172a", color: PAPER, fontFamily: SANS,
  display: "flex", flexDirection: "column", overflow: "hidden",
};

/** Pagina del telefono-joystick (/pad/:codice). Il gioco la vede nel visore come secondo controller. */
export function PadScreen({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(isPadCode(initialCode) ? initialCode : "");
  if (!isPadCode(code)) return <CodeForm onCode={setCode} />;
  return <PadConnected code={code} />;
}

function CodeForm({ onCode }: { onCode: (c: string) => void }) {
  const [v, setV] = useState("");
  const ok = isPadCode(v);
  return (
    <div style={{ ...full, alignItems: "center", justifyContent: "center", padding: 16 }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onCode(v);
        }}
        style={{ display: "grid", gap: 16, justifyItems: "center", textAlign: "center" }}
      >
        <h1 style={{ margin: 0, fontSize: 24 }}>Joystick</h1>
        <p style={{ margin: 0, color: SOFT }}>Inserisci le 4 cifre che vedi sullo schermo del gioco.</p>
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          value={v}
          onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 4))}
          aria-label="Codice a 4 cifre"
          style={{
            fontFamily: "ui-monospace, Consolas, monospace", fontSize: 36, letterSpacing: 10, textAlign: "center",
            width: 220, padding: "8px 0", background: INK, color: PAPER, border: `3px solid ${PAPER}`, borderRadius: 0,
          }}
        />
        <button type="submit" disabled={!ok} style={{ ...pxButton, fontSize: 18, padding: "10px 24px" }}>
          Collega
        </button>
      </form>
    </div>
  );
}

function PadConnected({ code }: { code: string }) {
  const [link, setLink] = useState<PadLinkStatus>("connecting");
  const [peer, setPeer] = useState(false);
  const [puzzle, setPuzzle] = useState(false);
  const linkRef = useRef<PadLink | null>(null);
  const stick = useRef({ mx: 0, my: 0 });
  const sent = useRef({ mx: 0, my: 0 });

  useEffect(() => {
    const l = connectPad(
      code,
      "pad",
      (m: PadMsg) => {
        if (m.t === "peer") setPeer(m.connected);
        else if (m.t === "state") setPuzzle(m.puzzle);
      },
      (s) => {
        setLink(s);
        if (s !== "open") setPeer(false);
      },
    );
    linkRef.current = l;
    // invio del joystick: al massimo ogni STICK_MS e solo se cambia
    const timer = window.setInterval(() => {
      const s = stick.current;
      const p = sent.current;
      if (s.mx !== p.mx || s.my !== p.my) {
        sent.current = { ...s };
        l.send({ t: "stick", mx: s.mx, my: s.my });
      }
    }, STICK_MS);
    return () => {
      window.clearInterval(timer);
      linkRef.current = null;
      l.close();
    };
  }, [code]);

  // schermo acceso mentre si gioca (se il browser lo supporta)
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    navigator.wakeLock?.request("screen").then(
      (l) => {
        if (alive) lock = l;
        else void l.release().catch(() => undefined);
      },
      () => undefined,
    );
    return () => {
      alive = false;
      void lock?.release().catch(() => undefined);
    };
  }, []);

  const pressBtn = (b: PadButton) => {
    linkRef.current?.send({ t: "btn", b });
    navigator.vibrate?.(15);
  };
  const btn = (b: PadButton, label: string, extra: CSSProperties = {}, secondary = false) => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        pressBtn(b);
      }}
      style={{ ...(secondary ? pxButtonSecondary : pxButton), ...press, fontSize: 18, padding: "12px 14px", ...extra }}
    >
      {label}
    </button>
  );

  const status =
    link !== "open" ? "Connessione persa, riprovo..." : peer ? "Collegato al gioco" : "In attesa del gioco";

  return (
    <div style={full}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 12px" }}>
        <div role="status" style={{ fontWeight: 700, fontSize: 16 }}>
          {status}
          {peer && puzzle && (
            <div style={{ fontWeight: 500, fontSize: 14, color: SOFT }}>
              Enigma aperto: usa il joystick su/giù e Usa per rispondere
            </div>
          )}
        </div>
        {btn("pause", "⏸ Pausa", { fontSize: 16, padding: "10px 14px" }, true)}
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", padding: 12, gap: 12 }}>
        <Joystick
          style={{ position: "relative", flexShrink: 0 }}
          onChange={(x, y) => {
            stick.current = { mx: x, my: y };
          }}
        />

        <div style={{ display: "grid", gap: 10, justifyItems: "end" }}>
          {btn("use", "Usa", { width: 170, height: 120, fontSize: 28 })}
          <div style={{ display: "flex", gap: 10 }}>
            {btn("back", "Indietro", {}, true)}
            {btn("turnLeft", "◀ Gira", {}, true)}
            {btn("turnRight", "Gira ▶", {}, true)}
          </div>
        </div>
      </div>
    </div>
  );
}
