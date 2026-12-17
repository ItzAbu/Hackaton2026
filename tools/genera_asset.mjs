#!/usr/bin/env node
// Genera le grafiche elencate in docs/assets.json con Draw Things sul Mac (tramite avvia-tunnel-mac.cmd).
// Uso: node tools/genera_asset.mjs            genera solo quelle che mancano
//      node tools/genera_asset.mjs id1 id2     genera solo queste (se esistono, le rifa' con --force)
//      node tools/genera_asset.mjs --force     rifa' tutte
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const force = args.includes("--force");
const ids = args.filter((a) => !a.startsWith("--"));

let manifest;
try {
  manifest = JSON.parse(readFileSync(path.join(radice, "docs", "assets.json"), "utf8"));
} catch (e) {
  console.error(`Non riesco a leggere docs/assets.json: ${e.message}`);
  process.exit(1);
}
const stile = manifest.style || "";
const negativo = manifest.negative || "";
const elenco = Array.isArray(manifest.assets) ? manifest.assets : [];
const sconosciuti = ids.filter((i) => !elenco.some((a) => a.id === i));
if (sconosciuti.length) {
  console.error(`Id non presenti in docs/assets.json: ${sconosciuti.join(", ")}`);
  process.exit(1);
}

const base = (process.env.DRAWTHINGS_URL || "http://127.0.0.1:7860").replace(/\/+$/, "");
const seedDa = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 2147483647;
let fatti = 0, saltati = 0, errori = 0;

for (const a of elenco) {
  if (ids.length && !ids.includes(a.id)) continue;
  if (!a.id || !a.prompt || !a.out) { console.error(`Voce incompleta (servono id, prompt, out): ${JSON.stringify(a)}`); errori++; continue; }
  const dest = path.resolve(radice, a.out);
  if (!dest.startsWith(radice + path.sep)) { console.error(`${a.id}: percorso fuori dal progetto`); errori++; continue; }
  if (existsSync(dest) && !force && !ids.length) { saltati++; continue; }
  const w = Number(a.w || 1024), h = Number(a.h || 1024);
  const prompt = [a.prompt, stile].filter(Boolean).join(", ");
  try {
    const r = await fetch(`${base}/sdapi/v1/txt2img`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, negative_prompt: negativo, width: w, height: h, seed: a.seed ?? seedDa(a.id) }),
      signal: AbortSignal.timeout(600_000),
    });
    if (!r.ok) throw new Error(`risposta HTTP ${r.status}`);
    const img = (await r.json())?.images?.[0];
    if (!img) throw new Error("nessuna immagine restituita");
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, Buffer.from(img, "base64"));
    console.log(`Salvata ${a.out}`);
    fatti++;
  } catch (e) {
    console.error(`${a.id}: ${e.message}. Controlla che avvia-tunnel-mac.cmd sia aperto e Draw Things acceso con l'API Server.`);
    errori++;
    if (/fetch failed|ECONNREFUSED|timeout/i.test(String(e.message) + String(e.cause?.code))) break;
  }
}
console.log(`Fatte ${fatti}, gia' presenti ${saltati}, errori ${errori}`);
process.exit(errori ? 1 : 0);
