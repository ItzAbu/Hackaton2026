// Testo dell'invito al candidato. Modificabile prima dell'invio.
export const INVITE_SUBJECT = "Invito alla prova di selezione";

export function buildInviteMessage(p: { name: string; company: string; url: string; expiresAt: string }): string {
  const exp = new Date(p.expiresAt).toLocaleString("it-IT", { dateStyle: "long", timeStyle: "short" });
  return [
    `Ciao ${p.name},`,
    "",
    `${p.company} ti invita a svolgere una breve prova online per il ruolo di Sviluppatore software.`,
    "",
    "La prova è un'escape room 3D: ha 5 stanze di difficoltà crescente (fino a 50 minuti in tutto) con enigmi sulla lettura del codice, sul debug e sulla logica. Scegli tu il linguaggio di programmazione tra 15 e puoi fare una pausa breve.",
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
