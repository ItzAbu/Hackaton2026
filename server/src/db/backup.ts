// Copia giornaliera del database SQLite in BACKUP_DIR (docs/pc-casa.md). Restano le ultime 7.
import { existsSync } from "node:fs";
import { chmod, mkdir, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import type { Db } from "./client.js";

const KEEP = 7;
const HOUR = 60 * 60 * 1000;

export async function backup(db: Db, dir: string, now = new Date()) {
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `skillescape-${now.toISOString().slice(0, 10)}.db`);
  if (!existsSync(file)) {
    // Nome definitivo solo a copia finita: un'interruzione non lascia un file a metà che sembra buono
    const partial = `${file}.tmp`;
    await rm(partial, { force: true });
    await db.$executeRaw`VACUUM INTO ${partial}`;
    await chmod(partial, 0o600);
    await rename(partial, file);
  }
  const copies = (await readdir(dir)).filter((f) => /^skillescape-\d{4}-\d\d-\d\d\.db$/.test(f)).sort();
  for (const old of copies.slice(0, -KEEP)) await rm(path.join(dir, old));
}

export function startBackupJob(db: Db, dir: string) {
  const run = () => backup(db, dir).catch((err) => console.error("Copia del database fallita:", err));
  void run();
  setInterval(run, HOUR).unref();
}
