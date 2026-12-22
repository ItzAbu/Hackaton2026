// Prova automatica nel browser (Edge headless via CDP), solo sviluppo.
// Uso, con il dev server acceso sulla 5173:
//   node web/scripts/prova-browser.mjs <cartella-profilo-temporanea> [url]
// url predefinito: http://127.0.0.1:5173/play/demo?mock (elettricista: /play/demo-elettricista?mock).
// Passa consenso e istruzioni, risolve gli esercizi con Ctrl+Q, apre la porta e il portale con l'aggancio
// window.__escapeTest (esiste solo in sviluppo), attraversa le 5 stanze e stampa testo della pagina ed errori.
// Il mouse agganciato non funziona nel browser comandato da script: porta e portale si provano a mano.
import { spawn } from "node:child_process";
import fs from "node:fs";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9333;
const prof = process.argv[2];
const edge = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "--no-first-run", "--window-size=1280,800", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const logs = [];
async function connect() {
  for (let i = 0; i < 40; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find((t) => t.type === "page"); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(250); }
  throw new Error("edge non risponde");
}
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const click = (sel, text) => ev(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})];const e=els.find(x=>!${JSON.stringify(text)}||x.textContent.includes(${JSON.stringify(text)}));if(!e)return "NON TROVATO: ${sel} ${text}";e.click();return "ok: "+(e.textContent||e.type).trim().slice(0,40)})()`);
try {
  ws = new WebSocket(await connect());
  await new Promise((r) => ws.addEventListener("open", r));
  ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) logs.push(`[console.${d.params.type}] ` + d.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 600));
    if (d.method === "Runtime.exceptionThrown") logs.push("[eccezione] " + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 1200)); });
  await send("Emulation.setDeviceMetricsOverride",{width:1280,height:720,deviceScaleFactor:1,mobile:false}); await send("Runtime.enable"); await send("Page.enable");
  await send("Page.navigate", { url: process.argv[3] || "http://127.0.0.1:5173/play/demo?mock" });
  for (let i = 0; i < 80 && !(await ev("!!document.querySelector('input[type=checkbox]')")); i++) await sleep(500); // la prima compilazione può durare
  await sleep(500);
  console.log("1", await click("input[type=checkbox]", ""));
  await sleep(300);
  console.log("2", await click("button", "Accetta"));
  await sleep(2500);
  console.log("3", await click("button", "Python"));
  await sleep(300);
  console.log("4", await click("button", "Inizia"));
  await sleep(8000);
  const shot = async (name) => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(name, Buffer.from(r.result.data, "base64")); };
  const text = async () => (await ev("document.body.innerText"))?.replace(/\s+/g, " ").slice(0, 300);
  const key = async (code, k, mods = 0, ms = 60) => { await send("Input.dispatchKeyEvent", { type: "keyDown", code, key: k, modifiers: mods, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0) }); await sleep(ms); await send("Input.dispatchKeyEvent", { type: "keyUp", code, key: k, modifiers: mods, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0) }); };
  const walk = async (ms) => { await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w" }); await sleep(ms); await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w" }); };
  const clickCenter = async () => { for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: 640, y: 360, button: "left", clickCount: 1 }); };
  for (let stanza = 1; stanza <= 5; stanza++) {
    console.log("== STANZA", stanza, ":", await text());
    for (let i = 0; i < 5; i++) { await key("KeyQ", "q", 2); await sleep(700); }
    console.log("dopo Ctrl+Q:", await text());
    console.log("porta:", await ev("(()=>{const t=window.__escapeTest;if(!t)return 'NESSUN AGGANCIO';t.clickProp('porta');return 'cliccata'})()")); await sleep(1200);
    await shot("lv-" + stanza + "-porta.png");
    console.log("dopo clic porta:", await text());
    console.log("portale:", await ev("(()=>{window.__escapeTest?.enterPortal();return 'ok'})()")); await sleep(2500);
    await shot("lv-" + stanza + "-dopo-portale.png");
    console.log("dopo portale:", await text());
    console.log("bottone:", await click("button", "Entra"));
    await sleep(3000);
  }
} catch (e) { console.log("ERRORE SCRIPT", e.message); }
console.log("--- LOG ---\n" + (logs.join("\n") || "(nessun errore)"));
spawn("taskkill", ["/PID", String(edge.pid), "/T", "/F"]).on("exit", () => process.exit(0));
