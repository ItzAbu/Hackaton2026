import { roomsCount } from "./customGames";
import { minutesLabel } from "./format";
import type { CustomGameInfo } from "./types";

// Testo dell'invito al candidato. Modificabile prima dell'invio.
const OWN_TEXT = "attività interattive preparate dalla nostra azienda. Il tempo scorre anche in pausa.";
const ROLE_TEXT: Record<string, { title: string; what: string }> = {
  sviluppatore: { title: "Sviluppatore software", what: "enigmi sulla lettura del codice, sul debug e sulla logica. Scegli tu il linguaggio di programmazione tra 15. Il tempo scorre anche in pausa." },
  elettricista: { title: "Elettricista", what: "prove pratiche e teoriche su sicurezza, circuiti, normativa e diagnosi. Il tempo scorre anche in pausa." },
  contabile: { title: "Contabile", what: "prove pratiche e teoriche su precisione, calcolo, controllo dei documenti, normativa e priorità. Il tempo scorre anche in pausa." },
  assistenza: { title: "Addetto all'assistenza clienti", what: "prove pratiche e teoriche su comprensione delle richieste, controllo dei dati, calcolo, regole del servizio e priorità. Il tempo scorre anche in pausa." },
  sistemista: { title: "Sistemista di rete", what: "reti da collegare, configurare e provare, e domande su indirizzi, sicurezza e diagnosi. Il tempo scorre anche in pausa." },
};

// Inviti a più candidati: una riga "nome, email" ciascuno, anche incollata da un foglio di calcolo.
export interface BulkRow { line: number; name: string; email: string; error?: string }

export function parseBulk(text: string, invited: Set<string> = new Set()): BulkRow[] {
  const out: BulkRow[] = [];
  const seen = new Map<string, number>();
  text.split(/\r?\n/).forEach((raw, i) => {
    const cells = raw.split(raw.includes("\t") ? "\t" : /[;,]/).map((c) => c.trim().replace(/^"(.*)"$/, "$1").trim()).filter(Boolean);
    if (cells.length === 0) return;
    const email = (cells.find((c) => c.includes("@")) ?? cells[cells.length - 1]!).toLowerCase();
    if (out.length === 0 && /^e-?mail$/.test(email)) return; // riga di intestazione
    const name = cells.filter((c) => c.toLowerCase() !== email).join(" ");
    let error: string | undefined;
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.length > 254) error = "email non valida";
    else if (!name) error = "manca il nome";
    else if (name.length > 80) error = "nome più lungo di 80 caratteri";
    else if (seen.has(email)) error = `doppione della riga ${seen.get(email)}`;
    else if (invited.has(email)) error = "già invitato a questo gioco";
    if (!error) seen.set(email, i + 1);
    out.push({ line: i + 1, name, email, error });
  });
  return out;
}

/** Quanto aspettare per restare entro `max` inviti al minuto (limite del server). */
export function waitMs(sent: number[], now: number, max = 30, windowMs = 60_000): number {
  return sent.length < max ? 0 : Math.max(0, sent[sent.length - max]! + windowMs - now);
}

export const INVITE_SUBJECT = "Invito alla prova di selezione";

export function buildInviteMessage(p: { name: string; company: string; url: string; expiresAt: string; role?: string; customGame?: CustomGameInfo }): string {
  const role = ROLE_TEXT[p.role ?? ""] ?? ROLE_TEXT.sviluppatore!;
  // con sole stanze dell'azienda gli argomenti del ruolo potrebbero non esserci
  const what = p.customGame?.rooms.every((r) => r.custom) ? OWN_TEXT : role.what;
  const job = p.role === "personalizzato" ? "" : ` per il ruolo di ${role.title}`;
  const exp = new Date(p.expiresAt).toLocaleString("it-IT", { dateStyle: "long", timeStyle: "short" });
  const rooms = p.customGame
    ? `${roomsCount(p.customGame.rooms.length)} (fino a ${minutesLabel(p.customGame.rooms.reduce((n, r) => n + r.timeSec, 0)).replace("min", "minuti")} in tutto)`
    : "5 stanze di difficoltà crescente (fino a 50 minuti in tutto)";
  return [
    `Ciao ${p.name},`,
    "",
    `${p.company} ti invita a svolgere una breve prova online${job}.`,
    "",
    `La prova è un'escape room 3D: ha ${rooms} con ${what}`,
    "",
    `Link personale: ${p.url}`,
    `Il link è valido fino al ${exp}.`,
    "",
    "Cosa viene misurato: come risolvi gli enigmi (correttezza, tempi, tentativi, uso degli aiuti). Non registriamo webcam, microfono o schermo e non facciamo valutazioni su emozioni o personalità. Prima di iniziare ti verrà mostrata l'informativa e ti chiederemo il consenso.",
    "",
    "Il punteggio è un supporto: la decisione la prende una persona. Puoi chiedere spiegazioni sul risultato e la cancellazione dei tuoi dati in qualsiasi momento.",
    "",
    "A presto,",
    p.company,
  ].join("\n");
}

export function mailtoLink(to: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(INVITE_SUBJECT)}&body=${encodeURIComponent(body)}`;
}
