// Prova della VR immersiva (WebXR) con un visore SIMULATO in Edge headless, solo sviluppo.
// Uso, con il dev server acceso sulla 5173:
//   node web/scripts/prova-xr.mjs <cartella-temporanea> [url]
// Il visore finto disegna i due occhi affiancati sul canvas; window.__xr muove testa e controller.
// Non sostituisce la prova su un Quest 3 vero: tastiera di sistema, comfort e prestazioni restano da provare.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9334;
const dir = process.argv[2];
const url = process.argv[3] || "http://127.0.0.1:5173/play/demo?mock";
fs.mkdirSync(dir, { recursive: true });

/** Gira nella pagina prima dell'app. */
function fakeHeadset() {
  const hand = (handedness, x) => ({ handedness, pos: [x, 1.3, -0.3], yaw: 0, pitch: 0, buttons: [0, 0, 0, 0, 0, 0], axes: [0, 0, 0, 0] });
  const ctl = (window.__xr = { head: { pos: [0, 1.6, 0], yaw: 0, pitch: 0 }, right: hand("right", 0.2), left: hand("left", -0.2), session: null, frames: 0 });
  const rigid = ({ pos: [x, y, z], yaw, pitch }, dx = 0) => {
    const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
    return new XRRigidTransform({ x: x + dx * Math.cos(yaw), y, z: z - dx * Math.sin(yaw) }, { x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp });
  };
  // Come sul Quest: in sessione la pagina non si ridisegna, quindi requestAnimationFrame e ResizeObserver tacciono fino all'uscita
  const raf = window.requestAnimationFrame.bind(window), RealObserver = window.ResizeObserver;
  let waiting = [];
  const whenShown = (fn) => (ctl.session ? waiting.push(fn) : fn());
  window.requestAnimationFrame = (cb) => raf((t) => whenShown(() => cb(t)));
  window.ResizeObserver = class extends RealObserver { constructor(cb) { super((e, o) => whenShown(() => cb(e, o))); } };
  const near = 0.1, far = 60;
  const proj = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0]);
  const frame = {
    getViewerPose: () => ({
      transform: rigid(ctl.head),
      views: ["left", "right"].map((eye, i) => ({ eye, projectionMatrix: proj, transform: rigid(ctl.head, i ? 0.032 : -0.032) })),
    }),
    getPose: (space) => ({ transform: rigid(space.hand) }),
  };
  class Session extends EventTarget {
    constructor() {
      super();
      this.renderState = {};
      this.enabledFeatures = ["local-floor"];
      this.visibilityState = "visible";
      this.isSystemKeyboardSupported = false;
      this.ended = false;
      this.inputSources = [ctl.left, ctl.right].map((h) => ({
        handedness: h.handedness, targetRayMode: "tracked-pointer", targetRaySpace: { hand: h }, gripSpace: { hand: h }, profiles: ["meta-quest-touch-plus"],
        get gamepad() { return { mapping: "xr-standard", buttons: h.buttons.map((v) => ({ pressed: !!v, touched: !!v, value: v })), axes: h.axes }; },
      }));
    }
    updateRenderState(s) { Object.assign(this.renderState, s); }
    async requestReferenceSpace(type) { ctl.space = type; return {}; }
    requestAnimationFrame(cb) { return raf((t) => { if (!this.ended) { ctl.frames++; cb(t, frame); } }); }
    cancelAnimationFrame(id) { window.cancelAnimationFrame(id); }
    async end() { if (this.ended) return; this.ended = true; ctl.session = null; this.dispatchEvent(new Event("end")); const late = waiting; waiting = []; late.forEach((fn) => raf(fn)); }
  }
  window.XRWebGLBinding = undefined;
  window.XRWebGLLayer = class {
    constructor() { this.framebuffer = null; this.framebufferWidth = 1280; this.framebufferHeight = 640; }
    getViewport(v) { return { x: v.eye === "right" ? 640 : 0, y: 0, width: 640, height: 640 }; }
  };
  WebGL2RenderingContext.prototype.makeXRCompatible = async () => {};
  Object.defineProperty(navigator, "xr", {
    value: { isSessionSupported: async (m) => m === "immersive-vr", requestSession: async (_, o) => { ctl.options = o; return (ctl.session = new Session()); } },
  });
}

const edge = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(dir, "profilo")}`, "--no-first-run", "--window-size=1280,640", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"], { stdio: "ignore", windowsHide: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0, failed = 0;
const pending = new Map(), logs = [];
async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* non ancora pronto */ }
    await sleep(250);
  }
  throw new Error("edge non risponde");
}
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => {
  const r = (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result;
  if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r?.result?.value;
};
const click = (sel, text) => ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e||e.disabled)return false;e.click();return true})()`);
const text = async () => (await ev("document.body.innerText")).replace(/\s+/g, " ");
/** Immagine; in sessione senza l'HTML, che nel visore non si vede. */
const shot = async (name) => {
  await ev("(()=>{const s=document.createElement('style');s.id='solo3d';s.textContent=window.__xr?.session?'body *{visibility:hidden!important}canvas{visibility:visible!important}':'';document.head.append(s)})()");
  fs.writeFileSync(path.join(dir, name + ".png"), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
  await ev("document.getElementById('solo3d').remove()");
};
const pose = () => ev("window.__escapeEngineTest.pose()");
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log(ok ? "OK  " : "NO  ", name, extra); };
/** preme un tasto del controller per qualche frame */
const frames = (n) => ev(`new Promise(r=>{const a=__xr.frames,t=Date.now(),i=setInterval(()=>{if(__xr.frames>=a+${n}||Date.now()-t>10000){clearInterval(i);r(__xr.frames-a)}},30)})`);
const press = async (hand, button) => { await ev(`__xr.${hand}.buttons[${button}]=1`); await frames(3); await ev(`__xr.${hand}.buttons[${button}]=0`); await frames(3); };
const stick = async (hand, x, y, ms) => { await ev(`__xr.${hand}.axes=[0,0,${x},${y}]`); await sleep(ms); await ev(`__xr.${hand}.axes=[0,0,0,0]`); await sleep(400); };
const inXr = () => ev("!!__xr.session");

/** Apre ogni oggetto, punta il pannello, preme il grilletto due volte (seconda: tasto della tastiera 3D) e chiude. */
async function tryProps(tag) {
  const ids = (await ev("window.__escapeEngineTest.propIds()")).map((s) => s.split(":")[0]).filter((i) => i !== "porta");
  let n = 0;
  for (const prop of ids) {
    await ev(`__escapeTest.clickProp(${JSON.stringify(prop)})`);
    await sleep(1200);
    await ev("Object.assign(__xr.right,{pos:[0.1,1.5,0],yaw:0.05,pitch:-0.1})");
    await frames(4);
    await shot(`${tag}-${++n}-${prop}`);
    await press("right", 0);
    await shot(`${tag}-${n}-${prop}-grilletto`);
    await press("right", 0);
    await shot(`${tag}-${n}-${prop}-secondo-grilletto`);
    await press("right", 5);
    if (await ev("!!document.querySelector('[role=dialog][aria-label=Pausa]')")) await press("right", 5);
  }
}

try {
  ws = new WebSocket(await connect());
  await new Promise((r) => ws.addEventListener("open", r));
  ws.addEventListener("message", (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) logs.push(`[${d.params.type}] ` + d.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 600));
    if (d.method === "Runtime.exceptionThrown") logs.push("[eccezione] " + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 1200));
  });
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${fakeHeadset})()` });
  await send("Page.navigate", { url });
  for (let i = 0; i < 80 && !(await ev("!!document.querySelector('input[type=checkbox]')").catch(() => false)); i++) await sleep(500);
  await ev("document.querySelector('input[type=checkbox]').click()");
  await sleep(300);
  await click("button", "Accetta");
  await sleep(2500);
  await click(".gm-lang", "Python");
  await sleep(300);
  check("bottone nelle istruzioni", await click("button", "Entra in VR con il visore"));
  for (let i = 0; i < 80 && !(await ev("!!window.__escapeEngineTest?.pose && __xr.frames>5").catch(() => false)); i++) await sleep(500);
  await sleep(1500);
  check("sessione aperta dalle istruzioni", await inXr());
  check("local-floor richiesto", (await ev("__xr.space")) === "local-floor");
  const f0 = await ev("__xr.frames");
  await sleep(1000);
  check("fotogrammi XR in corso", (await ev("__xr.frames")) > f0);
  check("nessun conto dei 30 s in sessione", !(await text()).includes("Secondi rimasti") && !(await text()).includes("Sei uscito"));
  await shot("1-ingresso");

  const p0 = await pose();
  await stick("left", 0, -1, 600);
  const p1 = await pose();
  check("levetta sinistra avanti", p1.z < p0.z - 0.2, `${p0.z} -> ${p1.z}`);
  await stick("left", 0, 1, 600);
  await stick("right", 1, 0, 700);
  await shot("2-scatto-30-gradi");
  await stick("right", -1, 0, 500);
  await ev("__xr.head.pos=[30,1.6,0]");
  await sleep(600);
  await shot("3-passo-fisico-contro-il-muro");
  await ev("__xr.head.pos=[0,1.6,0]");
  await sleep(600);

  await press("right", 5);
  check("B apre la pausa", await ev("!!document.querySelector('[role=dialog][aria-label=Pausa]')"));
  await shot("4-pausa");
  await press("left", 5);
  check("Y chiude la pausa", !(await ev("!!document.querySelector('[role=dialog][aria-label=Pausa]')")));

  await tryProps("5-oggetto");

  await ev("__xr.session.end()");
  await sleep(1500);
  check("uscita: conto dei 30 s", (await text()).includes("Sei uscito"));
  const back = await pose();
  check("partita ancora viva dopo l'uscita", !!back, JSON.stringify(back));
  await shot("6-uscita");
  check("rientro in VR", await click("button", "Rientra in VR"));
  await sleep(2500);
  check("sessione di nuovo aperta", await inXr());
  check("conto fermato", !(await text()).includes("Sei uscito"));

  for (let i = 0; i < 6; i++) {
    await ev("window.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,code:'KeyQ',key:'q'}))");
    await sleep(700);
  }
  await ev("__escapeTest.clickProp('porta')");
  await sleep(1200);
  await shot("7-porta-aperta");
  await ev("__escapeTest.enterPortal()");
  await sleep(2500);
  check("fine stanza: sessione chiusa dal gioco", !(await inXr()));
  check("fine stanza: nessun conto dei 30 s", !(await text()).includes("Sei uscito"), (await text()).slice(0, 160));
  await shot("8-fine-stanza");
  check("prossima stanza in VR", await click("button", "Entra in VR con il visore"));
  await sleep(4000);
  check("stanza 2 in sessione", (await inXr()) && (await text()).includes("Stanza 2 di"));
  await shot("9-stanza-2");
  await tryProps("10-stanza-2");
} catch (e) {
  failed++;
  console.log("ERRORE SCRIPT", e.message);
}
console.log("--- LOG ---\n" + (logs.join("\n") || "(nessun errore)"));
console.log(failed ? `FALLITI: ${failed}` : "TUTTO OK");
spawn("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { windowsHide: true }).on("exit", () => process.exit(failed ? 1 : 0));
