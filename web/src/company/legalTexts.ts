// Bozze di Cookie (/cookie) e Termini (/termini), in italiano e in inglese. Non sono testi legali definitivi.
// Si scrive solo ciò che il sito fa; ciò che manca resta "[da completare]": niente contatti, sedi o partite IVA inventati.
// L'elenco di ciò che resta nel browser viene dal codice: chi aggiunge una voce a localStorage o sessionStorage la aggiunge anche qui.
import type { Lang } from "../lang";

/** Voce, a che cosa serve, quanto resta */
type Row = readonly [string, string, string];
export interface LegalSection { title: string; text: string[]; table?: { columns: Row; rows: Row[] } }
interface Legal { draft: string; note: string; cookie: LegalSection[]; terms: LegalSection[] }

const OWNER_IT = "Chi gestisce SkillEscape (nome o ragione sociale, sede, partita IVA): [da completare]. Contatti: [da completare].";
const OWNER_EN = "Who runs SkillEscape (name or company name, registered office, VAT number): [to be completed]. Contact details: [to be completed].";

export const LEGAL_TEXTS: Record<Lang, Legal> = {
  it: {
    draft: "Bozza da far rivedere a un legale: non è ancora valida",
    note: "Descrive come funziona il sito oggi. I punti con [da completare] mancano ancora.",
    cookie: [
      {
        title: "In breve",
        text: [
          "Il sito non usa cookie. Non ci sono pubblicità, statistiche di visita o strumenti di altri che ti seguono.",
          "Alcune cose restano nella memoria del tuo browser, perché il sito funzioni come gli chiedi. Sono elencate qui sotto.",
          "Per questo non c'è un avviso con un consenso da dare: è un punto da far confermare a un legale.",
        ],
      },
      {
        title: "Che cosa resta nel browser finché non lo cancelli",
        text: [],
        table: {
          columns: ["Che cosa", "A che cosa serve", "Quanto resta"],
          rows: [
            ["Accesso all'area utente, all'area aziende o all'amministrazione (candidateToken, companyToken, adminToken)", "Tenerti collegato. Viaggia verso il nostro server a ogni richiesta", "Finché non esci. Smette comunque di valere dopo 12 ore, 4 per l'amministrazione"],
            ["Lingua scelta (skillescape.lang)", "Mostrarti le pagine nella tua lingua", "Finché non la cambi"],
            ["Chiave del tuo modello di IA, se la inserisci (skillescape.byok)", "Usare il tuo modello con la guida e con «Crea con l'IA». Il server la passa al fornitore che hai scelto e non la salva", "Finché non la togli o non esci dal tuo account"],
            ["Progressi in «Impara giocando» (skillescape.learn)", "Riprendere la lezione e proporti il ripasso", "Finché non li cancelli dalla pagina delle lezioni"],
            ["Comandi di gioco: sensibilità, tasti, musica (escape.settings, escape.binds, escape.music)", "Ritrovare le tue scelte nella partita", "Finché non li cancelli"],
            ["Solo per le aziende: appunti su un candidato (co-notes)", "Scrivere note per il colloquio. Le vede solo chi usa questo browser", "Finché non li cancelli o non cancelli il candidato da questo browser"],
            ["Solo per le aziende: report già aperti e primi passi fatti (co-seen, co-onboard)", "Segnare i risultati nuovi e ciò che resta da provare", "Finché non li cancelli"],
          ],
        },
      },
      {
        title: "Che cosa sparisce chiudendo la scheda",
        text: [],
        table: {
          columns: ["Che cosa", "A che cosa serve", "Quanto resta"],
          rows: [
            ["Eventi della partita non ancora inviati (telemetry:queue)", "Non perderli se la rete cade. Sono i dati spiegati nell'informativa", "Finché non arrivano al server"],
            ["Partita iniziata in questa scheda (playing)", "Riprendere la prova dopo una ricarica", "Finché la scheda è aperta"],
            ["Annuncio incollato nella home (skillescape.annuncio)", "Portarlo nella guida", "Finché la guida non lo legge"],
            ["Bozze di stanze dell'azienda (ai-rooms, room-draft)", "Non perdere il lavoro se cambi pagina o devi accedere di nuovo", "Finché non le salvi o non le riprendi"],
            ["Codice di verifica dell'email e invito in un team (verifyCode, teamInvite)", "Ritrovarli dopo l'accesso", "Finché non vengono usati"],
          ],
        },
      },
      {
        title: "Siti di altri",
        text: [
          "Nella guida puoi collegare gli agenti di un altro sito. Succede solo se dici di sì: allora il browser contatta quel sito e può aprirne una pagina nascosta. Come in una visita normale, quel sito vede il tuo indirizzo IP e può usare i suoi cookie. A noi non arriva nulla di tutto questo.",
        ],
      },
      {
        title: "Come cancellare tutto",
        text: [
          "Nelle impostazioni del browser cancella i dati di questo sito. Esci dal tuo account e perdi progressi, comandi, appunti e bozze non salvate. I dati sul server restano: come si cancellano è scritto in Privacy.",
        ],
      },
      { title: "Chi è il titolare", text: [OWNER_IT, "Chi ospita il sito: [da completare]. Va controllato che non aggiunga cookie suoi.", "Data di entrata in vigore: [da completare]."] },
    ],
    terms: [
      { title: "Chi offre il servizio", text: [OWNER_IT] },
      {
        title: "Che cos'è SkillEscape",
        text: [
          "Un sito con cui le aziende invitano i candidati a giocare un'escape room 3D sul loro mestiere e leggono com'è andata.",
          "Ci sono anche una demo, le lezioni di «Impara giocando» e una guida con l'intelligenza artificiale. Si usano senza account.",
        ],
      },
      {
        title: "Account",
        text: [
          "Chi gioca non ha bisogno di un account: basta il link d'invito.",
          "L'area aziende si apre dopo una richiesta, che controlla chi gestisce la piattaforma. Il titolare dell'azienda può invitare colleghi e sceglie che cosa possono fare.",
          "La password è personale e va tenuta segreta. Un account utente si può eliminare dalla propria area.",
        ],
      },
      {
        title: "La prova",
        text: [
          "Il link d'invito vale 7 giorni e una sola partita. Prima di iniziare si legge l'informativa e si dà il consenso: senza, la prova non parte.",
          "Si gioca a schermo intero, dove c'è. Chi ne esce ha 30 secondi per rientrare, poi la prova termina. Il menu di pausa non ferma il tempo.",
          "Il punteggio lo calcola il server da enigmi risolti, errori e aiuti. È un supporto: decide una persona dell'azienda. Il candidato può chiedere una revisione.",
        ],
      },
      {
        title: "Che cosa scrive l'azienda",
        text: [
          "L'azienda può scrivere stanze sue. Prima di pubblicarle conferma che riguardano la mansione e non chiedono dati personali.",
          "Diritti sui contenuti del sito e su quelli scritti dalle aziende: [da completare].",
        ],
      },
      {
        title: "Intelligenza artificiale",
        text: [
          "La guida e «Crea con l'IA» rispondono con un modello di intelligenza artificiale e possono sbagliare. Le bozze di stanze si rileggono prima di pubblicarle. Il punteggio dei candidati non lo calcola un modello di IA.",
        ],
      },
      {
        title: "Impara giocando",
        text: ["Le lezioni sono un allenamento. Non sono formazione obbligatoria sulla sicurezza e non danno attestati o abilitazioni."],
      },
      {
        title: "Prezzi",
        text: [
          "Chi gioca non paga mai. Oggi non pagano nemmeno le aziende. Dal 30 aprile 2027 alle aziende serve un abbonamento annuale: i prezzi sono nella home.",
          "Modo di pagare, rinnovo, disdetta e rimborsi: [da completare].",
        ],
      },
      {
        title: "Dati personali",
        text: ["Che cosa si raccoglie, perché e per quanto tempo è scritto in Privacy. Che cosa resta nel browser è scritto in Cookie."],
      },
      {
        title: "Ancora da scrivere con un legale",
        text: [
          "Responsabilità e garanzie: [da completare].",
          "Sospensione e chiusura degli account: [da completare].",
          "Legge applicabile e foro competente: [da completare].",
          "Come si cambiano questi termini e data di entrata in vigore: [da completare].",
        ],
      },
    ],
  },
  en: {
    draft: "Draft to be reviewed by a lawyer: it is not valid yet",
    note: "It describes how the site works today. Points marked [to be completed] are still missing. This is a courtesy translation: the Italian text is the authoritative version.",
    cookie: [
      {
        title: "In short",
        text: [
          "The site uses no cookies. There are no ads, no visit statistics and no third-party tools that follow you.",
          "Some things stay in your browser's storage so that the site works the way you ask it to. They are listed below.",
          "This is why there is no banner asking for consent: a lawyer still has to confirm this point.",
        ],
      },
      {
        title: "What stays in your browser until you delete it",
        text: [],
        table: {
          columns: ["What", "What it is for", "How long it stays"],
          rows: [
            ["Login to your area, the company area or the admin area (candidateToken, companyToken, adminToken)", "To keep you logged in. It is sent to our server with each request", "Until you log out. It stops working anyway after 12 hours, 4 for the admin area"],
            ["Chosen language (skillescape.lang)", "To show you the pages in your language", "Until you change it"],
            ["The key of your AI model, if you enter one (skillescape.byok)", "To use your model with the guide and with 'Crea con l'IA' (create with AI). The server passes it to the provider you chose and does not save it", "Until you remove it or log out"],
            ["Progress in 'Learn by playing' (skillescape.learn)", "To resume the lesson and suggest a review", "Until you delete it from the lessons page"],
            ["Game controls: sensitivity, keys, music (escape.settings, escape.binds, escape.music)", "To keep your choices in the game", "Until you delete them"],
            ["Companies only: notes about a candidate (co-notes)", "To write notes for the interview. Only people using this browser see them", "Until you delete them, or delete the candidate from this browser"],
            ["Companies only: reports already opened and first steps done (co-seen, co-onboard)", "To mark new results and what is left to try", "Until you delete them"],
          ],
        },
      },
      {
        title: "What goes away when you close the tab",
        text: [],
        table: {
          columns: ["What", "What it is for", "How long it stays"],
          rows: [
            ["Game events not sent yet (telemetry:queue)", "Not to lose them if the network drops. They are the data explained in the information notice", "Until they reach the server"],
            ["Game started in this tab (playing)", "To resume the test after a reload", "While the tab is open"],
            ["Job ad pasted on the home page (skillescape.annuncio)", "To take it to the guide", "Until the guide reads it"],
            ["The company's room drafts (ai-rooms, room-draft)", "Not to lose work if you change page or have to log in again", "Until you save or resume them"],
            ["Email verification code and team invite (verifyCode, teamInvite)", "To find them again after logging in", "Until they are used"],
          ],
        },
      },
      {
        title: "Other people's sites",
        text: [
          "In the guide you can connect the agents of another site. It only happens if you say yes: your browser then contacts that site and may open a hidden page of it. As in a normal visit, that site sees your IP address and can use its own cookies. None of this reaches us.",
        ],
      },
      {
        title: "How to delete everything",
        text: [
          "In your browser settings, delete the data of this site. You are logged out and lose progress, controls, notes and unsaved drafts. Data on the server stays: Privacy explains how to have it deleted.",
        ],
      },
      { title: "Who is responsible", text: [OWNER_EN, "Who hosts the site: [to be completed]. We still have to check that it adds no cookies of its own.", "Date of entry into force: [to be completed]."] },
    ],
    terms: [
      { title: "Who offers the service", text: [OWNER_EN] },
      {
        title: "What SkillEscape is",
        text: [
          "A site where companies invite candidates to play a 3D escape room about their job and read how it went.",
          "There are also a demo, the 'Learn by playing' lessons and a guide that uses artificial intelligence. You can use them without an account.",
        ],
      },
      {
        title: "Accounts",
        text: [
          "Players don't need an account: the invite link is enough.",
          "The company area opens after a request, which the platform operator checks. The company owner can invite colleagues and chooses what they can do.",
          "The password is personal and must be kept secret. A user account can be deleted from its own area.",
        ],
      },
      {
        title: "The test",
        text: [
          "The invite link lasts 7 days and works for one game. Before starting, the player reads the information notice and gives consent: without it, the test does not start.",
          "The game runs in full screen, where available. Anyone who leaves it has 30 seconds to come back, then the test ends. The pause menu doesn't stop the clock.",
          "The server works out the score from puzzles solved, mistakes and hints. It is a support: a person at the company decides. The candidate can ask for a review.",
        ],
      },
      {
        title: "What the company writes",
        text: [
          "The company can write its own rooms. Before publishing them it confirms that they are about the job and do not ask for personal data.",
          "Rights over the site's content and over what companies write: [to be completed].",
        ],
      },
      {
        title: "Artificial intelligence",
        text: [
          "The guide and 'Crea con l'IA' (create with AI) answer with an artificial intelligence model and can make mistakes. Room drafts must be read again before publishing. Candidates' scores are not worked out by an AI model.",
        ],
      },
      {
        title: "Learn by playing",
        text: ["The lessons are practice. They are not mandatory safety training and give no certificates or licences."],
      },
      {
        title: "Prices",
        text: [
          "Players never pay. Today companies don't pay either. From 30 April 2027 companies need a yearly subscription: prices are on the home page.",
          "How to pay, renewal, cancellation and refunds: [to be completed].",
        ],
      },
      {
        title: "Personal data",
        text: ["Privacy says what is collected, why and for how long. Cookies says what stays in the browser."],
      },
      {
        title: "Still to be written with a lawyer",
        text: [
          "Liability and warranties: [to be completed].",
          "Suspension and closure of accounts: [to be completed].",
          "Governing law and place of jurisdiction: [to be completed].",
          "How these terms change and their date of entry into force: [to be completed].",
        ],
      },
    ],
  },
};
