// Guida al colloquio: domande suggerite da regole statiche, a partire dai risultati della prova.
// Sono spunti per una conversazione, non giudizi. Nessuna domanda su vita privata o stati d'animo.
import { skillName } from "./format";
import { DEV_ROOMS, detailRoomTitle } from "./rooms";
import type { CandidateDetail } from "./types";

export interface InterviewQuestion {
  text: string;
  link: string;
}

const STRUGGLE: Record<string, string> = {
  p1: "Ti mostro uno snippet breve: come ragioni, riga per riga, per capire cosa stampa?",
  p2: "Ti mostro un ciclo che non termina: come procederesti per trovare il problema?",
  p3: "Come descriveresti a parole i passi della ricerca binaria e perché serve un elenco ordinato?",
  p4: "Con due cicli annidati, come tieni traccia dei valori per calcolare il risultato a mano?",
  p5: "Hai un log di errore con più righe: come colleghi ciascuna riga alla sua possibile causa?",
};

const DEEPER: Record<string, string> = {
  p1: "Come cambierebbe il risultato dello snippet se modificassimo la condizione? Come lo verificheresti?",
  p2: "Oltre alla correzione, come faresti in modo che un errore simile non si ripresenti (test, controlli)?",
  p3: "Che costo ha la ricerca binaria rispetto a quella lineare, e in quali casi non conviene?",
  p4: "Come cambierebbe il tempo di esecuzione se i cicli annidati lavorassero su un input molto più grande?",
  p5: "Ricordi un caso in cui hai risalito alla causa di un crash partendo dai log? Quali indizi hai usato?",
};

// Domande per competenza, per gli enigmi estratti della versione 2 (gli id non sono fissi).
const SKILL_STRUGGLE: Record<string, string> = {
  "lettura-codice": "Ti mostro un frammento di codice: come ragioni, passo dopo passo, per capire cosa fa?",
  debug: "Hai un programma che non si comporta come previsto: come procedi per isolare il problema?",
  logica: "Come scomponi un problema di logica in passi più piccoli prima di risolverlo?",
  sicurezza: "Ti descrivo una funzione che riceve dati dagli utenti: quali rischi controlli e in che ordine?",
  complessita: "Come stimi se un pezzo di codice reggerà quando i dati diventano molti di più?",
  git: "Due persone hanno modificato gli stessi file: come procedi per unire il lavoro senza perdere nulla?",
  asincrono: "Come ricostruisci l'ordine in cui vengono eseguite operazioni asincrone?",
  sql: "Ti mostro una richiesta sui dati: come costruisci la query e come controlli il risultato?",
  http: "Una chiamata a un servizio web non va a buon fine: da dove parti per capire il motivo?",
  concorrenza: "Due operazioni modificano lo stesso dato nello stesso momento: come riconosci il problema?",
  architettura: "Come decidi in quali parti dividere un servizio e quali responsabilità dare a ciascuna?",
  incidenti: "Un servizio in produzione smette di rispondere: quali sono i tuoi primi passi e chi avvisi?",
};
const SKILL_DEEPER: Record<string, string> = {
  "lettura-codice": "Ripensando a uno dei frammenti letti, come verificheresti la tua risposta senza eseguire il codice?",
  debug: "Ricordi un bug difficile che hai risolto? Quali indizi hai usato e come hai evitato che si ripresentasse?",
  logica: "Come spiegheresti a un collega il ragionamento che ti ha portato alla soluzione di logica?",
  sicurezza: "Ricordi un rischio di sicurezza che hai trovato nel codice? Come l'hai gestito e comunicato?",
  complessita: "Quando accetteresti una soluzione più lenta ma più semplice da mantenere?",
  git: "Quali abitudini segui con commit e rami per rendere più facile il lavoro dei colleghi?",
  asincrono: "Come gestisci il caso in cui una di più operazioni asincrone fallisce?",
  sql: "Una query diventa lenta con molti dati: come indaghi e cosa valuteresti di cambiare?",
  http: "Come progetteresti le risposte di errore di un'API perché chi la usa capisca cosa fare?",
  concorrenza: "Quali strumenti useresti per evitare conflitti tra operazioni concorrenti, e con quali costi?",
  architettura: "Racconta una scelta di progettazione che oggi faresti diversamente: perché?",
  incidenti: "Dopo aver risolto un incidente, cosa fai perché non si ripeta?",
  circuiti: "Come spiegheresti a un apprendista lo schema di un circuito su cui hai lavorato?",
  calcolo: "Quali verifiche fai su un dimensionamento prima di considerarlo definitivo?",
  normativa: "Come ti tieni aggiornato sulle norme e come le applichi quando il cliente chiede altro?",
  diagnosi: "Racconta un guasto difficile da trovare: quali misure hai fatto e in che ordine?",
  precisione: "Quali abitudini ti aiutano a tenere in ordine documenti e registrazioni?",
  controllo: "Racconta un errore trovato durante un controllo: che cosa ti ha insospettito e come l'hai corretto?",
  priorita: "Racconta una chiusura o una scadenza difficile: come hai diviso il lavoro?",
  comprensione: "Racconta una richiesta che all'inizio sembrava chiedere altro: quali domande hai fatto per chiarirla?",
  reti: "Racconta una rete che hai progettato o rimesso in ordine: quali scelte rifaresti e quali no?",
};

// Competenze degli altri ruoli senza corrispondente tra quelle dello sviluppatore.
Object.assign(SKILL_STRUGGLE, {
  circuiti: "Ti mostro lo schema di un circuito: come lo leggi per capire cosa succede azionando i comandi?",
  calcolo: "Devi dimensionare una linea: di quali dati hai bisogno e come procedi con i calcoli?",
  normativa: "Hai un dubbio su cosa richiede la norma per un lavoro: come lo risolvi prima di procedere?",
  diagnosi: "Un impianto si guasta in modo intermittente: come procedi per trovare la causa?",
  precisione: "Devi registrare molti documenti simili in poco tempo: come eviti errori e doppioni?",
  controllo: "Due saldi che dovrebbero coincidere non tornano: da dove parti per trovare la differenza?",
  priorita: "Arrivano insieme più scadenze e una richiesta urgente: come decidi da cosa partire e chi avvisi?",
  reti: "Un computer non raggiunge il server ma va su internet: quali prove fai, e in che ordine?",
  comprensione: "Un cliente scrive un messaggio lungo con più domande: come ti assicuri di aver capito e di rispondere a tutte?",
});

// Le stesse competenze, in giochi diversi, parlano di lavori diversi.
const ROLE_STRUGGLE: Record<string, Record<string, string>> = {
  sistemista: {
    calcolo: "Devi dividere una rete in più sottoreti: di quali dati hai bisogno e come verifichi il risultato?",
    diagnosi: "La rete cade solo ogni tanto: come procedi per trovare la causa?",
    sicurezza: "Arriva una rete per gli ospiti: che cosa fai perché non raggiungano i dati dell'azienda?",
    priorita: "Si fermano insieme la posta e la stampante della direzione: da cosa parti e chi avvisi?",
  },
  elettricista: {
    logica: "Un comando non fa quello che dovrebbe: come ragioni per escludere le cause una alla volta?",
    sicurezza: "Prima di mettere le mani su un impianto, quali controlli fai e perché?",
  },
  contabile: {
    logica: "Hai più indizi su una registrazione sbagliata: come ragioni per escludere le ipotesi una alla volta?",
    calcolo: "Devi calcolare un'imposta o un saldo: di quali dati hai bisogno e come verifichi il risultato?",
    normativa: "Hai un dubbio su un termine o su un obbligo fiscale: dove controlli prima di procedere?",
  },
  personalizzato: {
    sicurezza: "Prima di iniziare un lavoro che può essere pericoloso, quali controlli fai e perché?",
    diagnosi: "Qualcosa smette di funzionare solo ogni tanto: come procedi per trovare la causa?",
    calcolo: "Devi fare un calcolo che serve a un collega: di quali dati hai bisogno e come verifichi il risultato?",
    normativa: "Hai un dubbio su che cosa prevede una regola: dove controlli prima di procedere?",
    controllo: "Due informazioni che dovrebbero coincidere sono diverse: da dove parti per capire quale è giusta?",
    precisione: "Devi seguire una procedura con molti passaggi: come eviti di saltarne uno?",
    comprensione: "Ricevi una richiesta lunga e poco chiara: come ti assicuri di aver capito che cosa serve?",
  },
  assistenza: {
    precisione: "Devi seguire una procedura con molti passaggi mentre parli con il cliente: come eviti di saltarne uno?",
    controllo: "Quello che dice il cliente e quello che c'è nella scheda non coincidono: come procedi?",
    priorita: "Hai più richieste aperte con scadenze diverse: come decidi quale prendere per prima?",
    calcolo: "Un cliente rende solo una parte dell'ordine: di quali dati hai bisogno per calcolare il rimborso?",
    normativa: "Una persona chiede informazioni sull'ordine di un'altra: come decidi che cosa puoi dire?",
    logica: "Arrivano molte segnalazioni simili nello stesso giorno: come ragioni per trovare la causa comune?",
  },
};
const ROLE_DEEPER: Record<string, Record<string, string>> = {
  sistemista: {
    calcolo: "Come decidi quanto spazio lasciare agli indirizzi di una rete che crescerà?",
    diagnosi: "Racconta un guasto di rete difficile da trovare: quali prove hai fatto e in che ordine?",
    sicurezza: "Ricordi una regola di accesso che hai tolto o ristretto? Come hai scoperto che era troppo larga?",
    normativa: "Come decidi chi va avvisato, ed entro quando, se dei dati personali finiscono fuori?",
  },
  elettricista: {
    logica: "Come spiegheresti a un collega il ragionamento con cui hai escluso le ipotesi sbagliate?",
    sicurezza: "Ricordi una situazione di cantiere in cui hai fermato un lavoro per sicurezza? Come l'hai gestita?",
  },
  contabile: {
    logica: "Come spiegheresti a un collega il ragionamento con cui hai trovato la registrazione sbagliata?",
    calcolo: "Quali controlli fai su un conteggio prima di consegnarlo o di pagare?",
    normativa: "Come ti tieni aggiornato sulle regole fiscali e come le spieghi a chi non è del mestiere?",
  },
  personalizzato: {
    sicurezza: "Ricordi una situazione in cui hai fermato un lavoro per sicurezza? Come l'hai gestita?",
    diagnosi: "Racconta un guasto o un errore difficile da trovare: quali verifiche hai fatto e in che ordine?",
    calcolo: "Quali controlli fai su un calcolo prima di considerarlo definitivo?",
    normativa: "Come ti tieni aggiornato sulle regole del tuo lavoro e come le applichi quando qualcuno chiede altro?",
  },
  assistenza: {
    precisione: "Che cosa scrivi nella nota di una pratica perché un collega possa continuarla senza richiamare il cliente?",
    controllo: "Racconta un errore che hai trovato prima che arrivasse al cliente: come te ne sei accorto?",
    priorita: "Racconta una giornata con molte più richieste del solito: come hai diviso il lavoro?",
    calcolo: "Come spieghi a un cliente, passo per passo, un rimborso diverso da quello che si aspettava?",
    normativa: "Un cliente chiede un'eccezione a una regola aziendale: come spieghi la regola e a chi ti rivolgi se il caso non è previsto?",
    logica: "Racconta un problema che si ripeteva: come hai trovato la causa e che cosa è cambiato dopo?",
  },
};

const MAX = 6;
const MIN = 4;

export function buildInterviewQuestions(d: CandidateDetail): InterviewQuestion[] {
  const priority: InterviewQuestion[] = [];
  const deeper: InterviewQuestion[] = [];
  const puzzles = d.puzzles ?? [];
  const ownRooms = new Set([...(d.rooms ?? []), ...(d.candidate.customGame?.rooms ?? [])].flatMap((r) => (r.custom ? [r.id] : [])));
  const skillOf = new Map<InterviewQuestion, string>();

  for (const p of puzzles) {
    const role = p.roomId && ownRooms.has(p.roomId) ? "personalizzato" : (d.candidate.role ?? "");
    const n = /^p(\d+)$/.exec(p.puzzleId)?.[1] ?? String(p.level);
    const link = `Enigma ${n} (${skillName(p.skill)})`;
    const hard = !p.solved || p.wrongAttempts >= 2 || p.hintsUsed >= 2;
    const old = /^p\d+$/.test(p.puzzleId);
    const sNo = old ? STRUGGLE[p.puzzleId] : ROLE_STRUGGLE[role]?.[p.skill] ?? SKILL_STRUGGLE[p.skill];
    const dNo = old ? DEEPER[p.puzzleId] : ROLE_DEEPER[role]?.[p.skill] ?? SKILL_DEEPER[p.skill];
    const lk = old ? link : `Enigma «${p.title}» (${skillName(p.skill)})`;
    // Con enigmi estratti la stessa competenza può ripetersi: una sola domanda per competenza e tipo.
    const list = hard ? priority : deeper;
    const text = hard ? sNo : p.solved ? dNo : undefined;
    if (text && !list.some((q) => q.text === text)) {
      const question = { text, link: lk };
      list.push(question);
      skillOf.set(question, p.skill);
    }
  }

  // Domanda sul livello raggiunto (versione 2).
  const lv = d.levelReached;
  const open = d.candidate.customGame ? d.rooms?.find((r) => r.status !== "solved") : undefined;
  if (open) {
    priority.unshift({
      text: `Non hai risolto la stanza ${open.title}: cosa l'ha resa difficile e come l'avresti affrontata con più tempo?`,
      link: "Stanze risolte",
    });
  } else if (lv != null && !d.candidate.customGame) {
    const last = DEV_ROOMS.length;
    priority.unshift({
      text:
        lv >= last
          ? "Hai risolto tutte le stanze: quale ti ha richiesto più ragionamento e perché?"
          : lv === 0
            ? "Non sei riuscito a chiudere nessuna stanza: cosa ti ha frenato all'inizio e come procederesti con più tempo?"
            : `Ti sei fermato al livello ${lv} (${detailRoomTitle(d, lv)}): cosa ha reso più difficile la stanza successiva e come l'avresti affrontata con più tempo?`,
      link: "Livello raggiunto",
    });
  }

  const a = d.metrics?.anomalies;
  if (a && a.focusLostCount > 0) {
    priority.push({
      text: `Durante la prova la finestra è stata lasciata ${a.focusLostCount === 1 ? "una volta" : "alcune volte"}: c'è stato qualche problema tecnico o di contesto?`,
      link: "Anomalia: uscite dalla finestra",
    });
  }
  if (a && a.pasteCount > 0) {
    priority.push({
      text: "Nella prova sono stati incollati dei testi: nel lavoro usi appunti o frammenti di riferimento? Come li gestisci?",
      link: "Anomalia: incolla",
    });
  }

  const general: InterviewQuestion[] = [
    { text: "Come hai scelto da quale enigma partire e come hai organizzato il tempo?", link: "Ordine degli enigmi" },
    { text: "Qual è stato l'enigma più impegnativo per te e come lo hai affrontato?", link: "Tutti gli enigmi" },
    { text: "C'è qualcosa della prova che vorresti spiegare o rifare con più calma?", link: "Tutta la prova" },
  ];

  const out = [...priority, ...deeper, ...general];
  // Oltre il massimo passa solo la prima domanda di una competenza ancora scoperta.
  const covered = new Set<string>();
  const sliced = out.filter((q, i) => {
    const skill = skillOf.get(q);
    const uncovered = skill != null && !covered.has(skill);
    if (skill) covered.add(skill);
    return i < MAX || uncovered;
  });
  return sliced.length >= MIN ? sliced : out.slice(0, MIN);
}
