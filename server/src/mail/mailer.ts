// Invio email. Con SMTP_URL impostata usa nodemailer; senza, fuori produzione scrive l'email nel log
// (serve per provare in locale), in produzione non manda nulla e restituisce false.
import nodemailer from "nodemailer";
import { config } from "../config.js";

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

const smtpUrl = process.env.SMTP_URL;
const from = process.env.MAIL_FROM ?? "SkillEscape <no-reply@localhost>";
const transport = smtpUrl ? nodemailer.createTransport(smtpUrl) : null;

/** Le email arrivano davvero ai destinatari? In locale senza SMTP finiscono solo nel log. */
export const mailReady = transport !== null;

// In test le email finiscono qui invece che nel log
export const outbox: Mail[] = [];

export async function sendMail(mail: Mail): Promise<boolean> {
  if (process.env.NODE_ENV === "test" || process.env.VITEST) {
    outbox.push(mail);
    return true;
  }
  if (transport) {
    try {
      await transport.sendMail({ from, ...mail });
      return true;
    } catch (err) {
      // Solo il codice: il messaggio del server di posta può contenere il destinatario
      console.error("Invio email non riuscito:", (err as { code?: string }).code ?? "errore senza codice");
      return false;
    }
  }
  if (config.isProduction) return false;
  console.log(`\n--- EMAIL (solo sviluppo, SMTP non configurato) ---\nA: ${mail.to}\nOggetto: ${mail.subject}\n\n${mail.text}\n---\n`);
  return true;
}
