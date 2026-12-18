import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { connectPad, type PadLink, type PadLinkStatus } from "../../services/padLink";
import { MAX_TEXT, isPadCode, type PadButton, type PadMsg } from "../../services/padProtocol";
import { Joystick } from "../Joystick";
import { INK, PAPER, SANS, SOFT, pxButton, pxButtonSecondary } from "../pixelStyle";

/** Il joystick invia al massimo 30 volte al secondo, e solo se lo stato è cambiato. */
const STICK_MS = 33;
const NO_STICK = { mx: 0, my: 0 };

const press: CSSProperties = { touchAction: "none", userSelect: "none", WebkitTouchCallout: "none", borderRadius: 0 };

const full: CSSProperties = {
  position: "fixed", inset: 0, background: "#0f172a", color: PAPER, fontFamily: SANS,
  display: "flex", flexDirection: "column", overflow: "hidden",
};

/** Richiesta di correggere una riga dal gioco; `id` cambia a ogni richiesta così il pannello si ricarica. */
interface EditReq {
  line: number;
  text: string;
  id: number;
}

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

/** Pannello di correggi-riga: il testo è già lì, il focus apre la tastiera del telefono. */
function EditPanel({
  line, initial, onConfirm, onCancel,
}: {
  line: number;
  initial: string;
  onConfirm: (text: string) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(v);
      }}
      style={{ display: "grid", gap: 10, padding: 12, background: "#1e293b", borderBottom: `3px solid ${PAPER}` }}
    >
      <h2 style={{ margin: 0, fontSize: 16 }}>Correggi la riga {line + 1}</h2>
      <input
        ref={input}
        value={v}
        maxLength={MAX_TEXT}
        onChange={(e) => setV(e.target.value.slice(0, MAX_TEXT))}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label={`Testo della riga ${line + 1}`}
        style={{
          width: "100%", boxSizing: "border-box", fontFamily: "ui-monospace, Consolas, monospace", fontSize: 16,
          padding: "10px 12px", background: INK, color: PAPER, border: `3px solid ${PAPER}`, borderRadius: 0,
        }}
      />
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button type="button" onClick={onCancel} style={{ ...pxButtonSecondary, ...press, fontSize: 16, padding: "10px 14px" }}>
          Annulla
        </button>
        <button type="submit" style={{ ...pxButton, ...press, fontSize: 16, padding: "10px 14px" }}>
          Conferma
        </button>
      </div>
    </form>
  );
}

function PadConnected({ code }: { code: string }) {
  const [link, setLink] = useState<PadLinkStatus>("connecting");
  const [peer, setPeer] = useState(false);
  const [puzzle, setPuzzle] = useState(false);
  const [edit, setEdit] = useState<EditReq | null>(null);
  const linkRef = useRef<PadLink | null>(null);
  const stick = useRef({ mx: 0, my: 0 });
  const sent = useRef({ mx: 0, my: 0 });
  /** mentre la tastiera è aperta joystick e bottoni non inviano nulla */
  const editing = useRef(false);
  const editId = useRef(0);
  /** modalità VR finita (messaggio "bye"): collegamento chiuso, nessuna riconnessione, niente più peer */
  const [ended, setEnded] = useState(false);
  const endedRef = useRef(false);
  /** tasto "Esci dalla VR" tenuto premuto: il timer manda il comando dopo 1 s */
  const [holding, setHolding] = useState(false);
  const holdTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const l = connectPad(
      code,
      "pad",
      (m: PadMsg) => {
        if (endedRef.current) return;
        if (m.t === "bye") {
          endedRef.current = true;
          setEnded(true);
          linkRef.current?.close();
          return;
        }
        if (m.t === "peer") setPeer(m.connected);
        else if (m.t === "state") setPuzzle(m.puzzle);
        else if (m.t === "edit") {
          editing.current = true;
          setEdit({ line: m.line, text: m.text, id: ++editId.current });
        }
      },
      (s) => {
        setLink(s);
        if (s !== "open") setPeer(false);
      },
    );
    linkRef.current = l;
    // invio del joystick: al massimo ogni STICK_MS e solo se cambia
    const timer = window.setInterval(() => {
      const s = editing.current ? NO_STICK : stick.current;
      const p = sent.current;
      if (s.mx !== p.mx || s.my !== p.my) {
        sent.current = { ...s };
        l.send({ t: "stick", mx: s.mx, my: s.my });
      }
    }, STICK_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(holdTimer.current);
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
    if (editing.current) return;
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

  const closeEdit = () => {
    editing.current = false;
    stick.current = NO_STICK;
    setEdit(null);
  };

  const confirmEdit = (line: number, text: string) => {
    linkRef.current?.send({ t: "text", line, text: text.slice(0, MAX_TEXT) });
    closeEdit();
  };

  // esci dalla VR: serve tenere premuto 1 s, rilasciando prima annulla
  const holdStart = (e: ReactPointerEvent) => {
    e.preventDefault();
    if (holdTimer.current !== undefined || endedRef.current) return;
    setHolding(true);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = undefined;
      linkRef.current?.send({ t: "btn", b: "exitVr" });
      navigator.vibrate?.(40);
    }, 1000);
  };
  const holdCancel = () => {
    if (holdTimer.current !== undefined) window.clearTimeout(holdTimer.current);
    holdTimer.current = undefined;
    setHolding(false);
  };

  const status =
    link !== "open" ? "Connessione persa, riprovo..." : peer ? "Collegato al gioco" : "In attesa del gioco";

  if (ended) {
    return (
      <div style={{ ...full, alignItems: "center", justifyContent: "center", padding: 16, textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Modalità VR terminata. Puoi chiudere questa pagina.</p>
      </div>
    );
  }

  return (
    <div style={full}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <button
            type="button"
            onPointerDown={holdStart}
            onPointerUp={holdCancel}
            onPointerLeave={holdCancel}
            onPointerCancel={holdCancel}
            onContextMenu={(e) => e.preventDefault()}
            style={{ ...pxButtonSecondary, ...press, position: "relative", overflow: "hidden", flexShrink: 0, fontSize: 14, padding: "10px 12px", whiteSpace: "nowrap" }}
          >
            <span
              aria-hidden
              style={{
                position: "absolute", left: 0, top: 0, bottom: 0, pointerEvents: "none",
                width: holding ? "100%" : "0%",
                background: "rgba(245, 158, 11, 0.6)",
                transition: holding ? "width 1s linear" : "none",
              }}
            />
            <span style={{ position: "relative" }}>Esci dalla VR</span>
          </button>
          <div role="status" style={{ fontWeight: 700, fontSize: 16 }}>
            {status}
            {peer && puzzle && (
              <div style={{ fontWeight: 500, fontSize: 14, color: SOFT }}>
                Enigma aperto: usa il joystick su/giù e Usa per rispondere
              </div>
            )}
          </div>
        </div>
        {btn("pause", "⏸ Pausa", { fontSize: 16, padding: "10px 14px" }, true)}
      </div>

      {edit && (
        <EditPanel
          key={edit.id}
          line={edit.line}
          initial={edit.text}
          onConfirm={(text) => confirmEdit(edit.line, text)}
          onCancel={closeEdit}
        />
      )}

      <div
        style={{
          flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", padding: 12, gap: 12,
          pointerEvents: edit ? "none" : undefined, opacity: edit ? 0.4 : 1,
        }}
      >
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
