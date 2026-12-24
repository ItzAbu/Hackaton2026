/**
 * Pannello enigmi dentro la scena 3D per il visore (WebXR: niente DOM), si usa col raggio del controller.
 * Da montare dentro il <Canvas>. La correttezza la decide solo il server (risultato di submit).
 */
import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ApiError, type Answer } from "../../../types/api";
import type { PuzzlePanelProps } from "../../contracts";
import { takePresses } from "../../engine/vr/vrState";
import { xrPointer, xrSession } from "../../engine/xr/xrState";
import { drawPanel, H, PANEL_H, PANEL_W, W, type PanelStatus, type Zone } from "./drawPanel";
import { ALREADY_WRONG, type PanelMemory } from "../types";
import { createKb, kbPress, type KbState } from "./vrKeyboard";
import { lanView } from "./vrLan";
import { applyEdit, createNav, getAnswer, NAV_PRESSES, navPress, pointTo, resumeNav, type NavResult, type NavState } from "./vrNav";
import { tr } from "../../text";

const PLANE_W = 1.3;
const PLANE_H = 0.867;
const BACK_W = 1.8;
const BACK_H = 1.2;

const camPos = new THREE.Vector3();
const XR_DISTANCE = 1.2;
const XR_DROP = 0.1;
const camQuat = new THREE.Quaternion();
const euler = new THREE.Euler();
const ray = new THREE.Ray();
const inverse = new THREE.Matrix4();
const panelPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const local = new THREE.Vector3();

/** Scrittura di una riga in corso. */
interface Writing {
  line: number;
  kb: KbState;
  /** riga marcata prima di iniziare, da ripristinare con Annulla */
  marked: number | null;
  /** nome del campo di rete che si scrive */
  label?: string;
  /** presente se si usa la tastiera di sistema del visore */
  input: HTMLInputElement | null;
}

/** Punto del pannello (coordinate logiche) colpito dal raggio del controller; aggiorna xrPointer.hitDist. */
function aim(panel: THREE.Object3D): { x: number; y: number } | null {
  xrPointer.hitDist = null;
  if (!xrPointer.tracked) return null;
  panel.updateWorldMatrix(true, false);
  ray.set(xrPointer.origin, xrPointer.dir).applyMatrix4(inverse.copy(panel.matrixWorld).invert());
  if (ray.direction.z >= 0 || !ray.intersectPlane(panelPlane, local)) return null;
  const u = local.x / PLANE_W + 0.5;
  const v = 0.5 - local.y / PLANE_H;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  xrPointer.hitDist = ray.origin.distanceTo(local);
  return { x: u * W, y: v * H };
}

interface Session {
  id: string;
  nav: NavState;
  status: PanelStatus | null;
  hint: string | null;
  solved: boolean;
  busy: boolean;
  hintBusy: boolean;
  changes: number;
  wrong: string[];
  openedAt: number;
  acted: boolean;
  needsCenter: boolean;
  dirty: boolean;
  /** scorrimento, zone dell'ultimo disegno, tasto puntato, scrittura */
  scroll: number;
  maxScroll: number;
  zones: Zone[];
  hover: string | null;
  writing: Writing | null;
  clock: string | undefined;
}

/** clock: tempo rimasto, in alto a destra come nel pannello 2D. */
type VrPanelProps = PuzzlePanelProps & PanelMemory & { clock?: string };

function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429 || e.code === "rate_limited") return tr("Attendi un attimo");
    if (e.code === "network_error") return tr("Problema di rete, riprova.");
    if (e.code === "session_closed") return tr("La sessione è chiusa.");
    return e.message || tr("Si è verificato un errore.");
  }
  return tr("Si è verificato un errore, riprova.");
}

function makeSession({ puzzle, loadDraft, hints, clock }: VrPanelProps): Session {
  const draft = loadDraft?.();
  return {
    id: puzzle.id, nav: resumeNav(createNav(puzzle), draft), status: null, hint: hints?.at(-1)?.hint ?? null, solved: puzzle.solved,
    busy: false, hintBusy: false, changes: draft?.changes ?? 0, wrong: draft?.wrong ?? [], openedAt: performance.now(), acted: false, needsCenter: true, dirty: true,
    scroll: 0, maxScroll: 0, zones: [], hover: null, writing: null, clock,
  };
}

export function VrPuzzlePanel(props: VrPanelProps) {
  const { puzzle } = props;
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const propsRef = useRef(props);
  const sessRef = useRef<Session | null>(null);
  const groupRef = useRef<THREE.Group>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const closedRef = useRef(false);
  const mountedRef = useRef(false);
  const [res] = useState(() => {
    const canvas = document.createElement("canvas");
    canvas.width = PANEL_W;
    canvas.height = PANEL_H;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    return { canvas, ctx: canvas.getContext("2d"), tex };
  });

  const texRef = useRef(res.tex);
  useEffect(() => { propsRef.current = props; }, [props]);
  useEffect(() => () => res.tex.dispose(), [res]);

  // telemetria di apertura e chiusura (come il pannello 2D)
  const pid = puzzle.id;
  useEffect(() => {
    mountedRef.current = true;
    closedRef.current = false;
    propsRef.current.track("puzzle_open", undefined, { puzzleId: pid });
    return () => {
      mountedRef.current = false;
      setTimeout(() => {
        if (mountedRef.current || closedRef.current) return;
        closedRef.current = true;
        propsRef.current.track("puzzle_close", undefined, { puzzleId: pid });
      }, 0);
    };
  }, [pid]);

  const close = () => {
    if (!closedRef.current) {
      closedRef.current = true;
      propsRef.current.track("puzzle_close", undefined, { puzzleId: pid });
    }
    propsRef.current.onClose();
  };

  /** Bozza da ritrovare riaprendo, qui o nel pannello 2D. */
  const keep = (s: Session) => {
    const { kind, selected, order, text, pairs, lines, marked, edited, links, mounted, config } = s.nav;
    propsRef.current.saveDraft?.({ selected, order, text, pairs, lines, marked, edited, ...(kind === "network" && { links, mounted, config }), answer: getAnswer(s.nav), changes: s.changes, wrong: s.wrong });
  };

  const doSubmit = async (s: Session, a: Answer) => {
    const p = propsRef.current;
    if ("optionId" in a && s.wrong.includes(a.optionId)) {
      s.status = { kind: "err", text: tr(ALREADY_WRONG) };
      s.dirty = true;
      return;
    }
    s.busy = true;
    s.status = { kind: "info", text: tr("Invio...") };
    s.dirty = true;
    if (s.changes > 0) {
      p.track("answer_change", { changes: s.changes }, { puzzleId: pid });
      s.changes = 0;
      keep(s);
    }
    try {
      const r = await p.submit(a);
      p.track("answer_submit", {
        attempt: r.attempts,
        msSinceOpen: Math.round(performance.now() - s.openedAt),
        correct: r.correct,
      }, { puzzleId: pid });
      if (r.correct) {
        s.solved = true;
        s.status = { kind: "ok", text: tr("Giusto!") };
      } else {
        if ("optionId" in a) {
          s.wrong = [...s.wrong, a.optionId];
          keep(s);
        }
        s.status = { kind: "err", text: tr("Non è giusto, riprova") };
      }
    } catch (e) {
      s.status = { kind: "err", text: errorText(e) };
    } finally {
      s.busy = false;
      s.dirty = true;
    }
  };

  /** Prima azione dopo l'apertura (come il pannello 2D). */
  const markAction = (s: Session) => {
    if (s.acted || s.solved) return;
    s.acted = true;
    propsRef.current.track("first_action", { msSinceOpen: Math.round(performance.now() - s.openedAt) }, { puzzleId: pid });
  };

  const doHint = async (s: Session) => {
    const p = propsRef.current;
    if (s.hintBusy) return;
    markAction(s);
    s.hintBusy = true;
    try {
      const r = await p.requestHint();
      s.hint = r.hint;
      p.track("hint_request", { hintNumber: r.hintNumber }, { puzzleId: pid });
    } catch (e) {
      s.status = { kind: "err", text: errorText(e) };
    } finally {
      s.hintBusy = false;
      s.dirty = true;
    }
  };

  const applyWrite = (s: Session, line: number, text: string) => {
    s.nav = applyEdit(s.nav, line, text);
    markAction(s);
    s.changes += 1;
    keep(s);
    if (s.status?.kind === "err") s.status = null;
    s.dirty = true;
  };

  const endWrite = (s: Session, ok: boolean) => {
    const w = s.writing;
    if (!w) return;
    s.writing = null; // prima di remove(): il blur che ne segue non deve confermare
    w.input?.remove();
    if (ok) applyWrite(s, w.line, w.kb.text);
    else s.nav = { ...s.nav, marked: w.marked };
    s.dirty = true;
  };

  const startWrite = (s: Session, { line, text, label, inputMode }: NonNullable<NavResult["edit"]>, marked: number | null) => {
    const w: Writing = { line, kb: createKb(text), marked, label, input: null };
    s.writing = w;
    s.hover = null;
    s.dirty = true;
    if (!xrSession()?.isSystemKeyboardSupported) return;
    const input = document.createElement("input");
    input.type = "text";
    if (inputMode) input.inputMode = inputMode;
    input.value = text;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("aria-label", label ?? tr("Riga {0}", line));
    // nascosto ma non display:none, altrimenti non prende il focus
    input.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
    const sync = () => {
      w.kb = { ...w.kb, text: input.value, caret: input.selectionStart ?? input.value.length };
      s.dirty = true;
    };
    input.addEventListener("input", sync);
    input.addEventListener("keyup", sync);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") endWrite(s, true); });
    input.addEventListener("blur", () => { if (s.writing === w && w.input === input) endWrite(s, true); });
    document.body.appendChild(input);
    try {
      input.focus();
      if (document.activeElement !== input) throw new Error("focus negato");
      input.setSelectionRange(text.length, text.length);
      w.input = inputRef.current = input;
    } catch {
      input.remove(); // resta la tastiera disegnata
    }
  };

  // smontaggio: via l'input nascosto e il raggio
  useEffect(() => () => {
    inputRef.current?.remove();
    xrPointer.hitDist = null;
  }, []);

  /** Effetti comuni di una pressione; true se il pannello si è chiuso. */
  const applyNav = (s: Session, r: NavResult): boolean => {
    const marked = s.nav.marked;
    if (r.state.reading !== s.nav.reading) s.scroll = 0;
    const lan = r.state.lan;
    if (lan && lan.page !== s.nav.lan?.page) {
      // pagina nuova: la voce col cursore deve essere in vista, i messaggi di quella vecchia spariscono
      s.scroll = Math.max(0, Math.floor(r.state.cursor / lanView(r.state).cols) - 3);
      if (s.status?.kind === "err") s.status = null;
    } else if (lan?.all && lan.all !== s.nav.lan?.all) s.scroll = r.state.cursor; // gli esiti stanno sotto il pulsante
    s.nav = r.state;
    s.dirty = true;
    if (r.changed) {
      markAction(s);
      s.changes += 1;
      keep(s);
      if (s.status?.kind === "err") s.status = null;
    }
    if (r.effect === "close") { close(); return true; }
    if (r.effect === "edit" && r.edit) startWrite(s, r.edit, marked);
    else if (r.effect === "hint") void doHint(s);
    else if (r.effect === "submit" && !s.busy) {
      const a = getAnswer(s.nav);
      if (a) void doSubmit(s, a);
      else { s.status = { kind: "err", text: s.nav.kind === "network" ? tr("Prima posa qualcosa sulla parete") : tr("Completa la risposta prima di inviare") }; }
    }
    return false;
  };

  /** Pannello fisso nel mondo, raggio del controller e pressioni. */
  const xrFrame = (s: Session, panel: THREE.Group) => {
    if (s.needsCenter) {
      s.needsCenter = false;
      camera.getWorldPosition(camPos);
      const yaw = euler.setFromQuaternion(camera.getWorldQuaternion(camQuat), "YXZ").y;
      panel.position.set(camPos.x - Math.sin(yaw) * XR_DISTANCE, camPos.y - XR_DROP, camPos.z - Math.cos(yaw) * XR_DISTANCE);
      panel.rotation.set(0, yaw, 0);
    }
    const at = aim(panel);
    const z = at ? s.zones.find((q) => at.x >= q.x && at.x <= q.x + q.w && at.y >= q.y && at.y <= q.y + q.h) : undefined;

    // il cursore (o il tasto evidenziato) segue il raggio
    if (s.writing) {
      const hover = z?.key ?? null;
      if (hover !== s.hover) { s.hover = hover; s.dirty = true; }
    } else if (z && !s.solved) {
      const r = pointTo(s.nav, z.cursor, z.col);
      if (r.state !== s.nav) applyNav(s, r);
    }

    for (const p of takePresses((x) => NAV_PRESSES.includes(x))) {
      const w = s.writing;
      if (w) {
        if (p === "back") endWrite(s, false);
        else if (p === "use" && w.input) {
          // a tastiera di sistema aperta il visore trattiene il grilletto: se arriva qui non si è aperta, si passa ai tasti disegnati
          const input = w.input;
          w.input = null; // prima di remove(): il blur non deve confermare
          input.remove();
          s.dirty = true;
          return;
        } else if (p === "use" && z?.key) {
          if (z.key === "done" || z.key === "cancel") endWrite(s, z.key === "done");
          else { w.kb = kbPress(w.kb, z.key); s.dirty = true; }
          return; // le zone cambiano solo al prossimo disegno
        }
      } else if (p === "up" || p === "down") {
        const scroll = Math.max(0, Math.min(s.maxScroll, s.scroll + (p === "up" ? -1 : 1)));
        if (scroll !== s.scroll) { s.scroll = scroll; s.dirty = true; }
      } else if (p === "back") {
        if (applyNav(s, navPress(s.nav, p))) return;
      } else if (p === "use" && at) {
        if (s.nav.reading) applyNav(s, navPress(s.nav, p));
        else if (s.solved) { close(); return; }
        else if (z) {
          // una voce presa si lascia se si preme fuori dall'elenco (Invia, aiuto, Leggi tutto)
          if (s.nav.grabbed && (z.cursor < 0 || z.cursor >= s.nav.ids.length)) s.nav = { ...s.nav, grabbed: false };
          applyNav(s, pointTo(s.nav, z.cursor, z.col));
          applyNav(s, navPress(s.nav, p));
          return;
        }
      }
    }
  };

  const draw = (s: Session) => {
    if (!s.dirty || !res.ctx) return;
    s.dirty = false;
    const w = s.writing;
    const layout = drawPanel(res.ctx, {
      puzzle, nav: s.nav, status: s.status, hint: s.hint, solved: s.solved, clock: s.clock,
      scroll: s.scroll,
      keyboard: w ? { ...w.kb, hover: s.hover, system: w.input !== null, label: w.label } : undefined,
    });
    s.zones = layout.zones;
    s.maxScroll = layout.maxScroll;
    s.scroll = Math.min(s.scroll, layout.maxScroll);
    texRef.current.needsUpdate = true;
  };

  useFrame(() => {
    let s = sessRef.current;
    if (!s || s.id !== puzzle.id) s = sessRef.current = makeSession(props);
    // riletto dal server: la conferma della risposta si era persa
    if (puzzle.solved && (!s.solved || s.status?.kind === "err")) {
      s.solved = true;
      s.status = { kind: "ok", text: tr("Giusto!") };
      s.dirty = true;
    }
    const { clock } = propsRef.current;
    if (clock !== s.clock) { s.clock = clock; s.dirty = true; }
    const mesh = groupRef.current;

    if (mesh) xrFrame(s, mesh);
    draw(s);
  });

  return (
    <group ref={groupRef} frustumCulled={false}>
      <mesh position={[0, 0, -0.01]} renderOrder={999} frustumCulled={false}>
        <planeGeometry args={[BACK_W, BACK_H]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.55} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh renderOrder={1000} frustumCulled={false}>
        <planeGeometry args={[PLANE_W, PLANE_H]} />
        {/* trasparente (opacità piena) per essere ordinato DOPO lo sfondo scuro: three disegna prima gli opachi, poi i trasparenti per renderOrder */}
        <meshBasicMaterial map={res.tex} transparent opacity={1} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
