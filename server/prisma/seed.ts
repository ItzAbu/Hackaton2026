import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Password solo per la demo locale: default "demo-password-123", sovrascrivibile con SEED_PASSWORD.
const password = process.env.SEED_PASSWORD ?? "demo-password-123";

async function main() {
  let company = await prisma.company.findUnique({ where: { email: "demo@example.com" } });
  if (company && process.env.SEED_PASSWORD) {
    // La password scelta nel deploy vale anche se l'azienda demo esiste già
    company = await prisma.company.update({ where: { id: company.id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  }
  if (!company) {
    company = await prisma.company.create({
      data: {
        name: "Demo Srl",
        email: "demo@example.com",
        passwordHash: await bcrypt.hash(password, 10),
      },
    });
  }

  let candidate = await prisma.candidate.findFirst({
    where: { companyId: company.id, email: "mario.bianchi@example.com" },
  });
  if (!candidate) {
    candidate = await prisma.candidate.create({
      data: {
        companyId: company.id,
        name: "Mario Bianchi",
        email: "mario.bianchi@example.com",
        inviteToken: crypto.randomBytes(24).toString("base64url"),
        inviteExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }
  // Il token è una credenziale: in produzione non finisce nei log
  if (process.env.NODE_ENV !== "production") console.log("Token invito demo:", candidate.inviteToken);
}

main().finally(() => prisma.$disconnect());
