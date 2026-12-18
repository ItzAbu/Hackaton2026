/**
 * Pannello enigmi dentro la scena 3D per la modalità VR (vista stereo: niente DOM).
 * Da montare dentro il <Canvas>. La correttezza la decide solo il server (risultato di submit).
 */
import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ApiError, type Answer } from "../../../types/api";
import type { PuzzlePanelProps } from "../../contracts";
import { setVr, takePresses } from "../../engine/vr/vrState";
import { drawPanel, PANEL_H, PANEL_W, type PanelStatus } from "./drawPanel";
import { applyEdit, createNav, getAnswer, NAV_PRESSES, navPress, type NavState } from "./vrNav";

export type VrPuzzlePanelProps = PuzzlePanelProps & {
  onNeedsFlat?: () => void;
  /** code-fix: Usa su una riga (line 1-based): chiedere il testo sul joystick */
  onEditRequest?: (line: number, text: string) => void;
  /** code-fix: testo scritto sul joystick; si applica quando seq cambia */
  editResult?: { line: number; text: string; seq: number };
};

const DISTANCE = 0.9;
const PLANE_W = 1.3;
const PLANE_H = 0.867;
const BACK_W = 1.8;
const BACK_H = 1.2;
const RECENTER_COS = Math.cos((40 * Math.PI) / 180);

const camPos = new THREE.Vector3();
const camDir = new THREE.Vector3();
const toPanel = new THREE.Vector3();

interface Session {
  id: string;
  nav: NavState;
  status: PanelStatus | null;
  hint: string | null;
  solved: boolean;
  busy: boolean;
  hintBusy: boolean;
  changes: number;
  openedAt: number;
  needsCenter: boolean;
  dirty: boolean;
}

function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429 || e.code === "rate_limited") return "Attendi un attimo";
    if (e.code === "network_error") return "Problema di rete, riprova.";
    if (e.code === "session_closed") return "La sessione è chiusa.";
    return e.message || "Si è verificato un errore.";
  }
  return "Si è verificato un errore, riprova.";
}

function makeSession(puzzle: PuzzlePanelProps["puzzle"]): Session {
  return {
    id: puzzle.id, nav: createNav(puzzle), status: null, hint: null, solved: puzzle.solved,
    busy: false, hintBusy: false, changes: 0, openedAt: performance.now(), needsCenter: true, dirty: true,
  };
}

export function VrPuzzlePanel(props: VrPuzzlePanelProps) {
  const { puzzle } = props;
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const propsRef = useRef(props);
  const sessRef = useRef<Session | null>(null);
  const groupRef = useRef<THREE.Group>(null);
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
  const editSeqRef = useRef(props.editResult?.seq ?? 0);
  useEffect(() => { propsRef.current = props; }, [props]);
  useEffect(() => () => res.tex.dispose(), [res]);

  // il motore alza la risoluzione mentre il pannello è aperto
  useEffect(() => {
    setVr({ panelOpen: true });
    return () => setVr({ panelOpen: false });
  }, []);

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

  const doSubmit = async (s: Session, a: Answer) => {
    const p = propsRef.current;
    s.busy = true;
    s.status = { kind: "info", text: "Invio..." };
    s.dirty = true;
    if (s.changes > 0) {
      p.track("answer_change", { changes: s.changes }, { puzzleId: pid });
      s.changes = 0;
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
        s.status = { kind: "ok", text: "Giusto!" };
      } else {
        s.status = { kind: "err", text: "Non è giusto, riprova" };
      }
    } catch (e) {
      s.status = { kind: "err", text: errorText(e) };
    } finally {
      s.busy = false;
      s.dirty = true;
    }
  };

  const doHint = async (s: Session) => {
    const p = propsRef.current;
    if (s.hintBusy) return;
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

  useFrame(() => {
    let s = sessRef.current;
    if (!s || s.id !== puzzle.id) s = sessRef.current = makeSession(puzzle);
    const mesh = groupRef.current;

    const er = propsRef.current.editResult;
    if (er && er.seq !== editSeqRef.current) {
      editSeqRef.current = er.seq;
      s.nav = applyEdit(s.nav, er.line, er.text);
      s.changes += 1;
      if (s.status?.kind === "err") s.status = null;
      s.dirty = true;
    }

    for (const p of takePresses((x) => NAV_PRESSES.includes(x))) {
      if (s.solved && p !== "back") continue;
      const r = navPress(s.nav, p);
      s.nav = r.state;
      s.dirty = true;
      if (r.changed) {
        s.changes += 1;
        if (s.status?.kind === "err") s.status = null;
      }
      if (r.effect === "close") { close(); return; }
      if (r.effect === "edit" && r.edit) propsRef.current.onEditRequest?.(r.edit.line, r.edit.text);
      else if (r.effect === "flat") propsRef.current.onNeedsFlat?.();
      else if (r.effect === "hint") void doHint(s);
      else if (r.effect === "submit" && !s.busy) {
        const a = getAnswer(s.nav);
        if (a) void doSubmit(s, a);
        else { s.status = { kind: "err", text: "Completa la risposta prima di inviare" }; }
      }
    }

    if (mesh) {
      camera.getWorldPosition(camPos);
      camera.getWorldDirection(camDir);
      let recenter = s.needsCenter;
      if (!recenter) {
        toPanel.copy(mesh.position).sub(camPos);
        const d = toPanel.length();
        recenter = d < 0.01 || toPanel.divideScalar(d).dot(camDir) < RECENTER_COS || Math.abs(d - DISTANCE) > 0.5;
      }
      if (recenter) {
        s.needsCenter = false;
        mesh.position.copy(camPos).addScaledVector(camDir, DISTANCE);
        camera.getWorldQuaternion(mesh.quaternion);
      }
    }

    if (s.dirty && res.ctx) {
      s.dirty = false;
      drawPanel(res.ctx, { puzzle, nav: s.nav, status: s.status, hint: s.hint, solved: s.solved });
      texRef.current.needsUpdate = true;
    }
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
