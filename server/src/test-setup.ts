// Prima di ogni file di test: contatori dei limiti azzerati, come quando stavano in memoria (uno per app)
import { prisma } from "./db/client.js";

// I test cancellano righe: senza un database scelto apposta Prisma prende quello di .env, che può avere dati veri
if (!process.env.DATABASE_URL || /[/\\:](dev|public)\.db/.test(process.env.DATABASE_URL)) {
  throw new Error("Test fermati: imposta DATABASE_URL su un database temporaneo (prima: npx prisma db push)");
}
await prisma.rateLimitHit.deleteMany();
