// Messaggi che il sito non ha potuto spedire: restano tra le richieste dell'amministratore, che li manda a mano.
// Il testo può contenere link che aprono un account: nel database è cifrato, così una copia del file non basta a usarli.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import type { Mail } from "./mailer.js";

const key = createHash("sha256").update(`pending-mail|${config.jwtSecret}`).digest();

function seal(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** null se JWT_SECRET è cambiato dopo il salvataggio */
function open(sealed: string): string | null {
  try {
    const raw = Buffer.from(sealed, "base64");
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    return decipher.update(raw.subarray(28), undefined, "utf8") + decipher.final("utf8");
  } catch {
    return null;
  }
}

/** Un messaggio uguale più vecchio sparisce: chi chiede tre volte lo stesso link lascia una riga sola, con il link valido */
export async function savePending({ to, subject, text }: Mail) {
  await prisma.$transaction([
    prisma.pendingMail.deleteMany({ where: { recipient: to, subject } }),
    prisma.pendingMail.create({ data: { recipient: to, subject, body: seal(text) } }),
  ]);
}

export async function listPending() {
  const rows = await prisma.pendingMail.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return rows.map((m) => ({ id: m.id, to: m.recipient, subject: m.subject, text: open(m.body), createdAt: m.createdAt.toISOString() }));
}
