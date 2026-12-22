import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace, Vector3, type Group, type Mesh } from "three";
import { C, SANS } from "../../puzzles/vr/drawPanel";
import { takePresses } from "../vr/vrState";
import { yawOf } from "./xrMotion";
import { xrPointer } from "./xrState";

export interface XrBoardProps {
  title: string;
  lines?: string[];
  /** con bottoni la tavola sta ferma davanti a chi gioca e si usa col raggio; senza è solo un avviso */
  buttons?: { label: string; onPress: () => void }[];
  onBack?: () => void;
}

const W = 1024; // unità di disegno
const SCALE = 2; // pixel per unità, come il pannello degli enigmi
const PAD = 40;
const TITLE_H = 72;
const LINE_H = 56;
const BTN_H = 88;
const BTN_STEP = 104;
const DIST = 1.2; // m davanti alla testa
const BOARD_W = 1.1; // m
const NOTICE_W = 0.65;
const FAR = 2; // m: oltre (cambio stanza) la tavola si riporta davanti

function wrap(ctx: CanvasRenderingContext2D, text: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && ctx.measureText(next).width > W - PAD * 2) {
      out.push(cur);
      cur = word;
    } else cur = next;
  }
  return [...out, cur];
}

interface Layout {
  h: number;
  /** bordo alto del primo bottone */
  top: number;
}

/** Disegna la tavola con lo stile del pannello degli enigmi: il canvas prende l'altezza del contenuto. */
function draw(ctx: CanvasRenderingContext2D, title: string, lines: string[], labels: string[], hover: number): Layout {
  const titleFont = `56px ${SANS}`;
  const textFont = `600 44px ${SANS}`;
  ctx.font = titleFont;
  const t = wrap(ctx, title);
  ctx.font = textFont;
  const l = lines.flatMap((s) => wrap(ctx, s));
  const top = PAD + t.length * TITLE_H + l.length * LINE_H + (labels.length ? 24 : 0);
  const h = top + labels.length * BTN_STEP + (labels.length ? PAD - (BTN_STEP - BTN_H) : PAD);

  // cambiare misura azzera anche lo stato del contesto
  ctx.canvas.width = W * SCALE;
  ctx.canvas.height = h * SCALE;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, h);
  ctx.lineWidth = 4;
  ctx.strokeStyle = C.edge;
  ctx.strokeRect(2, 2, W - 4, h - 4);
  ctx.textBaseline = "middle";
  ctx.font = titleFont;
  ctx.fillStyle = C.ink;
  t.forEach((s, i) => ctx.fillText(s, PAD, PAD + (i + 0.5) * TITLE_H, W - PAD * 2));
  ctx.font = textFont;
  ctx.fillStyle = C.dim;
  l.forEach((s, i) => ctx.fillText(s, PAD, PAD + t.length * TITLE_H + (i + 0.5) * LINE_H, W - PAD * 2));
  ctx.textAlign = "center";
  labels.forEach((s, i) => {
    const y = top + i * BTN_STEP;
    const lw = i === hover ? 4 : 2;
    ctx.fillStyle = i === hover ? C.cursor : C.btn;
    ctx.fillRect(PAD, y, W - PAD * 2, BTN_H);
    ctx.lineWidth = lw;
    ctx.strokeStyle = i === hover ? C.border : C.edge;
    ctx.strokeRect(PAD + lw / 2, y + lw / 2, W - PAD * 2 - lw, BTN_H - lw);
    ctx.fillStyle = C.ink;
    ctx.fillText(s, W / 2, y + BTN_H / 2, W - PAD * 3);
  });
  return { h, top };
}

/** Tavola 3D per il visore: menu e avvisi. Va montata in overlay3d; quella con bottoni solo con la scena in pausa. */
export function XrBoard(props: XrBoardProps) {
  const gl = useThree((s) => s.gl);
  const group = useRef<Group>(null);
  const mesh = useRef<Mesh>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const [res] = useState(() => {
    const ctx = document.createElement("canvas").getContext("2d");
    const tex = new CanvasTexture(ctx?.canvas ?? document.createElement("canvas"));
    tex.colorSpace = SRGBColorSpace;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    return { ctx, tex };
  });
  const texRef = useRef(res.tex);
  useEffect(() => () => res.tex.dispose(), [res]);
  useEffect(
    () => () => {
      xrPointer.hitDist = null;
    },
    [],
  );
  const st = useRef({ key: "", placed: false, menu: false, layout: { h: 1, top: 0 } as Layout });
  const [tmp] = useState(() => ({ head: new Vector3(), dir: new Vector3(), o: new Vector3(), d: new Vector3() }));
  const tmpRef = useRef(tmp);

  useFrame(({ camera }, delta, frame?: XRFrame) => {
    const g = group.current;
    const m = mesh.current;
    const ref = gl.xr.getReferenceSpace();
    if (!g || !m || !res.ctx || !ref || !frame?.getViewerPose(ref)) return;
    const s = st.current;
    const { title, lines = [], buttons = [], onBack } = latest.current;
    const menu = buttons.length > 0;
    const { head, dir, o, d } = tmpRef.current;
    const labels = buttons.map((b) => b.label);

    const redraw = (hover: number) => {
      const key = JSON.stringify([title, lines, labels, hover]);
      if (key === s.key) return;
      s.key = key;
      const old = s.layout.h;
      s.layout = draw(res.ctx!, title, lines, labels, hover);
      // la texture sulla GPU ha misura fissa: se cambia l'altezza va ricreata
      if (old !== s.layout.h) texRef.current.dispose();
      texRef.current.needsUpdate = true;
    };
    if (!s.key) redraw(-1);

    // posizione
    camera.getWorldPosition(head);
    camera.getWorldDirection(dir);
    if (menu !== s.menu) s.placed = false;
    s.menu = menu;
    if (menu) {
      if (!s.placed || g.position.distanceTo(head) > FAR) {
        const yaw = yawOf(dir.x, dir.z);
        g.position.set(head.x - Math.sin(yaw) * DIST, head.y - 0.1, head.z - Math.cos(yaw) * DIST);
        g.rotation.set(0, yaw, 0);
      }
    } else {
      // avviso: segue lo sguardo con dolcezza, un po' più in basso
      camera.localToWorld(o.set(0, -0.32, -DIST));
      const k = s.placed ? 1 - Math.exp(-delta * 10) : 1;
      g.position.lerp(o, k);
      g.lookAt(head);
    }
    s.placed = true;
    g.visible = true;

    const w = menu ? BOARD_W : NOTICE_W;
    if (menu) {
      // raggio contro il piano della tavola
      let hover = -1;
      xrPointer.hitDist = null;
      g.updateMatrixWorld();
      g.worldToLocal(o.copy(xrPointer.origin));
      g.worldToLocal(d.copy(xrPointer.origin).add(xrPointer.dir)).sub(o);
      const t = -o.z / d.z;
      if (xrPointer.tracked && o.z > 0 && d.z < 0) {
        const px = ((o.x + d.x * t) / w + 0.5) * W;
        const py = s.layout.h / 2 - ((o.y + d.y * t) / w) * W;
        if (px >= 0 && px <= W && py >= 0 && py <= s.layout.h) {
          xrPointer.hitDist = t;
          const i = Math.floor((py - s.layout.top) / BTN_STEP);
          const inside = px >= PAD && px <= W - PAD && py - s.layout.top - i * BTN_STEP <= BTN_H;
          if (inside && i >= 0 && i < buttons.length) hover = i;
        }
      }
      redraw(hover);
      const p = takePresses(() => true).find((q) => q === "back" || (q === "use" && hover >= 0));
      if (p === "back") onBack?.();
      else if (p) buttons[hover].onPress();
    } else redraw(-1);
    m.scale.set(w, (w * s.layout.h) / W, 1);
  });

  return (
    <group ref={group} visible={false}>
      <mesh ref={mesh} renderOrder={1000} frustumCulled={false}>
        <planeGeometry />
        <meshBasicMaterial map={res.tex} transparent depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
