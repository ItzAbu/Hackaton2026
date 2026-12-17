#!/usr/bin/env node
// Genera un'immagine con Draw Things sul Mac (tramite avvia-tunnel-mac.cmd).
// Uso: node tools/genera_immagine.mjs "prompt in inglese" src/assets/nome.png [larghezza] [altezza]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const [prompt, out, w = "1024", h = "1024"] = process.argv.slice(2);
const larghezza = Number(w);
const altezza = Number(h);
if (!prompt || !out || !Number.isInteger(larghezza) || !Number.isInteger(altezza)) {
  console.error('Uso: node tools/genera_immagine.mjs "prompt in inglese" src/assets/nome.png [larghezza] [altezza]');
  process.exit(1);
}

const base = (process.env.DRAWTHINGS_URL || "http://127.0.0.1:7860").replace(/\/+$/, "");
let dati;
try {
  const r = await fetch(`${base}/sdapi/v1/txt2img`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, width: larghezza, height: altezza }),
    signal: AbortSignal.timeout(600_000),
  });
  if (!r.ok) throw new Error(`risposta HTTP ${r.status}`);
  dati = await r.json();
} catch (e) {
  console.error(`Mac non raggiungibile o errore di Draw Things (${e.message}). Controlla che avvia-tunnel-mac.cmd sia aperto e Draw Things acceso con l'API Server.`);
  process.exit(1);
}

const immagine = dati?.images?.[0];
if (!immagine) {
  console.error("Draw Things non ha restituito immagini.");
  process.exit(1);
}
const destinazione = path.resolve(out);
mkdirSync(path.dirname(destinazione), { recursive: true });
writeFileSync(destinazione, Buffer.from(immagine, "base64"));
console.log("Salvata", out);
