// Genera prisma/pg/schema.prisma: stesso schema di prisma/schema.prisma ma per Postgres (Netlify DB).
// Locale e test restano su SQLite; questo file serve solo al build di Netlify.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const src = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const out = src
  .replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"')
  // motore per AWS Lambda (Netlify Functions, Amazon Linux 2023) oltre a quello della macchina di build
  .replace(/provider\s*=\s*"prisma-client-js"/, 'provider      = "prisma-client-js"\n  binaryTargets = ["native", "rhel-openssl-3.0.x"]');
if (!out.includes('"postgresql"') || !out.includes("rhel-openssl-3.0.x")) {
  console.error("pg-schema: schema.prisma non ha la forma attesa (provider sqlite / prisma-client-js)");
  process.exit(1);
}
mkdirSync(new URL("../prisma/pg/", import.meta.url), { recursive: true });
writeFileSync(new URL("../prisma/pg/schema.prisma", import.meta.url), out);
console.log("pg-schema: scritto prisma/pg/schema.prisma");
