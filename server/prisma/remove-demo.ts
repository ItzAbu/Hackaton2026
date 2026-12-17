// Toglie l'azienda demo (e a cascata i suoi candidati inventati) quando SEED_DEMO non è attivo.
// Così dopo la presentazione non resta online un account con password nota.
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const removed = await prisma.company.deleteMany({ where: { email: "demo@example.com" } });
if (removed.count) console.log("Azienda demo rimossa");
await prisma.$disconnect();
