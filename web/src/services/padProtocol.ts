/**
 * Messaggi tra il telefono nel visore ("game") e il telefono-joystick ("pad"), inoltrati dal relay
 * WebSocket `/api/pad?code=XXXX&role=game|pad`. Nessun dato personale, nulla viene salvato.
 */
export type PadRole = "game" | "pad";
export type PadButton = "use" | "back" | "turnLeft" | "turnRight" | "pause" | "exitVr";

export type PadMsg =
  /** pad → game: stato del joystick (-1..1, y avanti), solo quando cambia */
  | { t: "stick"; mx: number; my: number }
  /** pad → game: pressione di un tasto */
  | { t: "btn"; b: PadButton }
  /** game → pad: stato del gioco da mostrare sul joystick */
  | { t: "state"; vr: boolean; puzzle: boolean; paused: boolean }
  /** game → pad: apri la tastiera per correggere la riga `line` (0-based, come nel pannello 2D) partendo da `text` */
  | { t: "edit"; line: number; text: string }
  /** pad → game: testo confermato per la riga `line` */
  | { t: "text"; line: number; text: string }
  /** game → pad: la modalità VR è finita, il joystick si scollega e non riprova */
  | { t: "bye" }
  /** relay → entrambi: l'altro lato si è collegato o scollegato */
  | { t: "peer"; connected: boolean }
  /** battito, ogni 5 s */
  | { t: "ping" };

/** lunghezza massima del testo di una riga: il messaggio intero resta sotto i 256 byte del relay (caratteri ASCII) */
export const MAX_TEXT = 200;
const BUTTONS: PadButton[] = ["use", "back", "turnLeft", "turnRight", "pause", "exitVr"];
const clamp1 = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : null);

/** Valida un messaggio ricevuto: restituisce null se non è nel formato atteso (mai fidarsi dell'altro lato). */
export function parsePadMsg(raw: unknown): PadMsg | null {
  let m: unknown = raw;
  if (typeof raw === "string") {
    if (raw.length > 256) return null;
    try {
      m = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!m || typeof m !== "object") return null;
  const o = m as Record<string, unknown>;
  switch (o.t) {
    case "stick": {
      const mx = clamp1(o.mx);
      const my = clamp1(o.my);
      return mx === null || my === null ? null : { t: "stick", mx, my };
    }
    case "btn":
      return BUTTONS.includes(o.b as PadButton) ? { t: "btn", b: o.b as PadButton } : null;
    case "state":
      return typeof o.vr === "boolean" && typeof o.puzzle === "boolean" && typeof o.paused === "boolean"
        ? { t: "state", vr: o.vr, puzzle: o.puzzle, paused: o.paused }
        : null;
    case "edit":
    case "text": {
      const line = o.line;
      const text = o.text;
      if (typeof line !== "number" || !Number.isInteger(line) || line < 0 || line > 999) return null;
      if (typeof text !== "string" || text.length > MAX_TEXT) return null;
      return { t: o.t, line, text };
    }
    case "peer":
      return typeof o.connected === "boolean" ? { t: "peer", connected: o.connected } : null;
    case "ping":
      return { t: "ping" };
    case "bye":
      return { t: "bye" };
    default:
      return null;
  }
}

/** Codice di abbinamento: esattamente 4 cifre. */
export function isPadCode(s: string): boolean {
  return /^\d{4}$/.test(s);
}
