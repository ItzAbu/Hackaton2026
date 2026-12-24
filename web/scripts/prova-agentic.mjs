// Prova completa nel browser delle 7 prove di conformità (docs/agentic-web.md, "Prove di conformità").
// Uso: cd web && npm run build && node scripts/prova-agentic.mjs
// Avvia da sé server (3100, database temporaneo, modello finto) e sito di prova (4180, 4181, 4182);
// scrive le schermate in docs/agentic-web/schermate/ e la tabella in docs/agentic-web/prove.md.
// Variabili facoltative: PLAYWRIGHT_PATH (cartella di playwright o playwright-core, se non è installato in globale),
// WEB_DIST (sito compilato altrove), PROVA_PORT (se la 3100 è occupata) e PROVA_OUT (cartella di schermate e tabella). Su Windows usa Edge, già installato.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WINDOWS = process.platform === "win32";
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require(process.env.PLAYWRIGHT_PATH ? path.resolve(process.env.PLAYWRIGHT_PATH) : "playwright"));
} catch (e) {
  if (process.env.PLAYWRIGHT_PATH) throw e;
  // installato in globale
  ({ chromium } = require(path.join(path.dirname(process.execPath), "../lib/node_modules/playwright")));
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SERVER = path.join(ROOT, "server");
const DIST = path.resolve(process.env.WEB_DIST ?? path.join(ROOT, "web/dist"));
const OUT = path.resolve(process.env.PROVA_OUT ?? path.join(ROOT, "docs/agentic-web"));
const SHOTS = path.join(OUT, "schermate");
const PORT = process.env.PROVA_PORT ?? "3100";
const APP = `http://127.0.0.1:${PORT}`;
const PEER = "http://127.0.0.1:4180";
const DENIED = "http://127.0.0.1:4181";
const ROUTER = "http://127.0.0.1:4182";
const KEY = "sk-test-byok-123";
if (!fs.existsSync(path.join(DIST, "index.html"))) {
  console.error(`Manca ${path.join(DIST, "index.html")}: prima compila il sito (cd web && npm run build).`);
  process.exit(1);
}
for (const url of [APP, PEER, DENIED, ROUTER]) {
  if (await fetch(url).then(() => true, () => false)) {
    console.error(`${url} è già occupato: chiudi il processo che lo usa e riprova.`);
    process.exit(1);
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "prova-agentic-"));
const children = [];
const stopAll = () => {
  for (const c of children.splice(0)) {
    // Con i suoi figli: tsx ne avvia uno. Solo processi avviati qui
    try {
      if (WINDOWS) execFileSync("taskkill", ["/PID", String(c.pid), "/T", "/F"], { stdio: "ignore" });
      else process.kill(-c.pid, "SIGTERM");
    } catch {
      // già terminato
    }
  }
  try {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (e) {
    console.error(`Cartella temporanea non cancellata: ${e.message}`);
  }
};
process.on("exit", stopAll);
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(1));

const TSX = path.join(SERVER, "node_modules/tsx/dist/cli.mjs");
const PRISMA = path.join(SERVER, "node_modules/prisma/build/index.js");

function start(args, cwd, env = process.env) {
  // detached: fuori da Windows crea il gruppo che stopAll ferma; su Windows aprirebbe una finestra
  const child = spawn(process.execPath, args, { cwd, env, detached: !WINDOWS, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  child.output = "";
  for (const s of [child.stdout, child.stderr]) s.on("data", (d) => (child.output = (child.output + d).slice(-4000)));
  children.push(child);
  return child;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(url, child) {
  for (let i = 0; i < 120; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    if (child.exitCode !== null) break;
    await sleep(500);
  }
  throw new Error(`${url} non risponde:\n${child.output}`);
}

const results = [];
const overflow = [];
let failed = false;
let browser;

try {
  const db = path.join(tmp, "prova.db").replaceAll("\\", "/");
  const env = {
    ...process.env,
    DATABASE_URL: `file:${db}`, // sempre nuovo e temporaneo
    SEED_PASSWORD: "demo-password-123",
    NODE_ENV: "development",
    PORT,
    WEB_URL: APP,
    WEB_DIST: DIST,
    AGENTIC_LLM_BASE_URL: "mock",
    AGENTIC_PEER_TRAINING_URL: `${PEER}/training_advisor`,
    AGENTIC_DENY_ORIGINS: DENIED,
    AGENTIC_BYOK_ROUTERS: `${ROUTER}/v1`,
  };
  for (const args of [[PRISMA, "db", "push", "--skip-generate"], [TSX, "prisma/seed.ts"]]) execFileSync(process.execPath, args, { cwd: SERVER, env, stdio: "pipe" });
  const server = start([TSX, "src/index.ts"], SERVER, env);
  const peer = start(["tools/sito-prova.mjs"], ROOT);
  await waitFor(`${APP}/agent-manifest.json`, server);
  await waitFor(`${PEER}/__log`, peer);
  await waitFor(`${DENIED}/__log`, peer);

  const peerLog = async () => (await fetch(`${PEER}/__log`)).json();
  fs.rmSync(SHOTS, { recursive: true, force: true });
  fs.mkdirSync(SHOTS, { recursive: true });

  browser = await chromium.launch(WINDOWS ? { channel: "msedge" } : {});
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: "it-IT" });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const requests = [];
  const llmTimes = [];
  const llmBodies = [];
  page.on("request", (r) => {
    requests.push(r.url());
    if (!r.url().includes("/api/agentic/llm/")) return;
    llmTimes.push(Date.now());
    llmBodies.push(r.postDataJSON());
  });

  // [open]: una finestra già chiusa resta un attimo sullo schermo mentre esce
  const dialog = page.locator("dialog[open]");
  const netPanel = page.getByRole("region", { name: "Con chi parli" });
  const modelPanel = page.getByRole("region", { name: "Modello" });
  const turns = page.locator(".gd-turn");

  const shot = async (name, target) => {
    if (target) await target.evaluate((el) => el.scrollIntoView({ block: "start" }));
    // La pagina scorre dentro .co-app: il documento resta in cima (scrollIntoView sposta anche lui)
    const extra = await page.evaluate(() => {
      const d = document.scrollingElement;
      const over = d.scrollHeight - d.clientHeight;
      d.scrollTop = 0;
      return over;
    });
    if (extra > 0) overflow.push(`${name}: ${extra}px`);
    await sleep(300);
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
    return `${name}.png`;
  };

  /** Scrive la domanda e la invia; non aspetta la fine */
  async function send(question) {
    // Il router del sito accetta 20 richieste al minuto per IP: si aspetta prima di sforare
    const recent = llmTimes.filter((t) => Date.now() - t < 61_000);
    if (recent.length > 13) {
      console.log("  attesa per il limite di richieste al minuto...");
      await sleep(61_000 - (Date.now() - recent[0]));
    }
    const before = await turns.count();
    await page.locator('[data-agent-check="input"]').fill(question);
    await page.getByRole("button", { name: "Invia domanda" }).click();
    await turns.nth(before).waitFor();
    return turns.nth(before);
  }

  /** Aspetta la fine, apre la traccia e restituisce risposta, traccia ed errori */
  async function finish(turn) {
    await turn.locator('.gd-answer[aria-busy="false"]').waitFor({ timeout: 100_000 });
    const trace = turn.locator(".gd-trace");
    await trace.evaluate((el) => (el.open = true));
    const text = (l) => l.allInnerTexts().then((a) => a.join("\n"));
    return {
      turn,
      answer: await text(turn.locator(".gd-answer")),
      trace: await trace.innerText(),
      problem: await text(turn.locator(".co-alert-err")),
      errors: await text(turn.locator(".gd-errors")),
    };
  }
  const ask = async (question) => finish(await send(question));
  /** Testi inviati al modello, senza istruzioni, dagli agenti con queste istruzioni */
  const heard = (start) => JSON.stringify(llmBodies.filter((b) => b.messages[0].content.startsWith(start)).map((b) => b.messages.slice(1)));

  /** "Collega un'altra rete"; consent: true consente, false rifiuta, se la finestra compare */
  async function connect(url, { consent = true, onDialog } = {}) {
    await netPanel.getByLabel("Collega gli agenti di un altro sito").fill(url);
    await netPanel.getByRole("button", { name: "Collega" }).click();
    const button = netPanel.locator('button[type="submit"]');
    let asked = false;
    for (let i = 0; i < 100; i++) {
      await sleep(150);
      if (await dialog.isVisible()) {
        asked = true;
        await onDialog?.(await dialog.innerText());
        await dialog.getByRole("button", { name: consent ? "Consenti per questa visita" : "Rifiuta" }).click();
      } else if ((await button.innerText()) === "Collega") break;
    }
    const alert = netPanel.getByRole("alert");
    return { asked, problem: (await alert.count()) ? await alert.innerText() : "" };
  }
  const select = async (name) => {
    await netPanel.getByRole("radio", { name }).check();
  };

  async function prova(id, title, what, run) {
    const shots = [];
    let error = "";
    try {
      await run(shots);
    } catch (e) {
      failed = true;
      error = e.message.split("\n").slice(0, 4).join(" ").replace(/\u001b\[[0-9;]*m/g, "");
      shots.push(await shot(`${id.toLowerCase()}-errore`).catch(() => ""));
      // Si riparte puliti per la prova successiva
      if (await dialog.isVisible().catch(() => false)) await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Ferma la risposta" }).click({ timeout: 1000 }).catch(() => {});
    }
    results.push({ id, title, what, esito: error ? "FAIL" : "PASS", error, shots: shots.filter(Boolean) });
    console.log(`${id} ${error ? "FAIL" : "PASS"} - ${title}${error ? `: ${error}` : ""}`);
  }

  await prova("P1", "Rete pubblicata", "manifest, rete e links.json letti dal browser di un'altra origine (CORS `*`)", async (shots) => {
    const manifest = await (await fetch(`${APP}/agent-manifest.json`)).json();
    const files = ["/agent-manifest.json", "/links.json", `/${manifest.networks[0].hocon.replace(/^\.\//, "")}`];
    await page.goto(`${PEER}/agent-manifest.json`); // origine diversa da quella di SkillEscape
    const seen = await page.evaluate(
      (urls) => Promise.all(urls.map((u) => fetch(u, { credentials: "omit" }).then(async (r) => ({ url: u, status: r.status, body: await r.json() })))),
      files.map((f) => APP + f),
    );
    for (const f of seen) assert.equal(f.status, 200, f.url);
    for (const f of files) assert.equal((await fetch(APP + f)).headers.get("access-control-allow-origin"), "*", f);
    assert.equal(seen[2].body.tools.length, 2, "la rete deve avere due agenti");
    assert.equal(seen[1].body.networks.skillescape_guide.training_advisor, `${PEER}/training_advisor`);
    await page.goto(`${APP}/agent-manifest.json`);
    shots.push(await shot("01a-manifest"));
    await page.goto(APP + files[2]);
    shots.push(await shot("01b-rete"));
  });

  await page.goto(`${APP}/guida`);
  await page.locator('[data-agent-check="input"]').waitFor();
  assert.equal(await page.locator(".gd-advanced").evaluate((el) => el.open), false, "impostazioni avanzate aperte all'inizio");
  await page.getByText("Impostazioni avanzate", { exact: true }).click();
  const trovato = (text, ...parts) => {
    for (const p of parts) assert.ok(text.includes(p), `manca "${p}" in: ${text.slice(0, 500)}`);
  };

  await prova("P2", "Esecuzione nel browser col router del sito", "domanda in /guida; stato del modello e traccia", async (shots) => {
    const r = await ask("Quali stanze per un elettricista?");
    shots.push(await shot("02a-guida-risposta", r.turn));
    shots.push(await shot("02b-guida-traccia", r.turn.locator(".gd-trace")));
    assert.ok(r.answer.startsWith("[mock]"), `risposta: ${r.answer.slice(0, 200)}`);
    trovato(r.trace, "Modello usato: router del sito", "Lavora l'agente guide della rete skillescape_guide", "assessment_planner", "plan_assessment");
  });

  await prova("P3", "Agente interno, MCP e azione del sito confermata", "guide -> assessment_planner -> MCP plan_assessment; create_game con Crea il gioco e con Annulla (la scelta dello strumento create_game è simulata)", async (shots) => {
    const mcp = await ask("Stanze per elettricista: usa il catalogo");
    // Memoria: la guida riceve la domanda di prima, il suo agente interno no
    trovato(JSON.stringify(llmBodies.at(-1).messages), "Quali stanze per un elettricista?", "[mock]");
    assert.ok(!heard("You turn a job ad").includes("[mock]"), "la conversazione è arrivata a assessment_planner");
    trovato(mcp.trace, "Passa la richiesta all'agente assessment_planner", "Usa lo strumento MCP plan_assessment", "/api/agentic/mcp");
    assert.equal(await mcp.turn.locator(".gd-line li").count(), 5, "la scheda del piano non mostra le stanze del ruolo");
    shots.push(await shot("03a-strumento-mcp", mcp.turn.locator(".gd-trace")));

    const rooms = await (
      await fetch(`${APP}/api/agentic/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_rooms", arguments: { role: "elettricista" } } }),
      })
    ).json();
    const roomIds = rooms.result.structuredContent.rooms.slice(0, 2).map((r) => r.id);
    const login = await (
      await fetch(`${APP}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "demo@example.com", password: "demo-password-123" }),
      })
    ).json();
    assert.ok(login.company, `accesso azienda fallito: ${JSON.stringify(login)}`);
    await page.evaluate((t) => localStorage.setItem("companyToken", t), login.company);
    const games = async () => (await fetch(`${APP}/api/company/custom-games`, { headers: { Authorization: `Bearer ${login.company}` } })).text();

    /** La prima richiesta al modello risponde con la chiamata a create_game; le successive vanno al server */
    const propose = async (name) => {
      const args = { name, role: "elettricista", roomIds };
      const call = { index: 0, id: "call_prova", type: "function", function: { name: "create_game", arguments: JSON.stringify(args) } };
      const chunk = (delta, finish_reason = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
      await page.route(
        "**/api/agentic/llm/chat/completions",
        (route) => route.fulfill({ contentType: "text/event-stream", body: chunk({ role: "assistant", tool_calls: [call] }) + chunk({}, "tool_calls") + "data: [DONE]\n\n" }),
        { times: 1 },
      );
      const turn = await send(`Crea il gioco ${name} per un elettricista`);
      await dialog.waitFor();
      trovato(await dialog.innerText(), `Creo il gioco «${name}» con 2 stanze?`);
      if (name === "Prova conferma") shots.push(await shot("03b-conferma-scrittura"));
      await dialog.locator("summary").click();
      const text = await dialog.innerText();
      trovato(text, "create_game", `POST ${APP}/api/company/custom-games`, "ID richiesta", name, ...roomIds);
      const id = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)?.[0];
      assert.ok(id, "manca l'identificativo della richiesta nella conferma");
      return { turn, id };
    };

    const yes = await propose("Prova conferma");
    shots.push(await shot("03b-conferma-dettagli"));
    assert.ok(!(await games()).includes("Prova conferma"), "scritto prima della conferma");
    await dialog.getByRole("button", { name: "Crea il gioco" }).click();
    const done = await finish(yes.turn);
    // la ricevuta porta lo stesso identificativo mostrato nella conferma (spec §5)
    await done.turn.locator(".co-alert-ok summary").click();
    trovato(await done.turn.locator(".co-alert-ok").innerText(), "Gioco creato: Prova conferma", "ID gioco", "ID richiesta", yes.id);
    assert.ok((await games()).includes("Prova conferma"), "il gioco non risulta creato");
    shots.push(await shot("03c-ricevuta", done.turn));

    const no = await propose("Prova annulla");
    await dialog.getByRole("button", { name: "Annulla" }).click();
    const refused = await finish(no.turn);
    trovato(refused.errors, "ACTION_REJECTED");
    assert.ok(!(await games()).includes("Prova annulla"), "scritto nonostante Annulla");
    shots.push(await shot("03d-annullata", refused.turn));
  });

  await prova("P4", "Rete di un'altra origine dopo il consenso", "Collega un'altra rete (training_advisor sul secondo sito), Consenti, domanda", async (shots) => {
    assert.equal((await peerLog()).filter((e) => e.port === 4180 && e.path.includes("training_advisor")).length, 0, "rete contattata prima del consenso");
    const c = await connect(`${PEER}/training_advisor`, {
      onDialog: async (text) => {
        trovato(text, PEER);
        shots.push(await shot("04a-consenso"));
      },
    });
    assert.ok(c.asked, "nessuna finestra di consenso");
    assert.equal(c.problem, "");
    const connectTrace = await netPanel.locator(".gd-trace").textContent();
    trovato(connectTrace, `Hai dato il consenso per ${PEER}`);
    await select(/training_advisor/);
    trovato(await page.locator(".gd-status").innerText(), "training_advisor");
    const r = await ask("Which course helps with electrical safety?");
    shots.push(await shot("04b-rete-esterna", r.turn));
    shots.push(await shot("04c-rete-esterna-traccia", r.turn.locator(".gd-trace")));
    assert.ok(r.answer.startsWith("[mock]"), `risposta: ${r.answer.slice(0, 200)} ${r.problem}`);
    trovato(r.trace, "Modello usato: router del sito", `Apre la rete training_advisor di ${PEER}`);
    const advisor = heard("You are a training advisor");
    trovato(advisor, "Which course helps with electrical safety?");
    assert.ok(!/elettricista|plan_assessment/.test(advisor), `la conversazione precedente è arrivata alla rete esterna: ${advisor}`);
    assert.ok(JSON.parse(advisor).every((m) => m.filter((x) => x.role === "user").length === 1), `più di una domanda alla rete esterna: ${advisor}`);
    assert.ok(!requests.some((u) => u.includes("router.invalid")), "usato il router dichiarato dal secondo sito");
  });

  await prova("P5", "BYOK: la chiave del visitatore non va al secondo sito", "router \"Altro\" con chiave finta; registro delle richieste del secondo sito", async (shots) => {
    await modelPanel.getByText("Usa la tua chiave", { exact: true }).click();
    await modelPanel.getByRole("combobox").selectOption("altro");
    await modelPanel.getByLabel("Indirizzo del servizio").fill(`${ROUTER}/v1`);
    await modelPanel.getByLabel("Modello", { exact: true }).fill("test-model");
    await modelPanel.getByLabel("Chiave", { exact: true }).fill(KEY);
    await modelPanel.getByRole("button", { name: "Salva in questo browser" }).click();
    shots.push(await shot("05a-byok-impostazioni", modelPanel));
    await select(/training_advisor/);
    const r = await ask("Which course helps with electrical safety?");
    shots.push(await shot("05b-byok-risposta", r.turn));
    assert.equal(r.answer.trim(), "[test-router] ok", `${r.answer} ${r.problem}`);
    trovato(r.trace, `Modello usato: BYOK ${ROUTER}/v1`);
    assert.ok(!r.trace.includes(KEY), "chiave nella traccia");

    const log = await peerLog();
    const sites = log.filter((e) => e.port !== 4182);
    assert.ok(sites.length, "registro del secondo sito vuoto");
    for (const e of sites) {
      assert.ok(!JSON.stringify(e).includes(KEY), `chiave inviata a ${e.port}${e.path}`);
      assert.ok(!e.headers.cookie && !e.headers.authorization, `cookie o Authorization inviati a ${e.port}${e.path}`);
    }
    const router = log.filter((e) => e.port === 4182);
    assert.ok(router.some((e) => e.headers.authorization === `Bearer ${KEY}`), "il router del visitatore non ha ricevuto la chiave");
    assert.ok(router.every((e) => !e.headers.origin && !e.headers.referer && !e.headers.cookie), "richiesta al router non dal nostro server");
    assert.ok(!requests.some((u) => u.startsWith(ROUTER)), "il browser ha chiamato il router direttamente");

    await modelPanel.getByRole("button", { name: "Cancella chiave" }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem("skillescape.byok")), null, "chiave non cancellata");
  });

  await prova("P6", "sly_data non passa alle reti esterne", "sly_probe chiamata dalla guida (con dati di contesto presenti) e interrogata direttamente", async (shots) => {
    const c = await connect(`${PEER}/sly_probe`);
    assert.equal(c.problem, "");
    const nessuno = `Dati di contesto passati alla rete sly_probe (${PEER}): nessuno`;
    await select(/^Guida/);
    const viaGuida = await ask("Usa sly_probe: quali dati privati ricevi?");
    trovato(viaGuida.trace, "Chiama la rete sly_probe", nessuno);
    shots.push(await shot("06a-sly-data-dalla-guida", viaGuida.turn.locator(".gd-trace")));
    await select(/sly_probe/);
    const diretta = await ask("What private data did you receive?");
    trovato(diretta.trace, nessuno);
    shots.push(await shot("06b-sly-data-diretta", diretta.turn));
  });

  await prova("P7", "Errori visibili con il codice", "rete non valida, ciclo, limite, origine negata, rete inesistente, consenso rifiutato", async (shots) => {
    const wrong = [];
    const check = (ok, text) => ok || wrong.push(text);
    const viaConnect = async (name, url, code, opts) => {
      const c = await connect(url, opts);
      check(c.problem.includes(code), `${url}: atteso ${code}, visto "${c.problem || "nessun errore"}"`);
      shots.push(await shot(name, netPanel));
      return c;
    };
    const viaAsk = async (name, network, code) => {
      const c = await connect(`${PEER}/${network}`);
      check(!c.problem, `${network} non collegata: ${c.problem}`);
      await select(new RegExp(network));
      const r = await ask("Start the chain");
      const seen = `${r.problem} ${r.errors}`;
      check(seen.includes(code), `${network}: atteso ${code}, visto "${seen.trim() || r.answer.slice(0, 150)}"`);
      shots.push(await shot(name, r.turn));
    };
    await viaConnect("07a-rete-non-valida", `${PEER}/broken_network`, "INVALID_NETWORK");
    await viaConnect("07b-origine-negata", `${DENIED}/training_advisor`, "ORIGIN_DENIED");
    check(!(await peerLog()).some((e) => e.port === 4181), "l'origine negata è stata contattata");
    await viaConnect("07c-rete-inesistente", `${PEER}/rete_che_non_esiste`, "NETWORK_NOT_FOUND");
    const refused = await viaConnect("07d-consenso-rifiutato", "http://localhost:4180/training_advisor", "CONSENT_REFUSED", { consent: false });
    check(refused.asked, "nessuna finestra di consenso per la nuova origine");
    check(!(await peerLog()).some((e) => e.headers.host?.startsWith("localhost")), "origine rifiutata contattata lo stesso");
    await viaAsk("07e-ciclo", "loop_a", "COMPOSITION_CYCLE");
    await viaAsk("07f-limite", "chain_1", "BUDGET_EXCEEDED");
    assert.equal(wrong.join("; "), "");
  });
} catch (e) {
  failed = true;
  console.error("Errore dello script:", e.message);
} finally {
  await browser?.close();
  stopAll();
}

if (results.length) {
  const cell = (s) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ");
  const rows = results.map(
    (r) => `| ${r.id} ${r.title} | ${cell(r.what)} | ${r.esito}${r.error ? `: ${cell(r.error)}` : ""} | ${r.shots.map((s) => `[${s.replace(".png", "")}](schermate/${s})`).join(", ")} |`,
  );
  const file = path.join(OUT, "prove.md");
  // La sezione scritta a mano sul controllo ufficiale resta
  const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const kept = old.indexOf("\n## Controllo ufficiale");
  fs.writeFileSync(
    file,
    `# Prove di conformità nel browser\n\nGenerato da \`web/scripts/prova-agentic.mjs\` il ${new Date().toISOString().slice(0, 10)}, con il modello finto e il secondo sito di prova in locale (\`tools/sito-prova.mjs\`).\n\n| Prova | Cosa si fa | Esito | Schermate |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n${kept >= 0 ? old.slice(kept) : ""}`,
  );
  if (overflow.length) console.log("Il documento scorre oltre .co-app (px):", overflow.join(", "));
  console.table(results.map((r) => ({ prova: r.id, titolo: r.title, esito: r.esito })));
}
process.exit(failed || results.length < 7 ? 1 : 0);
