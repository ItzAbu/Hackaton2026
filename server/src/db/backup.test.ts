import { PrismaClient } from "@prisma/client";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { backup } from "./backup.js";
import { prisma } from "./client.js";

// Con Postgres le copie le fa il fornitore
it.skipIf(!process.env.DATABASE_URL?.startsWith("file:"))("una copia al giorno, apribile, e restano le ultime 7", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "copie-"));
  const email = `copia-${Date.now()}@example.test`;
  await prisma.admin.create({ data: { email, passwordHash: "x" } });
  try {
    for (let d = 1; d <= 8; d++) await writeFile(path.join(dir, `skillescape-2026-01-0${d}.db`), "");
    await writeFile(path.join(dir, "altro.txt"), "");
    const now = new Date("2026-02-01T10:00:00Z");
    await backup(prisma, dir, now);
    await backup(prisma, dir, now);
    const files = await readdir(dir);
    expect(files).toHaveLength(8);
    expect(files).toEqual(expect.arrayContaining(["altro.txt", "skillescape-2026-01-03.db", "skillescape-2026-02-01.db"]));
    const copy = new PrismaClient({ datasourceUrl: `file:${path.join(dir, "skillescape-2026-02-01.db").replaceAll("\\", "/")}` });
    expect(await copy.admin.count({ where: { email } })).toBe(1);
    await copy.$disconnect();
  } finally {
    await prisma.admin.deleteMany({ where: { email } });
    await rm(dir, { recursive: true, force: true });
  }
});
