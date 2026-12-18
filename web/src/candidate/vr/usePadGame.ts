import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { connectPad, type PadLink } from "../../services/padLink";
import { MAX_TEXT, type PadMsg } from "../../services/padProtocol";
import { onVrChange, padStick, pushPress, setVr, vrState, type PadPress } from "../../game/engine/vr/vrState";

/** Codice casuale di 4 cifre per abbinare il telefono-joystick. */
export function newPadCode(): string {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 10000).padStart(4, "0");
}

/** Stato VR letto da vrState; la schermata si ridisegna quando cambia. */
export function useVrState(): { active: boolean; padConnected: boolean } {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => onVrChange(bump), []);
  return { active: vrState.active, padConnected: vrState.padConnected };
}

export interface PadGameOptions {
  /** null finché il giocatore non apre la modalità VR */
  code: string | null;
  paused: boolean;
  puzzle: boolean;
  /** apre la pausa (stessa funzione del tasto Tab) */
  onPause: () => void;
  /** il joystick è caduto mentre la VR è attiva: la pausa si apre con l'avviso */
  onPadLost: () => void;
  /** il telefono-joystick preme "Esci dalla VR" (anche se la VR non è attiva) */
  onExitVr: () => void;
}

type Dir = "up" | "down" | "left" | "right";
/** Soglia di scatto e isteresi per i tasti direzionali dal joystick. */
const TRIGGER = 0.6;
const RELEASE = 0.3;

/** Testo corretto dal telefono-joystick: `seq` cresce a ogni nuova conferma, così la stessa riga si può correggere più volte. */
export interface PadEditResult {
  line: number;
  text: string;
  seq: number;
}

export interface PadGame {
  peer: boolean;
  /** manda al telefono-joystick la richiesta di correggere la riga `line` partendo da `text` */
  requestEdit: (line: number, text: string) => void;
  /** ultimo testo confermato dal telefono-joystick, null finché non ce n'è uno */
  editResult: PadEditResult | null;
  /** fine della VR: manda "bye" al telefono-joystick e chiude il collegamento (non riprova) */
  disconnect: () => void;
}

/**
 * Collegamento del gioco al telefono-joystick. Vive per tutta la partita una volta creato il codice.
 * La levetta finisce in padStick (solo in VR, separata dal joystick a schermo), i tasti in vrState come pressioni.
 */
export function usePadGame(o: PadGameOptions): PadGame {
  const [peer, setPeer] = useState(false);
  const [editResult, setEditResult] = useState<PadEditResult | null>(null);
  const vr = useVrState().active;
  const opts = useRef(o);
  const linkRef = useRef<PadLink | null>(null);
  const armed = useRef<Record<Dir, boolean>>({ up: false, down: false, left: false, right: false });

  useEffect(() => {
    opts.current = o;
  });

  // solo nel passaggio VR attiva -> spenta: la levetta remota si azzera (touchInput appartiene ai comandi a schermo, qui non si tocca)
  useEffect(() => {
    let was = vrState.active;
    return onVrChange(() => {
      if (was && !vrState.active) {
        padStick.mx = 0;
        padStick.my = 0;
      }
      was = vrState.active;
    });
  }, []);

  // collegamento: una volta per codice
  useEffect(() => {
    if (!o.code) return;
    const link = connectPad(
      o.code,
      "game",
      (m: PadMsg) => {
        const cur = opts.current;
        if (m.t === "peer") {
          setPeer(m.connected);
          setVr({ padConnected: m.connected });
          if (!m.connected && vrState.active) cur.onPadLost();
          return;
        }
        if (m.t === "stick") {
          if (!vrState.active) return;
          padStick.mx = m.mx;
          padStick.my = m.my;
          const a = armed.current;
          const axes: [Dir, number][] = [["up", m.my], ["down", -m.my], ["right", m.mx], ["left", -m.mx]];
          for (const [d, v] of axes) {
            if (v > TRIGGER) {
              if (!a[d]) {
                a[d] = true;
                pushPress(d);
              }
            } else if (v < RELEASE) {
              a[d] = false;
            }
          }
          return;
        }
        if (m.t === "text") {
          setEditResult((prev) => ({ line: m.line, text: m.text, seq: (prev?.seq ?? 0) + 1 }));
          return;
        }
        if (m.t === "btn") {
          if (m.b === "pause") {
            cur.onPause();
            return;
          }
          if (m.b === "exitVr") {
            cur.onExitVr();
            return;
          }
          if (vrState.active) pushPress(m.b as PadPress);
        }
      },
      () => undefined,
    );
    linkRef.current = link;
    return () => {
      linkRef.current = null;
      link.close();
    };
  }, [o.code]);

  // il telefono-joystick mostra lo stato del gioco
  useEffect(() => {
    linkRef.current?.send({ t: "state", vr, puzzle: o.puzzle, paused: o.paused });
  }, [vr, o.puzzle, o.paused, peer, o.code]);

  const requestEdit = useCallback((line: number, text: string) => {
    linkRef.current?.send({ t: "edit", line, text: text.slice(0, MAX_TEXT) });
  }, []);

  // il link si chiude qui e non si riapre: il codice viene azzerato dalla schermata (padCode null)
  const disconnect = useCallback(() => {
    const link = linkRef.current;
    linkRef.current = null;
    armed.current = { up: false, down: false, left: false, right: false };
    setPeer(false);
    if (!link) return;
    link.send({ t: "bye" });
    link.close();
  }, []);

  return { peer, requestEdit, editResult, disconnect };
}
