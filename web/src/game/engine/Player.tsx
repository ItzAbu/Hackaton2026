import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Raycaster, Vector2, type Group, type Object3D } from "three";
import type { Box } from "./layouts";
import { setActiveCanvas } from "./pointerLock";

const SPEED = 3; // m/s
const EYE = 1.6;
const RADIUS = 0.3;
const REACH = 2.5;
const SENS = 0.0022;
const PITCH_MAX = (80 * Math.PI) / 180;
const POS_EVERY_MS = 500;

const FWD = ["KeyW", "ArrowUp"];
const BACK = ["KeyS", "ArrowDown"];
const LEFT = ["KeyA", "ArrowLeft"];
const RIGHT = ["KeyD", "ArrowRight"];
const ALL_KEYS = [...FWD, ...BACK, ...LEFT, ...RIGHT];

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
  const st = useRef({
    yaw: 0, pitch: 0, x: 0, z: 0, locked: false, moving: false,
    hover: null as string | null, tPos: 0, tRay: 0, lastPos: 0,
    keys: new Set<string>(),
  });

  // posizione iniziale: vicino alla parete opposta alla porta (sud), sguardo verso la porta (nord, -z)
  useEffect(() => {
    const s = st.current;
    s.x = 0;
    s.z = depth / 2 - 1.2;
    s.yaw = 0;
    s.pitch = 0;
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

    const onLock = () => {
      const l = document.pointerLockElement === el;
      s.locked = l;
      if (!l) s.keys.clear();
      latest.current.onLockChange?.(l);
    };
    const onMove = (e: MouseEvent) => {
      if (!s.locked || latest.current.paused) return;
      s.yaw -= e.movementX * SENS;
      s.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, s.pitch - e.movementY * SENS));
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0 || latest.current.paused) return;
      if (document.pointerLockElement !== el) {
        try {
          void Promise.resolve(el.requestPointerLock()).catch(() => {});
        } catch {
          /* il browser può rifiutare subito dopo Esc: basta un secondo clic */
        }
        return;
      }
      if (s.hover) latest.current.onPropClick(s.hover);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (latest.current.paused || isField(e.target) || !ALL_KEYS.includes(e.code)) return;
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
    camera.rotation.set(s.pitch, s.yaw, 0);

    let moved = false;
    if (!p.paused && s.keys.size) {
      const has = (codes: string[]) => codes.some((c) => s.keys.has(c));
      const f = (has(FWD) ? 1 : 0) - (has(BACK) ? 1 : 0);
      const r = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0);
      if (f || r) {
        const len = Math.hypot(f, r);
        const sin = Math.sin(s.yaw);
        const cos = Math.cos(s.yaw);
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
      if (root && s.locked && !p.paused) {
        camera.updateMatrixWorld();
        ray.setFromCamera(centre, camera);
        const hit = ray.intersectObjects(root.children, true)[0];
        if (hit) id = findPropId(hit.object);
      }
      if (id !== s.hover) {
        s.hover = id;
        p.onHover(id);
      }
    }
  });
  return null;
}
