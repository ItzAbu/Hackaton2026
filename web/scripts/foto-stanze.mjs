// Foto delle stanze per la home (Edge headless via CDP), solo sviluppo, solo demo ?mock su 127.0.0.1.
// Uso: node web/scripts/foto-stanze.mjs <sviluppatore|elettricista> [stanze, es. 1,2] [--prova cartella] [--viste file.json]
// Avvia da sé vite (porta 5193) ed Edge (9383) e li chiude. La foto è un disegno della scena con una camera propria
// (window.__escapeEngineTest.three): niente mani, HUD o enigmi, a risoluzione doppia e poi ridotta.
// --prova: provini (una tavola per stanza) nella cartella indicata, senza toccare le immagini della home.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(WEB, "src/company/landing/rooms");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9383, VITE_PORT = 5193;
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const prova = opt("--prova"), visteFile = opt("--viste");
const [gioco = "sviluppatore", elenco = "1,2,3,4,5"] = args;
const stanze = elenco.split(",").map(Number);

/** p = camera, t = punto guardato (metri, stanza centrata nell'origine, porta a nord = -z). */
const V = (p, t, fov = 62) => ({ p, t, fov });
/** nome file -> vista; buio: prima di risolvere gli enigmi; hero: 2400x1350; enigma: id dell'oggetto da aprire. */
const VISTE = {
  "elettricista-1:hero": { ...V([3.2, 1.6, 1.8], [-3, 1.2, -1.4], 58), hero: true, file: "hero-elettricista" },
  "elettricista-1:enigma": { enigma: ["quadro-provvisorio"], file: "enigma-elettricista" },
  "elettricista-1": V([-2.4, 1.5, 2.6], [0.6, 1.25, -3]),
  "elettricista-2": V([3.5, 1.7, 0], [-5, 1, -2.8], 60),
  "elettricista-3": V([2.6, 1.7, 2.8], [-2, 1, -2]),
  "elettricista-4": V([-1.2, 1.6, 1.8], [-5.8, 1.2, -1.6], 65),
  "elettricista-5": V([0, 1.7, 1.5], [4.4, 1.1, -2.4], 64),
  "sviluppatore-1": V([1.2, 1.6, 1.8], [-3, 1, -1.4]),
  "sviluppatore-2": V([6.4, 1.9, 4.4], [-2.3, 1, -1.7], 68),
  "sviluppatore-3": V([-3.4, 1.9, 2.4], [1.5, 0.8, -1.5], 65),
  "sviluppatore-4:hero": { ...V([-2.8, 1.5, 0.3], [1.6, 1.3, -4.1], 60), hero: true, file: "hero-sviluppatore" },
  "sviluppatore-4": V([0, 1.7, 3.6], [0, 1.1, -2.5]),
  "sviluppatore-4:enigma": { enigma: ["rack-a", "rack-b", "monitor-log", "console"], file: "enigma-sviluppatore" },
  "sviluppatore-5": V([-1, 1.8, 3.4], [1, 1, -2]),
};
if (visteFile) Object.assign(VISTE, JSON.parse(fs.readFileSync(visteFile, "utf8")));

// larghezza e profondità delle cinque stanze, per i provini automatici
const DIM = [[10, 8], [14, 10], [10, 8], [12, 10], [10, 10]];
const provini = (n) => {
  const [w, d] = DIM[n - 1], x = w / 2 - 0.6, z = d / 2 - 0.6;
  return [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => V([a * x, 1.9, b * z], [-a * w / 6, 1, -b * d / 6], 68))
    .concat(V([0, 2.2, z], [0, 1, -d / 4], 68), V([x, 1.6, 0], [-x, 1.1, -d / 5], 62));
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// profilo nuovo a ogni giro: la demo ricorda la partita precedente
fs.mkdirSync(path.join(os.tmpdir(), "skillescape-prove"), { recursive: true });
const profilo = fs.mkdtempSync(path.join(os.tmpdir(), "skillescape-prove", "edge-foto-"));
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(VITE_PORT), "--strictPort"], { cwd: WEB, stdio: "ignore" });
const edge = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profilo}`, "--no-first-run", "--window-size=1600,900", "--use-angle=d3d11", "--ignore-gpu-blocklist", "about:blank"], { stdio: "ignore" });

let ws, id = 0; const pending = new Map();
async function connect() {
  for (let i = 0; i < 120; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find((t) => t.type === "page"); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(250); }
  throw new Error("edge non risponde");
}
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result;
  if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r?.result?.value;
};
const click = (sel, text) => ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>!${JSON.stringify(text)}||x.textContent.includes(${JSON.stringify(text)}));if(!e)return false;e.click();return true})()`);
const attendi = async (expr, ms = 60000) => { for (let t = 0; t < ms; t += 250) { if (await ev(expr)) return; await sleep(250); } throw new Error("attesa scaduta: " + expr); };

/** Eseguita nella pagina: disegna la scena da una vista propria e restituisce un data URL webp. */
function scatta(v, w, h, q) {
  const s = window.__escapeEngineTest.three();
  const { gl, scene, camera } = s;
  const cam = camera.clone();
  cam.clear();
  cam.position.set(...v.p);
  cam.lookAt(...v.t);
  cam.fov = v.fov;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  const dpr = gl.getPixelRatio();
  gl.setPixelRatio(1);
  gl.setSize(w * 2, h * 2, false);
  gl.render(scene, cam);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(gl.domElement, 0, 0, w, h);
  gl.setPixelRatio(dpr);
  gl.setSize(s.size.width, s.size.height, false);
  return c.toDataURL("image/webp", q);
}

const scrivi = (file, url) => fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
/** qualità 0.8, più bassa solo se il file supera il tetto */
async function foto(nome, v) {
  const [w, h, max] = v.hero ? [2400, 1350, 450] : [1920, 1080, 250];
  let url, q = 0.82;
  do { q -= 0.02; url = await ev(`(${scatta})(${JSON.stringify(v)},${w},${h},${q.toFixed(2)})`); } while (url.length * 0.75 > max * 1024 && q > 0.4);
  scrivi(path.join(OUT, nome + ".webp"), url);
  if (url.length * 0.75 > max * 1024) process.exitCode = 1; // oltre il tetto di peso
  console.log(nome, w + "x" + h, Math.round((url.length * 0.75) / 1024) + " KB", "q=" + q.toFixed(2));
}
async function tavola(nome, viste) {
  const urls = [];
  for (const v of viste) urls.push(await ev(`(${scatta})(${JSON.stringify(v)},640,360,0.9)`));
  const url = await ev(`(async(u)=>{const c=document.createElement("canvas");c.width=1280;c.height=360*Math.ceil(u.length/2);const g=c.getContext("2d");
    for(let i=0;i<u.length;i++){const im=new Image();im.src=u[i];await im.decode();const x=(i%2)*640,y=(i>>1)*360;g.drawImage(im,x,y);g.fillStyle="#000";g.fillRect(x,y,30,24);g.fillStyle="#fff";g.font="18px sans-serif";g.fillText(i,x+8,y+18)}
    return c.toDataURL("image/webp",0.85)})(${JSON.stringify(urls)})`);
  scrivi(path.join(prova, nome + ".webp"), url);
  console.log("provino", nome);
}

const ctrlQ = async () => {
  const k = { code: "KeyQ", key: "q", modifiers: 2, windowsVirtualKeyCode: 81 };
  await send("Input.dispatchKeyEvent", { type: "keyDown", ...k });
  await send("Input.dispatchKeyEvent", { type: "keyUp", ...k });
};

try {
  ws = new WebSocket(await connect());
  await new Promise((r) => ws.addEventListener("open", r));
  ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } });
  await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.enable");
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${VITE_PORT}/`); break; } catch { await sleep(250); } }
  await send("Page.navigate", { url: `http://127.0.0.1:${VITE_PORT}/play/demo${gioco === "elettricista" ? "-elettricista" : ""}?mock` });
  await attendi("!!document.querySelector('input[type=checkbox]')");
  await sleep(300);
  await click("input[type=checkbox]", ""); await sleep(200);
  await click("button", "Accetta");
  await attendi("[...document.querySelectorAll('button')].some(b=>/Inizia|Python/.test(b.textContent))");
  await click("button", "Python"); await sleep(200);
  await click("button", "Inizia");
  for (let n = 1; n <= Math.max(...stanze); n++) {
    await attendi("!!(window.__escapeTest && window.__escapeEngineTest?.three && window.__escapeEngineTest.propIds)");
    await sleep(1500);
    const nome = `${gioco}-${n}`;
    const qui = Object.entries(VISTE).filter(([k]) => k === nome || k.startsWith(nome + ":"));
    if (stanze.includes(n)) {
      if (prova) console.log(await ev("window.__escapeEngineTest.propIds().join(' ')"));
      for (const [, v] of qui) {
        if (v.enigma) {
          // il primo oggetto il cui enigma ha del codice, altrimenti l'ultimo (quali enigmi escono cambia a ogni partita)
          for (const [i, prop] of v.enigma.entries()) {
            await ev(`window.__escapeTest.clickProp(${JSON.stringify(prop)})`);
            await sleep(2000);
            if (i === v.enigma.length - 1 || (await ev("!!document.querySelector('pre, textarea, .cm-editor')"))) break;
            await click("button", "Chiudi");
            await sleep(800);
          }
          const r = await send("Page.captureScreenshot", { format: "webp", quality: 82 });
          fs.writeFileSync(path.join(prova ?? OUT, v.file + ".webp"), Buffer.from(r.result.data, "base64"));
          console.log(v.file, "schermata", Math.round(r.result.data.length * 0.75 / 1024) + " KB");
          await click("button[aria-label*='Chiudi'], button", "Chiudi");
          await sleep(800);
        } else if (v.buio && !prova) await foto(v.file ?? nome, v);
      }
    }
    for (let i = 0; i < 8 && (await ev("!!document.querySelector('.gm-todo li:not(.is-done)')")); i++) { await ctrlQ(); await sleep(500); }
    await sleep(1500);
    if (stanze.includes(n)) {
      if (prova) await tavola(nome, visteFile ? qui.flatMap(([, v]) => (v.enigma ? [] : [v])) : provini(n));
      else for (const [, v] of qui) if (!v.enigma && !v.buio) await foto(v.file ?? nome, v);
    }
    if (n === Math.max(...stanze)) break;
    await ev("window.__escapeTest.clickProp('porta')"); await sleep(900);
    await ev("window.__escapeTest.enterPortal()");
    await attendi("[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Entra'))");
    await click("button", "Entra");
    await attendi("!document.querySelector('button.__x') && !![...document.querySelectorAll('.gm-todo li')].length && !document.querySelector('.gm-todo li.is-done')");
  }
} catch (e) {
  console.log("ERRORE", e.message, await ev("document.body.innerText.replace(/\\s+/g,' ').slice(0,300)").catch(() => ""));
  process.exitCode = 1;
}
vite.kill();
spawn("taskkill", ["/PID", String(edge.pid), "/T", "/F"]).on("exit", async () => {
  await sleep(500);
  try { fs.rmSync(profilo, { recursive: true, force: true }); } catch { /* Edge tiene ancora un file: resta nella cartella temporanea */ }
  process.exit();
});
