// Partita vera, solo sviluppo: Edge headless apre i pannelli, risponde con le soluzioni del catalogo e legge il report azienda.
// Serve un server di prova su un database TEMPORANEO con i dati di prisma/seed.ts, e Vite (non la build) che inoltra lì /api.
// Uso, da server/: API=http://127.0.0.1:3000/api WEB=http://127.0.0.1:5173 npx tsx scripts/prova-partita.ts elettricista <cartella-uscita>
// Con DEMO=1 gioca la demo pubblica del ruolo (2 stanze, senza report azienda).
// Con ROOMS=stanza,stanza compone un gioco dell'azienda con quelle stanze, in quell'ordine.
// Con OWN=1 (ruolo personalizzato) crea e pubblica le stanze di stanze-di-prova.json, ne fa un gioco e lo gioca: serve lo stesso DATABASE_URL del server.
// Con LOST=1 la conferma di ogni risposta si perde: il server la registra, il gioco riceve un errore di rete.
// Il ruolo dev'essere acceso nel registro. Lo sviluppatore gioca in Python.
import { spawn } from "node:child_process";
import fs from "node:fs";
import { loadCompanyRooms } from "../src/rooms/company-rooms.js";
import { findPuzzle } from "../src/rooms/registry.js";
const [role, out] = process.argv.slice(2);
const WEB = process.env.WEB ?? "http://127.0.0.1:5173", API = process.env.API ?? "http://127.0.0.1:3000/api", PORT = Number(process.env.DEBUG_PORT ?? 9422);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const call = async (m: string, p: string, body?: unknown, t?: string) => {
  const r = await fetch(API + p, { method: m, headers: { ...(body ? { "content-type": "application/json" } : {}), ...(t ? { authorization: "Bearer " + t } : {}) }, body: body && JSON.stringify(body) } as any);
  const x = await r.text(); if (!r.ok) throw Error(`${m} ${p} ${r.status} ${x}`); return x ? JSON.parse(x) : null;
};
const company = (await call("POST", "/login", { email: "demo@example.com", password: "demo-password-123" })).company;
const demo = process.env.DEMO ? await call("POST", "/demo", { role }) : null;
let roomIds = process.env.ROOMS?.split(",");
if (process.env.OWN) {
  roomIds = [];
  for (const draft of JSON.parse(fs.readFileSync(new URL("./stanze-di-prova.json", import.meta.url), "utf8"))) {
    const { id } = await call("POST", "/company/custom-rooms", { draft }, company);
    await call("POST", `/company/custom-rooms/${id}/publish`, { confirmed: true }, company); roomIds.push(id);
  }
  await loadCompanyRooms({ error: (d, m) => console.log("stanze:", m, d) });
}
const game = roomIds ? await call("POST", "/company/custom-games", { name: "Gioco di prova", role, roomIds }, company) : null;
const c = demo ? { inviteUrl: "/play/" + demo.token, id: "" } : await call("POST", "/candidates", { name: "Prova Vera", email: `prova-${role}@example.test`, role, ...(game ? { customGameId: game.id } : {}) }, company);
const url: string = c.inviteUrl ?? c.candidate?.inviteUrl; const token = url.split("/play/")[1]; const cid = c.id ?? c.candidate?.id;
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${out}/edge-vera-${role}`, "--no-first-run", "--window-size=1280,800", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"], { stdio: "ignore" });
const logs: string[] = [];
try {
  let u = ""; for (let i = 0; i < 60 && !u; i++) { try { u = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t: any) => t.type === "page")?.webSocketDebuggerUrl ?? ""; } catch {} await sleep(250); }
  const ws = new WebSocket(u); await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0; const pend = new Map<number, (d: any) => void>();
  ws.addEventListener("message", (m) => { const d = JSON.parse(String(m.data)); pend.get(d.id)?.(d); 
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") logs.push(d.params.args.map((a: any) => a.value ?? a.description ?? "").join(" ").slice(0, 300));
    if (d.method === "Runtime.exceptionThrown") logs.push("eccezione " + String(d.params.exceptionDetails.exception?.description).slice(0, 400)); });
  const send = (method: string, params: any = {}) => new Promise<any>((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e: string) => { const r = (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? "js"); return r.result?.value; };
  const until = async (e: string, what: string, ms = 60000) => { for (let t = 0; t < ms; t += 250) { if (await ev(e)) return; await sleep(250); } throw Error("attesa scaduta: " + what + " | " + (await ev("document.body.innerText"))?.slice(0, 300)); };
  const click = (sel: string, text = "") => ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e)return false;e.click();return true})()`);
  const shot = async (n: string) => fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from((await send("Page.captureScreenshot", { format: "jpeg", quality: 70 })).result.data, "base64"));
  await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  if (process.env.LOST) await send("Page.addScriptToEvaluateOnNewDocument", { source: "{const f=window.fetch;window.fetch=async(...a)=>{const r=await f(...a);const u=String(a[0]?.url??a[0]);if(/\\/answers$/.test(u)&&r.ok){window.__lost=(window.__lost??0)+1;throw new TypeError('Failed to fetch')}return r}}" });
  await send("Page.navigate", { url: `${WEB}/play/${token}` });
  await until("!!document.querySelector('input[type=checkbox]')", "consenso"); await click("input[type=checkbox]"); await sleep(300); await click("button", "Accetta");
  await until("[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Inizia'))", "istruzioni"); if (role === "sviluppatore") await click("button", "Python"); await sleep(300); await click("button", "Inizia");
  const total = (await call("GET", `/play/${token}`)).rooms.length;
  for (let n = 1; n <= total; n++) {
    await until("!!window.__escapeTest && !document.querySelector('.pz-root')", "stanza " + n); await sleep(2500); await shot(`vera-${role}-stanza-${n}`);
    const info = await call("GET", `/play/${token}`); const room = await call("GET", `/play/${token}/rooms/${info.session.currentRoomId}`);
    for (const p of room.puzzles) {
      const prop = room.scene.props.find((x: any) => x.puzzleId === p.id); const secret = findPuzzle(p.id)!; const sol: any = secret.variants?.python.solution ?? secret.solution; const view = p.data?.view ?? "";
      await ev(`window.__escapeTest.clickProp(${JSON.stringify(prop.id)})`); await until(`document.querySelector('.pz-root')?.getAttribute('aria-label')===${JSON.stringify(p.title)}`, "pannello " + p.title, 15000);
      if ("optionId" in sol) await ev(`(()=>{const t=${JSON.stringify(p.data.options.find((o: any) => o.id === sol.optionId).text)};const e=[...document.querySelectorAll('.pz-option, .pz-breaker')].find(x=>x.textContent.includes(t));(e.querySelector('input')??e).click()})()`);
      else if ("order" in sol) for (let i = 0; i < sol.order.length; i++) { const t = p.data.items.find((x: any) => x.id === sol.order[i]).text;
        for (let k = 0; k < 12; k++) { const up = await ev(`(()=>{const li=[...document.querySelectorAll('.pz-seq li')];const j=li.findIndex(x=>x.querySelector('.pz-txt').textContent===${JSON.stringify(t)});if(j<=${i})return false;li[j].querySelector('button').click();return true})()`); if (!up) break; await sleep(40); } }
      else if ("pairs" in sol) for (const [l, r] of sol.pairs) { const lt = p.data.left.find((x: any) => x.id === l).text, rt = p.data.right.find((x: any) => x.id === r).text;
        await ev(`(()=>{const L=${JSON.stringify(lt)},R=${JSON.stringify(rt)};const row=[...document.querySelectorAll('.pz-match-row')].find(x=>x.querySelector('.pz-left').textContent===L);if(row){const s=row.querySelector('select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,${JSON.stringify(r)});s.dispatchEvent(new Event('change',{bubbles:true}));return}
          [...document.querySelectorAll('.pz-wire')].find(x=>x.querySelector('.pz-wire-txt').textContent===L).click()})()`);
        if (view === "wiring") { const term = `[...document.querySelectorAll('.pz-term')].find(x=>x.querySelector('.pz-term-txt').textContent===${JSON.stringify(rt)})`;
          await until("!!document.querySelector('.pz-wire.pz-sel')", "filo in mano", 5000); await ev(`${term}.click()`); await until(`${term}.classList.contains('pz-has')`, "filo collegato", 5000); }
        else await sleep(150); }
      else if ("code" in sol) await ev(`(()=>{const e=document.querySelector('.pz-ed-ta');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,${JSON.stringify(sol.code.join("\n"))});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      else if ("value" in sol) { const it = sol.value.toLocaleString("it-IT", { maximumFractionDigits: 6, useGrouping: "always" } as any);
        if (view === "calculator") for (const ch of String(sol.value).replace(".", ",").replace("-", "")) { await click(`.pz-key[aria-label="${ch === "," ? "Virgola" : ch}"]`); await sleep(30); }
        else await ev(`(()=>{const e=document.querySelector('.pz-root input[type=text]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(it)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`); }
      else throw Error("tipo non previsto " + p.id);
      await sleep(250);
      const kind = view || p.type; if (!fs.existsSync(`${out}/vera-${role}-${kind}.jpg`)) await shot(`vera-${role}-${kind}`);
      if (process.env.LOST) {
        await click(".pz-root button", "Invia");
        await until(`[...document.querySelectorAll('.gm-todo .is-done')].some(e=>e.textContent.includes(${JSON.stringify(p.title)}))||!document.querySelector('.gm-todo')`, "enigma riallineato " + p.title, 30000);
        console.log(n, p.id, "conferma persa, poi risolto"); await sleep(300);
        if (await ev("!!document.querySelector('.pz-root')")) await click(".pz-root button", "Chiudi");
        await until("!document.querySelector('.pz-root')", "chiusura", 5000); await sleep(300); continue;
      }
      await click(".pz-root button", "Invia"); await until("!!document.querySelector('.pz-banner')", "esito", 10000).catch(async (e) => { await shot(`vera-${role}-errore`); throw Error(e.message + " | PANNELLO: " + (await ev("document.querySelector('.pz-root')?.innerText"))); });
      const res = await ev("document.querySelector('.pz-banner').textContent"); console.log(n, p.id, p.type, view || "-", res); await sleep(300);
      await click(".pz-root button", "Chiudi"); await until("!document.querySelector('.pz-root')", "chiusura", 5000); await sleep(300);
    }
    await ev("window.__escapeTest.clickProp('porta')"); 
    for (let i = 0; i < 20 && (await ev("!!window.__escapeTest")); i++) { await sleep(1000); await ev("window.__escapeTest?.enterPortal()"); } // su PC lenti la porta si apre tardi
    await until("[...document.querySelectorAll('button')].some(b=>/Entra|Concludi|Termina|risultat|Fine/i.test(b.textContent))||/Grazie per aver/.test(document.body.innerText)", "dopo stanza " + n, 20000);
    if (n < total) { await click("button", "Entra"); await sleep(1500); } else await click("button", "Concludi");
  }
  await sleep(1500); console.log((await ev("document.body.innerText")).replace(/\s+/g, " ").slice(0, 700)); await shot(`vera-${role}-fine`);
  const d = !demo && await call("GET", `/candidates/${cid}`, undefined, company);
  if (d) console.log("REPORT", d.candidate.role, d.candidate.status, JSON.stringify(d.score), "modalità", d.session.mode, JSON.stringify(d.metrics.process), JSON.stringify(d.metrics.techIssues), "livello", d.levelReached);
} catch (e) { console.log("ERRORE", (e as Error).message); }
console.log("console:", logs.join("\n") || "nessun errore");
spawn("taskkill", ["/PID", String(edge.pid), "/T", "/F"]).on("exit", () => process.exit(0));
