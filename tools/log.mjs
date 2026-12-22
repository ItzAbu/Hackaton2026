#!/usr/bin/env node
// Aggiunge una voce allo storico del team.
// Uso: node tools/log.mjs cervello|frontend|backend "autore" "cosa è cambiato e perché" file1 [file2 ...]
import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const [team, autore, testo, ...files] = process.argv.slice(2);
if (!["cervello", "frontend", "backend"].includes(team) || !autore || !testo) {
  console.error('Uso: node tools/log.mjs cervello|frontend|backend "autore" "cosa è cambiato e perché" file1 [file2 ...]');
  process.exit(1);
}

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cartella = path.join(radice, "docs", "log");
const d = new Date();
const due = (n) => String(n).padStart(2, "0");
const ora = `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())} ${due(d.getHours())}:${due(d.getMinutes())}`;
const voce = `\n## ${ora} - ${autore}\n${testo}\n` + (files.length ? `File: ${files.join(", ")}\n` : "");

mkdirSync(cartella, { recursive: true });
appendFileSync(path.join(cartella, `${team}.md`), voce, "utf8");
console.log(`Registrato in docs/log/${team}.md`);
