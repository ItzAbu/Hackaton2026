// Crea o aggiorna (password) l'amministratore con ADMIN_EMAIL e ADMIN_PASSWORD dal .env. Non stampa mai la password.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password) {
  console.log("ADMIN_EMAIL e ADMIN_PASSWORD non impostate: nessun amministratore creato.");
  process.exit(0);
}
if (password.length < 12) {
  console.error("ADMIN_PASSWORD deve avere almeno 12 caratteri.");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const existing = await prisma.admin.findUnique({ where: { email } });
  if (existing && (await bcrypt.compare(password, existing.passwordHash))) {
    // Un hash nuovo chiuderebbe le sessioni aperte a ogni avvio
    console.log(`Amministratore ${email}: già a posto.`);
  } else if (existing) {
    await prisma.admin.update({ where: { email }, data: { passwordHash: await bcrypt.hash(password, 10) } });
    console.log(`Amministratore ${email}: password aggiornata.`);
  } else {
    await prisma.admin.create({ data: { email, passwordHash: await bcrypt.hash(password, 10) } });
    console.log(`Amministratore ${email} creato.`);
  }
} finally {
  await prisma.$disconnect();
}
