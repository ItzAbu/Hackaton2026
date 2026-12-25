// Voci della versione 4 in Privacy e dati e in Aiuto, fedeli a docs/dati.md. Il resto dei testi sta in publicTexts.ts.
import type { Lang } from "../lang";

type Row = readonly [string, string, string];
interface Texts { rows: Row[]; keep: string; askLabel: string; ask: string; faq: { q: string; a: string }[] }

export const FOLLOW_UP_TEXTS: Record<Lang, Texts> = {
  it: {
    rows: [
      ["Decisione dell'azienda: esito (avanti, in attesa, non prosegue), motivo breve, email di chi decide, data", "Per documentare che decide una persona. Il sistema non propone mai un esito", "L'azienda che invita. Nell'area utente il candidato non la vede"],
      ["Richieste del candidato: tipo (revisione o cancellazione), stato, data e chiusura. Nessun testo libero", "Per esercitare i diritti scritti qui sotto", "Il candidato e l'azienda che invita"],
      ["Registro degli accessi: email di chi apre o usa i dati di un candidato, quale candidato, azione, data", "Per sapere chi ha visto o usato quei dati", "L'azienda che invita"],
      ["Tempo in più dell'invito: nessuno, 25% o 50%. Il motivo non si chiede e non si salva", "Per dare più tempo a chi lo chiede", "L'azienda che invita, accanto al risultato"],
      ["Posizione aperta: titolo, gioco, ultimo giorno per gli inviti, stato, e quali inviti ne fanno parte", "Per tenere insieme i candidati della stessa selezione", "L'azienda che invita"],
      ["Colleghi dell'azienda: email, ruolo, account collegato, date di invito e di ingresso. Del link d'invito si salva solo l'impronta, tranne che nelle email non spedite", "Per dare a più persone un accesso con permessi diversi e sapere chi ha fatto che cosa", "Il team dell'azienda"],
    ],
    keep: "La decisione e le richieste si cancellano insieme alla partita, il tempo in più insieme all'invito. Il registro degli accessi resta 180 giorni, o meno se il candidato viene cancellato prima. Una posizione resta finché l'azienda non la elimina: i candidati restano, senza posizione. I dati di un collega restano finché non esce dal team, elimina il suo account o si cancella l'azienda; un invito non accettato si cancella 30 giorni dopo la scadenza.",
    askLabel: "Revisione e cancellazione",
    ask: "Il candidato le chiede con un pulsante, alla fine della prova o dalla sua area utente. La revisione si può chiedere a prova conclusa, la cancellazione da quando ha dato il consenso. Le evade una persona dell'azienda, non il sistema.",
    faq: [
      { q: "Come chiedo una revisione o la cancellazione dei miei dati?", a: "Alla fine della prova trovi due pulsanti. Li ritrovi riaprendo il link, o nella tua area utente se hai un account con quell'invito. La richiesta arriva all'azienda e la evade una persona. Lì vedi anche a che punto è." },
      { q: "Dove registra la decisione l'azienda?", a: "Nel dettaglio del candidato, scheda Decisione: esito, motivo, chi ha deciso e quando. Il sistema non propone un esito. Si può modificare o togliere." },
      { q: "Si può dare più tempo a un candidato?", a: "Sì. L'azienda sceglie il 25% o il 50% in più quando crea l'invito, e può cambiarlo finché la prova non inizia. Il punteggio si calcola allo stesso modo. Il motivo non va chiesto né scritto." },
      { q: "Chi ha visto i dati di un candidato?", a: "L'azienda lo legge in fondo al dettaglio, in «Chi ha visto questi dati»: persona, azione e data, per 180 giorni." },
      { q: "A che cosa servono le posizioni?", a: "Tengono insieme i candidati della stessa selezione. L'azienda sceglie titolo, gioco e, se vuole, l'ultimo giorno per gli inviti. Tutti fanno lo stesso gioco, quindi i risultati si possono confrontare. Se la posizione si chiude, chi è già invitato può giocare." },
      { q: "Più persone possono usare l'area aziende?", a: "Sì. Il titolare invita i colleghi da Impostazioni, Team. Un selezionatore invita candidati e registra le decisioni; chi ha la sola lettura vede i risultati e non cambia nulla. Solo il titolare gestisce team e piano e cancella i candidati. Di ogni collega si salvano email, ruolo e date." },
    ],
  },
  en: {
    rows: [
      ["The company's decision: outcome (move forward, on hold, not going forward), short reason, email of the person deciding, date", "To document that a person decides. The system never suggests an outcome", "The inviting company. The candidate does not see it in their area"],
      ["The candidate's requests: type (review or deletion), status, date and closing date. No free text", "To exercise the rights described below", "The candidate and the inviting company"],
      ["Access log: email of anyone opening or using a candidate's data, which candidate, action, date", "To know who saw or used that data", "The inviting company"],
      ["Extra time on the invite: none, 25% or 50%. The reason is not asked for and not saved", "To give more time to those who ask for it", "The inviting company, next to the result"],
      ["Open position: title, game, last day for invites, status, and which invites belong to it", "To keep the candidates of the same hiring round together", "The inviting company"],
      ["The company's colleagues: email, role, linked account, invite and joining dates. Only a fingerprint of the invite link is saved, except in emails that could not be sent", "To give several people access with different permissions and know who did what", "The company's team"],
    ],
    keep: "The decision and the requests are deleted together with the game, the extra time together with the invite. The access log is kept for 180 days, or less if the candidate is deleted sooner. A position is kept until the company deletes it: the candidates stay, without a position. A colleague's data is kept until they leave the team, delete their account or the company is deleted; an invite that is not accepted is deleted 30 days after it expires.",
    askLabel: "Review and deletion",
    ask: "The candidate asks for them with a button, at the end of the test or from their own area. A review can be requested once the test is over, deletion from the moment consent is given. A person at the company handles them, not the system.",
    faq: [
      { q: "How do I ask for a review or for my data to be deleted?", a: "There are two buttons at the end of the test. You find them again by reopening the link, or in your own area if you have an account with that invite. The request goes to the company and a person handles it. You can also see its status there." },
      { q: "Where does the company record its decision?", a: "On the candidate's page, in the Decisione (Decision) tab: outcome, reason, who decided and when. The system does not suggest an outcome. It can be changed or removed." },
      { q: "Can a candidate have more time?", a: "Yes. The company picks 25% or 50% more when it creates the invite, and can change it until the test starts. The score is worked out in the same way. The reason must not be asked for or written down." },
      { q: "Who has seen a candidate's data?", a: "The company can read it at the bottom of the candidate's page, under Chi ha visto questi dati (Who has seen this data): person, action and date, for 180 days." },
      { q: "What are positions for?", a: "They keep the candidates of the same hiring round together. The company chooses a title, a game and, if it wants, the last day for invites. Everyone plays the same game, so results can be compared. When a position is closed, people already invited can still play." },
      { q: "Can several people use the company area?", a: "Yes. The owner invites colleagues from Impostazioni (Settings), Team. A recruiter invites candidates and records decisions; a read-only member sees the results and changes nothing. Only the owner manages the team and the plan and deletes candidates. For each colleague we store email, role and dates." },
    ],
  },
};
