import { roomsCount } from "./customGames";
import { minutesLabel } from "./format";
import type { CustomGameInfo } from "./types";

// Testo dell'invito al candidato. Modificabile prima dell'invio.
const ROLE_TEXT: Record<string, { title: string; what: string }> = {
  sviluppatore: { title: "Sviluppatore software", what: "enigmi sulla lettura del codice, sul debug e sulla logica. Scegli tu il linguaggio di programmazione tra 15. Il tempo scorre anche in pausa." },
  elettricista: { title: "Elettricista", what: "prove pratiche e teoriche su sicurezza, circuiti, normativa e diagnosi. Il tempo scorre anche in pausa." },
  contabile: { title: "Contabile", what: "prove pratiche e teoriche su precisione, calcolo, controllo dei documenti, normativa e priorità. Il tempo scorre anche in pausa." },
  assistenza: { title: "Addetto all'assistenza clienti", what: "prove pratiche e teoriche su comprensione delle richieste, controllo dei dati, calcolo, regole del servizio e priorità. Il tempo scorre anche in pausa." },
};

export const INVITE_SUBJECT = "Invito alla prova di selezione";

export function buildInviteMessage(p: { name: string; company: string; url: string; expiresAt: string; role?: string; customGame?: CustomGameInfo }): string {
  const role = ROLE_TEXT[p.role ?? ""] ?? ROLE_TEXT.sviluppatore!;
  const exp = new Date(p.expiresAt).toLocaleString("it-IT", { dateStyle: "long", timeStyle: "short" });
  const rooms = p.customGame
    ? `${roomsCount(p.customGame.rooms.length)} (fino a ${minutesLabel(p.customGame.rooms.reduce((n, r) => n + r.timeSec, 0)).replace("min", "minuti")} in tutto)`
    : "5 stanze di difficoltà crescente (fino a 50 minuti in tutto)";
  return [
    `Ciao ${p.name},`,
    "",
    `${p.company} ti invita a svolgere una breve prova online per il ruolo di ${role.title}.`,
    "",
    `La prova è un'escape room 3D: ha ${rooms} con ${role.what}`,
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
