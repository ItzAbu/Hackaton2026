// Prima di ogni file di test: contatori dei limiti azzerati, come quando stavano in memoria (uno per app)
import { prisma } from "./db/client.js";

await prisma.rateLimitHit.deleteMany();
