// Avvio del server
import { buildApp } from "./app.js";
import { config } from "./config.js";
import { startBackupJob } from "./db/backup.js";
import { prisma } from "./db/client.js";
import { startRetentionJob } from "./telemetry/retention.js";

const app = await buildApp();
await app.listen({ port: config.port, host: "0.0.0.0" });
// Cancellazione automatica dopo 180 giorni (docs/dati.md)
startRetentionJob(prisma);
if (process.env.BACKUP_DIR) startBackupJob(prisma, process.env.BACKUP_DIR);
