// Invio email. Con SMTP_URL impostata usa nodemailer; senza, o se l'invio non riesce, il messaggio va tra le
// richieste dell'amministratore (pending.ts) e la funzione restituisce false.
import nodemailer from "nodemailer";
import { savePending } from "./pending.js";

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

const smtpUrl = process.env.SMTP_URL;
const from = process.env.MAIL_FROM ?? "SkillEscape <no-reply@localhost>";
const transport = smtpUrl ? nodemailer.createTransport(smtpUrl) : null;

/** Le email partono da sole? Senza SMTP le manda a mano l'amministratore. */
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
    }
  }
  await savePending(mail).catch((err) => console.error("Messaggio per l'amministratore non salvato:", (err as { code?: string }).code ?? "errore senza codice"));
  return false;
}
