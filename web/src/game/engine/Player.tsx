import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Quaternion, Raycaster, Vector2, Vector3, type Camera, type Group, type Intersection, type Object3D } from "three";
import type { SceneTarget } from "./impianti/wall";
import type { Box } from "./layouts";
import { actionForCode, getBinds, onBindsChange } from "./keybinds";
import { setActiveCanvas } from "./pointerLock";
import { getSettings, onSettingsChange } from "./settings";
import { PORTAL_ID, PORTAL_W } from "./Portal";
import { resetTouchInput, touchInput } from "./touchInput";
import { clearPresses, pushPress, takePresses } from "./vr/vrState";
import { useXrPresenting } from "./xr/XrBinder";
import { XrHands, type XrView } from "./xr/XrHands";
import { readXrInput, XR_INPUT_START } from "./xr/xrInput";
import { blocked, followHead, gazeMove, rigFor, slide, snapTurn, stickWalk, yawOf } from "./xr/xrMotion";
import { xrPointer } from "./xr/xrState";

const SPEED = 3; // m/s
const KEY_TURN = (100 * Math.PI) / 180; // frecce: radianti al secondo
const TURN = (30 * Math.PI) / 180; // giro a scatti nel visore
const EYE = 1.6;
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
  /** clic su una bobina, un morsetto o un cavo della parete di montaggio */
  onTarget: (target: SceneTarget) => void;
  /** il mirino entra in un bersaglio della parete o lo lascia (null) */
  onAim: (target: SceneTarget | null) => void;
  /** porta aperta: posizione e rotazione della porta (altrimenti null) */
  portal: { x: number; z: number; rotY: number } | null;
  /** il giocatore entra nel portale (camminando o con il clic) */
  onPortal: () => void;
  onPosition?: (x: number, z: number) => void;
  onLockChange?: (locked: boolean) => void;
  onHover: (id: string | null) => void;
  onMoving: (moving: boolean) => void;
  /** tasto B o Y del visore fuori dalla pausa */
  onPause?: () => void;
}

function useLatest<T>(v: T) {
  const r = useRef(v);
  useEffect(() => {
    r.current = v;
  });
  return r;
}

function findPropId(o: Object3D | null): string | null {
  for (let n: Object3D | null = o; n; n = n.parent) {
    const id = (n.userData as { propId?: string }).propId;
    if (id) return id;
  }
  return null;
}

/** Bersaglio dell'impianto nel punto colpito: lo dicono la parete di montaggio e i componenti nella stanza (userData.pick). */
function hitTarget(hit: Intersection | undefined): SceneTarget | null {
  for (let n: Object3D | null = hit?.object ?? null; n; n = n.parent) {
    const { pick } = n.userData as { pick?: (p: Vector3) => SceneTarget | null };
    if (pick) return pick(n.worldToLocal(hit!.point.clone()));
  }
  return null;
}

/** Prop o portale a cui appartiene il punto colpito. */
function hitId(hit: Intersection | undefined): string | null {
  if (!hit) return null;
  return (hit.object.userData as { portal?: boolean }).portal ? PORTAL_ID : findPropId(hit.object);
}

/** Portale: dentro la larghezza del vano ed entro 0.4 m dal piano della porta. */
function inPortal(x: number, z: number, portal: PlayerProps["portal"]): boolean {
  if (!portal) return false;
  const dx = x - portal.x;
  const dz = z - portal.z;
  const c = Math.cos(portal.rotY);
  const sn = Math.sin(portal.rotY);
  return Math.abs(dx * c - dz * sn) < PORTAL_W / 2 && dx * sn + dz * c < 0.4;
}

/** Primo punto colpito dal raggio che parte da ndc. */
function castRay(root: Group, ray: Raycaster, ndc: Vector2, camera: Camera): Intersection | undefined {
  camera.updateMatrixWorld();
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(root.children, true)[0];
}

/** Prima persona: pointer lock, WASD, frecce per girare, E o Invio per usare, collisioni e mirino. Tasti e mouse servono solo a muovere la camera. */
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
  const presenting = useXrPresenting();
  const rigRef = useRef<Group>(null);
  const xrView = useRef<XrView>({ hand: "right", hot: false, reach: REACH });
  const st = useRef({
    yaw: 0, pitch: 0, x: 0, z: 0, locked: false, moving: false, touchOn: false,
    // visore XR: rig, posizione per la telemetria (tx, tz: solo levetta) e yaw della testa nello spazio fisico
    xrOn: false, xrCal: false, xrPaused: false, rig: { x: 0, z: 0, yaw: 0 }, tx: 0, tz: 0, headYaw: 0,
    xrIn: XR_INPUT_START, xrSpace: null as XRReferenceSpace | null,

    hover: null as string | null, target: null as SceneTarget | null, tPos: 0, tRay: 0, lastPos: 0,
    keys: new Set<string>(),
    binds: getBinds(),
    sens: getSettings().sensitivity,
  });

  /** Clic su ciò che si è puntato: portale, bersaglio della parete di montaggio o prop. */
  const click = (id: string | null, target: SceneTarget | null) => {
    const p = latest.current;
    if (id === PORTAL_ID) p.onPortal();
    else if (target) p.onTarget(target);
    else if (id) p.onPropClick(id);
  };
  const clickRef = useLatest(click);

  // posizione iniziale: vicino alla parete opposta alla porta (sud), sguardo verso la porta (nord, -z)
  useEffect(() => {
    const s = st.current;
    s.x = 0;
    s.z = depth / 2 - 1.2;
    s.yaw = 0;
    s.pitch = 0;
    s.tx = s.x;
    s.tz = s.z;
    s.xrCal = false;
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
      return [b.forward, b.back, b.left, b.right, b.turnLeft, b.turnRight].some((l) => l.includes(code));
    };
    /** E o Invio, se non sono stati dati a un'altra azione. Su un pulsante Invio resta del pulsante. */
    const isUseKey = (e: KeyboardEvent) => {
      if ((e.code !== "KeyE" && e.code !== "Enter") || e.repeat || e.ctrlKey || e.altKey || e.metaKey || actionForCode(e.code)) return false;
      const own = e.code === "Enter" ? "button, a, summary, [role=alertdialog]" : "[role=alertdialog]";
      return !(e.target instanceof Element && e.target.closest(own));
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
      if (touchInput.active) return; // a tocco niente pointer lock: ci pensano tap e bottone "Usa"
      if (document.pointerLockElement !== el) {
        try {
          void Promise.resolve(el.requestPointerLock()).catch(() => {});
        } catch {
          /* il browser può rifiutare subito dopo Esc: basta un secondo clic */
        }
        return;
      }
      clickRef.current(s.hover, s.target);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (latest.current.paused || isField(e.target)) return;
      if (isMoveKey(e.code)) {
        e.preventDefault();
        s.keys.add(e.code);
      } else if (isUseKey(e)) {
        e.preventDefault();
        clickRef.current(s.hover, s.target);
      }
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
  }, [gl, latest, clickRef]);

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
      s.tx = x;
      s.tz = z;
      s.xrCal = false;
      get().camera.position.set(x, EYE, z);
    };
    t.pose = () => {
      const s = st.current;
      return { x: +s.x.toFixed(3), z: +s.z.toFixed(3), yaw: +s.yaw.toFixed(3), pitch: +s.pitch.toFixed(3), touch: touchInput.active };
    };
    t.three = get; // scena e renderer, per scripts/foto-stanze.mjs
    return () => {
      delete t.three;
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

  /** Avvisa se ci si muove e, ogni 500 ms di movimento, invia la posizione indicata. */
  const report = (moved: boolean, x: number, z: number) => {
    const s = st.current;
    const p = latest.current;
    const now = performance.now();
    if (moved !== s.moving) {
      s.moving = moved;
      p.onMoving(moved);
    }
    if (moved && now - s.lastPos >= POS_EVERY_MS) {
      s.lastPos = now;
      p.onPosition?.(Math.round(x * 100) / 100, Math.round(z * 100) / 100);
    }
  };
  const setHover = (hit: Intersection | undefined) => {
    const s = st.current;
    const id = hitId(hit);
    const target = hitTarget(hit);
    if (target !== s.target) {
      s.target = target;
      latest.current.onAim(target);
    }
    if (id === s.hover) return;
    s.hover = id;
    latest.current.onHover(id);
  };
  const clickHovered = () => click(st.current.hover, st.current.target);

  /** Uscita dal visore: camera di nuovo libera, dalla posizione della telemetria (senza i passi fisici). */
  const leaveXr = (camera: Camera) => {
    const s = st.current;
    const p = latest.current;
    s.xrOn = false;
    s.xrSpace = null;
    camera.removeFromParent();
    const stuck = blocked(s.tx, s.tz, p.boxes);
    s.x = stuck ? 0 : s.tx;
    s.z = stuck ? p.depth / 2 - 1.2 : s.tz;
    s.pitch = 0;
    camera.scale.set(1, 1, 1);
    camera.rotation.order = "YXZ";
    camera.rotation.set(0, s.yaw, 0);
    camera.position.set(s.x, EYE, s.z);
    s.keys.clear();
    resetTouchInput();
    clearPresses();
    xrPointer.tracked = false;
    xrPointer.hitDist = null;
    setHover(undefined);
  };
  const leaveRef = useLatest(leaveXr);
  // smontaggio in sessione: la camera non deve restare figlia di un rig che non c'è più
  useEffect(
    () => () => {
      if (st.current.xrOn) leaveRef.current(get().camera);
    },
    [get, leaveRef],
  );

  /** Un frame nel visore. Testa e controller restano qui: a onPosition arriva solo tx, tz. */
  const xrFrame = (frame: XRFrame | undefined, dt: number, camera: Camera) => {
    const s = st.current;
    const p = latest.current;
    const rig = rigRef.current;
    const session = gl.xr.getSession();
    const space = gl.xr.getReferenceSpace();
    if (!rig || !session || !space) return;
    if (!s.xrOn) {
      s.xrOn = true;
      s.xrCal = false;
      s.xrIn = XR_INPUT_START;
      s.tx = s.x;
      s.tz = s.z;
      s.keys.clear();
      clearPresses();
      setHover(undefined);
    }
    if (camera.parent !== rig) rig.add(camera);
    if (s.xrSpace !== space) {
      s.xrSpace = space;
      // ricentratura dal menu del visore: lo spazio fisico cambia origine, il giocatore resta dov'è
      space.addEventListener?.("reset", () => {
        s.xrCal = false;
      });
    }
    const head = frame?.getViewerPose(space)?.transform;
    if (!frame || !head) {
      xrPointer.tracked = false;
      return;
    }

    const { x: hx, z: hz } = head.position;
    camera.position.set(hx, head.position.y, hz);
    camera.quaternion.set(head.orientation.x, head.orientation.y, head.orientation.z, head.orientation.w);
    vrTmp.fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    // guardando dritto in su o in giù la direzione non è affidabile: vale l'ultima
    if (Math.hypot(vrTmp.fwd.x, vrTmp.fwd.z) > 0.1) s.headYaw = yawOf(vrTmp.fwd.x, vrTmp.fwd.z);
    if (!s.xrCal) {
      s.xrCal = true;
      s.rig = rigFor(s.yaw - s.headYaw, hx, hz, s.x, s.z);
    } else {
      followHead(s, hx, hz, p);
    }

    if (p.paused !== s.xrPaused) {
      s.xrPaused = p.paused;
      // pressioni avanzate dal pannello appena chiuso; alla pausa la distanza passa a chi apre il pannello
      if (!p.paused) clearPresses();
      else xrPointer.hitDist = null;
    }
    const input = readXrInput(session.inputSources, s.xrIn);
    s.xrIn = input.state;
    input.presses.forEach(pushPress);
    // in pausa restano in coda solo i tasti del pannello
    const presses = takePresses((k) => !p.paused || !["up", "down", "use", "back"].includes(k));

    let moved = false;
    if (!p.paused) {
      for (const k of presses) {
        if (k === "turnLeft" || k === "turnRight") s.rig = snapTurn(s.rig, s.x, s.z, k === "turnLeft" ? TURN : -TURN);
      }
      if (input.mx || input.my) {
        const { vx, vz } = gazeMove(s.rig.yaw + s.headYaw, input.my, input.mx, SPEED * dt);
        moved = stickWalk(s, vx, vz, p);
      }
    }
    s.yaw = s.rig.yaw + s.headYaw;
    rig.position.set(s.rig.x, 0, s.rig.z);
    rig.rotation.y = s.rig.yaw;
    rig.updateMatrixWorld(true);

    // raggio della mano attiva
    const source = Array.from(session.inputSources).find((q) => q.handedness === input.hand);
    const aim = source && frame.getPose(source.targetRaySpace, space)?.transform;
    xrPointer.tracked = !!aim;
    if (aim) {
      const { position: o, orientation: q } = aim;
      xrPointer.origin.set(o.x, o.y, o.z).applyMatrix4(rig.matrixWorld);
      vrTmp.yawQ.set(q.x, q.y, q.z, q.w);
      xrPointer.dir.set(0, 0, -1).applyQuaternion(vrTmp.yawQ).transformDirection(rig.matrixWorld);
    }

    const use = !p.paused && presses.includes("use");
    s.tRay += dt;
    if (s.tRay >= 0.1 || use) {
      s.tRay = 0;
      const root = p.occluders.current;
      let hit: Intersection | undefined;
      if (root && aim && !p.paused) {
        ray.setFromCamera(centre, camera); // imposta anche ray.camera, che serve agli sprite
        ray.set(xrPointer.origin, xrPointer.dir);
        hit = ray.intersectObjects(root.children, true)[0];
      }
      if (!p.paused) xrPointer.hitDist = hit?.distance ?? null;
      setHover(hit);
    }
    xrView.current.hand = input.hand;
    xrView.current.hot = p.paused ? xrPointer.hitDist !== null : s.hover !== null;

    if (!p.paused) {
      if (presses.includes("back")) p.onPause?.();
      else if (use) clickHovered();
      if (inPortal(s.x, s.z, p.portal)) p.onPortal();
    }
    report(moved, s.tx, s.tz);
  };

  useFrame((_, delta, frame?: XRFrame) => {
    const s = st.current;
    const p = latest.current;
    const dt = Math.min(delta, 0.1);
    const camera = get().camera;

    if (gl.xr.isPresenting) {
      xrFrame(frame, dt, camera);
      return;
    }
    if (s.xrOn) leaveXr(camera);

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

    const has = (codes: string[]) => codes.some((c) => s.keys.has(c));
    if (!p.paused) s.yaw += ((has(s.binds.turnLeft) ? 1 : 0) - (has(s.binds.turnRight) ? 1 : 0)) * KEY_TURN * dt;
    camera.rotation.set(s.pitch, s.yaw, 0);

    let moved = false;
    if (!p.paused) {
      // joystick a schermo se in uso, altrimenti i tasti
      let f = 0;
      let r = 0;
      if (touch && (touchInput.moveX || touchInput.moveY)) {
        // joystick a schermo
        f = touchInput.moveY;
        r = touchInput.moveX;
      } else if (s.keys.size) {
        const b = s.binds;
        f = (has(b.forward) ? 1 : 0) - (has(b.back) ? 1 : 0);
        r = (has(b.right) ? 1 : 0) - (has(b.left) ? 1 : 0);
      }
      if (f || r) {
        // con i tasti la lunghezza è 1 o √2 (diagonale normalizzata); il joystick parziale cammina piano
        const { vx, vz } = gazeMove(s.yaw, f, r, SPEED * dt);
        const to = slide(s.x, s.z, vx, vz, p);
        moved = to.x !== s.x || to.z !== s.z;
        s.x = to.x;
        s.z = to.z;
        camera.position.set(s.x, EYE, s.z);
      }
    }

    // tocco: bottone "Usa" e tocco breve sulla scena (solo prop o portale)
    if (touchInput.use) {
      touchInput.use = false;
      if (!p.paused) clickHovered();
    }
    if (touchInput.tap) {
      const t = touchInput.tap;
      touchInput.tap = null;
      const root = p.occluders.current;
      if (root && !p.paused) {
        const rect = gl.domElement.getBoundingClientRect();
        ndc.set(((t.x - rect.left) / rect.width) * 2 - 1, -((t.y - rect.top) / rect.height) * 2 + 1);
        const hit = castRay(root, ray, ndc, camera);
        click(hitId(hit), hitTarget(hit));
      }
    }

    if (!p.paused && inPortal(s.x, s.z, p.portal)) p.onPortal();
    report(moved, s.x, s.z);

    // oggetto puntato dal centro dello schermo (10 volte al secondo), anche senza mouse agganciato: serve a E e Invio
    s.tRay += dt;
    if (s.tRay >= 0.1) {
      s.tRay = 0;
      const root = p.occluders.current;
      setHover(root && !p.paused ? castRay(root, ray, centre, camera) : undefined);
    }
  });
  return <group ref={rigRef}>{presenting && <XrHands view={xrView} />}</group>;
}
