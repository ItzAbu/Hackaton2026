import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Quaternion, Raycaster, Vector2, Vector3, type Camera, type Group, type Object3D } from "three";
import type { Box } from "./layouts";
import { getBinds, onBindsChange } from "./keybinds";
import { setActiveCanvas } from "./pointerLock";
import { getSettings, onSettingsChange } from "./settings";
import { PORTAL_ID, PORTAL_W } from "./Portal";
import { touchInput } from "./touchInput";
import { padStick, takePresses, vrState } from "./vr/vrState";
import { gyroQuat } from "./vr/gyro";

const SPEED = 3; // m/s
const TURN = (30 * Math.PI) / 180; // giro a scatti col secondo telefono
const UP = new Vector3(0, 1, 0);
const EYE = 1.6;
const RADIUS = 0.3;
const REACH = 2.5;
const SENS = 0.0022;
const PITCH_MAX = (80 * Math.PI) / 180;
const POS_EVERY_MS = 500;


export interface PlayerProps {
  width: number;
  depth: number;
  boxes: Box[];
  paused: boolean;
  /** gruppo con prop e mobili: i raggi del mirino colpiscono solo questi */
  occluders: RefObject<Group | null>;
  /** cambia quando cambia stanza: riporta il giocatore all'inizio */
  resetKey: string;
  onPropClick: (id: string) => void;
  /** porta aperta: posizione e rotazione della porta (altrimenti null) */
  portal: { x: number; z: number; rotY: number } | null;
  /** il giocatore entra nel portale (camminando o con il clic) */
  onPortal: () => void;
  onPosition?: (x: number, z: number) => void;
  onLockChange?: (locked: boolean) => void;
  onHover: (id: string | null) => void;
  onMoving: (moving: boolean) => void;
}

function useLatest<T>(v: T) {
  const r = useRef(v);
  useEffect(() => {
    r.current = v;
  });
  return r;
}

function blocked(x: number, z: number, boxes: Box[]) {
  for (const b of boxes) {
    if (x > b.minX - RADIUS && x < b.maxX + RADIUS && z > b.minZ - RADIUS && z < b.maxZ + RADIUS) return true;
  }
  return false;
}

function findPropId(o: Object3D | null): string | null {
  for (let n: Object3D | null = o; n; n = n.parent) {
    const id = (n.userData as { propId?: string }).propId;
    if (id) return id;
  }
  return null;
}

/** Oggetto (prop o portale) colpito dal raggio che parte da ndc: null se nulla. */
function pickId(root: Group, ray: Raycaster, ndc: Vector2, camera: Camera): string | null {
  camera.updateMatrixWorld();
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(root.children, true)[0];
  if (!hit) return null;
  return (hit.object.userData as { portal?: boolean }).portal ? PORTAL_ID : findPropId(hit.object);
}

/** Prima persona: pointer lock, WASD/frecce, collisioni e mirino. Tasti e mouse servono solo a muovere la camera. */
export function Player(props: PlayerProps) {
  const { width, depth, resetKey, paused } = props;
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);
  const latest = useLatest(props);
  const ray = useMemo(() => {
    const r = new Raycaster();
    r.far = REACH;
    return r;
  }, []);
  const centre = useMemo(() => new Vector2(0, 0), []);
  const ndc = useMemo(() => new Vector2(), []);
  const vrTmp = useMemo(() => ({ yawQ: new Quaternion(), fwd: new Vector3() }), []);
  const st = useRef({
    yaw: 0, pitch: 0, x: 0, z: 0, locked: false, moving: false, touchOn: false,
    vrOn: false, vrYaw: 0, vrCal: false, vrLastYaw: 0, // VR: giro extra attorno a Y (secondo telefono) sopra al giroscopio

    hover: null as string | null, tPos: 0, tRay: 0, lastPos: 0,
    keys: new Set<string>(),
    binds: getBinds(),
    sens: getSettings().sensitivity,
  });

  // posizione iniziale: vicino alla parete opposta alla porta (sud), sguardo verso la porta (nord, -z)
  useEffect(() => {
    const s = st.current;
    s.x = 0;
    s.z = depth / 2 - 1.2;
    s.yaw = 0;
    s.pitch = 0;
    s.vrYaw = 0;
    const camera = get().camera;
    camera.rotation.order = "YXZ";
    camera.position.set(s.x, EYE, s.z);
    camera.rotation.set(0, 0, 0);
    s.lastPos = performance.now();
    latest.current.onPosition?.(s.x, s.z);
  }, [get, depth, width, resetKey, latest]);

  useEffect(() => {
    const el = gl.domElement;
    const s = st.current;
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

    const offBinds = onBindsChange(() => {
      s.binds = getBinds();
      s.keys.clear();
    });
    s.sens = getSettings().sensitivity;
    const offSettings = onSettingsChange(() => {
      s.sens = getSettings().sensitivity;
    });
    const isMoveKey =(code: string) => {
      const b = s.binds;
      return [b.forward, b.back, b.left, b.right].some((l) => l.includes(code));
    };
    const onLock = () => {
      const l = document.pointerLockElement === el;
      s.locked = l;
      if (!l) s.keys.clear();
      latest.current.onLockChange?.(l);
    };
    const onMove = (e: MouseEvent) => {
      if (!s.locked || latest.current.paused) return;
      const k = SENS * s.sens;
      s.yaw -= e.movementX * k;
      s.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, s.pitch - e.movementY * k));
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0 || latest.current.paused) return;
      if (touchInput.active || vrState.active) return; // a tocco o in VR niente pointer lock: ci pensano tap, bottone "Usa" o il secondo telefono
      if (document.pointerLockElement !== el) {
        try {
          void Promise.resolve(el.requestPointerLock()).catch(() => {});
        } catch {
          /* il browser può rifiutare subito dopo Esc: basta un secondo clic */
        }
        return;
      }
      if (s.hover === PORTAL_ID) latest.current.onPortal();
      else if (s.hover) latest.current.onPropClick(s.hover);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (latest.current.paused || isField(e.target) || !isMoveKey(e.code)) return;
      e.preventDefault();
      s.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      s.keys.delete(e.code);
    };
    const onBlur = () => s.keys.clear();

    setActiveCanvas(el);
    document.addEventListener("pointerlockchange", onLock);
    document.addEventListener("mousemove", onMove);
    el.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      offBinds();
      offSettings();
      document.removeEventListener("pointerlockchange", onLock);
      document.removeEventListener("mousemove", onMove);
      el.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      setActiveCanvas(null);
      if (document.pointerLockElement === el) document.exitPointerLock();
    };
  }, [gl, latest]);

  // solo in sviluppo: le prove automatiche posano il giocatore (x, z, yaw, pitch) senza mouse
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __escapeEngineTest?: Record<string, unknown> };
    const t = (w.__escapeEngineTest ??= {});
    t.setPose = (x: number, z: number, yaw: number, pitch = 0) => {
      const s = st.current;
      s.x = x;
      s.z = z;
      s.yaw = yaw;
      s.pitch = pitch;
      get().camera.position.set(x, EYE, z);
    };
    t.pose = () => {
      const s = st.current;
      return { x: +s.x.toFixed(3), z: +s.z.toFixed(3), yaw: +s.yaw.toFixed(3), pitch: +s.pitch.toFixed(3), touch: touchInput.active };
    };
    return () => {
      delete t.setPose;
      delete t.pose;
    };
  }, [get]);

  // in pausa: niente movimento e pointer lock rilasciato
  useEffect(() => {
    if (!paused) {
      // il focus non deve restare su un campo del pannello appena chiuso: i tasti vanno alla finestra
      const a = document.activeElement;
      if (a instanceof HTMLElement && (a.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(a.tagName))) a.blur();
      return;
    }
    const s = st.current;
    s.keys.clear();
    if (document.pointerLockElement === gl.domElement) document.exitPointerLock();
  }, [paused, gl]);

  useFrame((_, delta) => {
    const s = st.current;
    const p = latest.current;
    const dt = Math.min(delta, 0.1);
    const camera = get().camera;

    // controlli a tocco: "agganciato" senza pointer lock
    const touch = touchInput.active;
    if (touch && !s.touchOn) p.onLockChange?.(true);
    s.touchOn = touch;
    if (touch) {
      if (!p.paused) {
        const k = SENS * s.sens * 2.5;
        s.yaw -= touchInput.lookDX * k;
        s.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, s.pitch - touchInput.lookDY * k));
      }
      touchInput.lookDX = 0;
      touchInput.lookDY = 0;
    }

    // VR: vista dal giroscopio (con il giro extra del secondo telefono); senza dati si usa il mouse come prima
    const vr = vrState.active;
    if (vr !== s.vrOn) {
      s.vrOn = vr;
      s.vrCal = false;
      // uscita dalla VR: si continua a guardare dove si guardava nel visore
      if (!vr) {
        s.yaw = s.vrLastYaw;
        s.pitch = 0;
        // niente residui della VR: sguardo accumulato, levetta remota, tasti in coda; la camera torna a yaw/pitch
        touchInput.lookDX = 0;
        touchInput.lookDY = 0;
        padStick.mx = 0;
        padStick.my = 0;
        vrState.presses = [];
        camera.rotation.order = "YXZ";
      }
      // all'uscita dalla VR non si segnala "mouse perso" (aprirebbe la pausa): i comandi touch riprendono da soli
      if (vr || touch) p.onLockChange?.(true);
    }
    const g = vr ? gyroQuat() : null;
    let yawMove = s.yaw; // yaw per il movimento: in VR è quello dello sguardo
    if (g) {
      // ricentratura all'ingresso: la direzione attuale del telefono diventa quella in cui guardava il giocatore
      if (!s.vrCal) {
        vrTmp.fwd.set(0, 0, -1).applyQuaternion(g);
        s.vrYaw = s.yaw - Math.atan2(-vrTmp.fwd.x, -vrTmp.fwd.z);
        s.vrCal = true;
      }
      vrTmp.yawQ.setFromAxisAngle(UP, s.vrYaw);
      camera.quaternion.multiplyQuaternions(vrTmp.yawQ, g);
      camera.getWorldDirection(vrTmp.fwd);
      yawMove = Math.atan2(-vrTmp.fwd.x, -vrTmp.fwd.z);
      s.vrLastYaw = yawMove;
    } else {
      camera.rotation.set(s.pitch, s.yaw, 0);
    }

    let moved = false;
    if (!p.paused) {
      // joystick (touch o secondo telefono) se in uso, altrimenti tasti WASD/frecce
      let f = 0;
      let r = 0;
      if (vr && (padStick.mx || padStick.my)) {
        // VR: levetta del telefono-joystick
        f = padStick.my;
        r = padStick.mx;
      } else if (touch && (touchInput.moveX || touchInput.moveY)) {
        // joystick a schermo
        f = touchInput.moveY;
        r = touchInput.moveX;
      } else if (s.keys.size) {
        const has = (codes: string[]) => codes.some((c) => s.keys.has(c));
        const b = s.binds;
        f = (has(b.forward) ? 1 : 0) - (has(b.back) ? 1 : 0);
        r = (has(b.right) ? 1 : 0) - (has(b.left) ? 1 : 0);
      }
      if (f || r) {
        // con i tasti la lunghezza è 1 o √2 (diagonale normalizzata); il joystick parziale cammina piano
        const len = Math.max(1, Math.hypot(f, r));
        const sin = Math.sin(yawMove);
        const cos = Math.cos(yawMove);
        const k = (SPEED * dt) / len;
        const vx = (-sin * f + cos * r) * k;
        const vz = (-cos * f - sin * r) * k;
        const lx = p.width / 2 - RADIUS - 0.05;
        const lz = p.depth / 2 - RADIUS - 0.05;
        const nx = Math.max(-lx, Math.min(lx, s.x + vx));
        if (!blocked(nx, s.z, p.boxes)) {
          if (nx !== s.x) moved = true;
          s.x = nx;
        }
        const nz = Math.max(-lz, Math.min(lz, s.z + vz));
        if (!blocked(s.x, nz, p.boxes)) {
          if (nz !== s.z) moved = true;
          s.z = nz;
        }
        camera.position.set(s.x, EYE, s.z);
      }
    }

    // tocco: bottone "Usa" e tocco breve sulla scena (solo prop o portale)
    if (touchInput.use) {
      touchInput.use = false;
      if (!p.paused) {
        if (s.hover === PORTAL_ID) p.onPortal();
        else if (s.hover) p.onPropClick(s.hover);
      }
    }
    if (touchInput.tap) {
      const t = touchInput.tap;
      touchInput.tap = null;
      const root = p.occluders.current;
      if (root && !p.paused) {
        const rect = gl.domElement.getBoundingClientRect();
        ndc.set(((t.x - rect.left) / rect.width) * 2 - 1, -((t.y - rect.top) / rect.height) * 2 + 1);
        const id = pickId(root, ray, ndc, camera);
        if (id === PORTAL_ID) p.onPortal();
        else if (id) p.onPropClick(id);
      }
    }

    // VR: tasti del secondo telefono ("Usa" come il tocco su ciò che si punta, giro a scatti di 30 gradi)
    if (vr && !p.paused) {
      for (const k of takePresses((k) => k === "use" || k === "turnLeft" || k === "turnRight")) {
        if (k === "use") {
          if (s.hover === PORTAL_ID) p.onPortal();
          else if (s.hover) p.onPropClick(s.hover);
        } else {
          s.vrYaw += k === "turnLeft" ? TURN : -TURN;
        }
      }
    }

    // portale: dentro la larghezza del vano ed entro 0.4 m dal piano della porta
    if (p.portal && !p.paused) {
      const dx = s.x - p.portal.x;
      const dz = s.z - p.portal.z;
      const c = Math.cos(p.portal.rotY);
      const sn = Math.sin(p.portal.rotY);
      const lateral = dx * c - dz * sn;
      const dist = dx * sn + dz * c;
      if (Math.abs(lateral) < PORTAL_W / 2 && dist < 0.4) p.onPortal();
    }

    const now = performance.now();
    if (moved !== s.moving) {
      s.moving = moved;
      p.onMoving(moved);
    }
    if (moved && now - s.lastPos >= POS_EVERY_MS) {
      s.lastPos = now;
      p.onPosition?.(Math.round(s.x * 100) / 100, Math.round(s.z * 100) / 100);
    }

    // oggetto puntato dal centro dello schermo (10 volte al secondo)
    s.tRay += dt;
    if (s.tRay >= 0.1) {
      s.tRay = 0;
      let id: string | null = null;
      const root = p.occluders.current;
      if (root && (s.locked || touch || vr) && !p.paused) id = pickId(root, ray, centre, camera);
      if (id !== s.hover) {
        s.hover = id;
        p.onHover(id);
      }
    }
  });
  return null;
}
