// Guida al colloquio: domande suggerite da regole statiche, a partire dai risultati della prova.
// Sono spunti per una conversazione, non giudizi. Nessuna domanda su vita privata o stati d'animo.
import { skillName } from "./format";
import { neverOpened } from "./rooms";
import type { CandidateDetail } from "./types";

export interface InterviewQuestion {
  text: string;
  link: string;
  /** segni di una risposta solida */
  listen: string[];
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
  "strutture-dati": "Devi tenere molti elementi e cercarli spesso: come scegli la struttura dati?",
  algoritmi: "Ti descrivo un problema su un elenco di dati: come costruisci i passi per risolverlo?",
  ricorsione: "Ti mostro una funzione che richiama sé stessa: come segui che cosa succede?",
  impianti: "Un punto dell'impianto ha poca pressione: come procedi per capire il motivo?",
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
  "strutture-dati": "Racconta un caso in cui hai cambiato struttura dati: che cosa è migliorato e che cosa no?",
  algoritmi: "Come controlli che un algoritmo funzioni anche nei casi limite?",
  ricorsione: "Quando preferisci un ciclo alla ricorsione, e perché?",
  impianti: "Racconta un impianto che hai controllato o rifatto: quali prove hai fatto prima di consegnarlo?",
  circuiti: "Come spiegheresti a un apprendista lo schema di un circuito su cui hai lavorato?",
  calcolo: "Quali verifiche fai su un dimensionamento prima di considerarlo definitivo?",
  normativa: "Come ti tieni aggiornato sulle norme e come le applichi quando il cliente chiede altro?",
  diagnosi: "Racconta un guasto difficile da trovare: quali misure hai fatto e in che ordine?",
  precisione: "Quali abitudini ti aiutano a tenere in ordine documenti e registrazioni?",
  controllo: "Racconta un errore trovato durante un controllo: che cosa ti ha insospettito e come l'hai corretto?",
  pianificazione: "Racconta un piano che hai dovuto rifare a metà lavoro: che cosa hai cambiato e come hai scelto?",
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
  pianificazione: "Devi preparare il calendario di un lavoro con attività che dipendono una dall'altra: da dove parti?",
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
  "project-manager": {
    calcolo: "A metà progetto hai speso più del previsto: di quali dati hai bisogno per stimare il costo finale?",
    controllo: "Il rapporto dice che va tutto bene, ma due consegne sono in ritardo: da dove parti per capire?",
    precisione: "Come tieni aggiornati piano, rischi e decisioni senza versioni diverse in giro?",
    logica: "Due attività vogliono la stessa persona negli stessi giorni: come ragioni per decidere?",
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
  "project-manager": {
    calcolo: "Racconta una stima che si è rivelata sbagliata: come l'hai corretta e che cosa hai cambiato dopo?",
    controllo: "Racconta un ritardo che hai visto prima degli altri: quale segnale hai seguito?",
    priorita: "Racconta una richiesta di modifica che hai rifiutato o rimandato: come l'hai spiegata al cliente?",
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

// Che cosa ascoltare: segni di metodo, mai di carattere o stato d'animo.
const LISTEN: Record<string, string[]> = {
  "lettura-codice": ["segue il codice un passo alla volta", "tiene traccia dei valori", "controlla il risultato su un esempio"],
  debug: ["riproduce il problema prima di cambiare il codice", "restringe la causa con una prova alla volta", "verifica che la correzione funzioni"],
  logica: ["divide il problema in passi", "dice quali ipotesi esclude e perché", "controlla la conclusione"],
  sicurezza: ["nomina il rischio concreto", "dice che cosa controlla prima di agire", "si ferma se non è sicuro"],
  complessita: ["dice come cresce il lavoro quando crescono i dati", "propone di misurare", "spiega il compromesso scelto"],
  "strutture-dati": ["parte dalle operazioni più frequenti", "confronta almeno due strutture", "dice i limiti della scelta"],
  algoritmi: ["chiarisce dati in ingresso e risultato atteso", "descrive i passi in ordine", "prova i casi limite"],
  ricorsione: ["indica quando la funzione si ferma", "segue le chiamate con un esempio piccolo", "dice quando userebbe un ciclo"],
  git: ["guarda le differenze prima di unire", "parla con chi ha scritto l'altra modifica", "prova il codice dopo l'unione"],
  asincrono: ["distingue ciò che parte subito da ciò che aspetta", "dice l'ordine e come lo controlla", "gestisce il caso di errore"],
  sql: ["chiarisce quali righe servono", "costruisce la richiesta per passi", "controlla il risultato su pochi dati"],
  http: ["guarda codice di stato e risposta", "separa problemi di chi chiama e di chi risponde", "riprova con una richiesta minima"],
  concorrenza: ["indica il dato condiviso", "descrive l'ordine di eventi che crea il problema", "propone come evitarlo e a che costo"],
  architettura: ["parte dalle esigenze", "assegna una responsabilità a ogni parte", "dice che cosa sacrifica"],
  incidenti: ["limita prima il danno", "avvisa le persone giuste", "cerca la causa dopo il ripristino"],
  circuiti: ["legge lo schema in ordine", "dice che cosa succede a ogni comando", "indica come lo verifica"],
  calcolo: ["elenca i dati che servono", "spiega i passaggi", "controlla il risultato"],
  normativa: ["dice quale regola si applica", "sa dove controllarla", "non inventa se non la ricorda"],
  diagnosi: ["parte dai controlli più semplici", "dice che cosa misura e perché", "si ferma se non è sicuro"],
  precisione: ["ha un controllo ripetibile", "segna ciò che ha già fatto", "rilegge prima di consegnare"],
  controllo: ["confronta le fonti", "isola dove nasce la differenza", "corregge e lascia traccia"],
  pianificazione: ["elenca attività e dipendenze", "distingue ciò che sposta la fine da ciò che ha margine", "controlla chi è disponibile"],
  priorita: ["chiede scadenze ed effetti", "spiega l'ordine scelto", "avvisa chi deve aspettare"],
  comprensione: ["riassume la richiesta", "fa domande su ciò che manca", "risponde a ogni punto"],
  impianti: ["parte dai controlli più semplici", "chiude l'acqua quando serve prima di intervenire", "prova la tenuta alla fine"],
  reti: ["prova un collegamento alla volta", "dice che cosa si aspetta da ogni prova", "controlla che il resto funzioni ancora"],
};
const LISTEN_ANY = ["spiega che cosa ha fatto, in ordine", "porta un esempio concreto", "dice come controllerebbe il risultato"];
const LISTEN_EVENT = ["racconta che cosa è successo", "dice quali strumenti o appunti usa di solito", "spiega come si è organizzato"];

export const SCALE = [
  { vote: 1, text: "non sa da dove partire" },
  { vote: 3, text: "arriva con qualche aiuto" },
  { vote: 5, text: "spiega il metodo e come controlla il risultato" },
];

// Uguali per tutti i candidati: servono a confrontare le risposte.
const COMMON: InterviewQuestion[] = [
  { text: "Come hai scelto da quale enigma partire e come hai organizzato il tempo?", link: "Tutta la prova", listen: ["dice con quale criterio ha scelto", "sa quando ha cambiato piano", "spiega come ha usato il tempo"] },
  { text: "Qual è stato l'enigma più impegnativo per te e come lo hai affrontato?", link: "Tutta la prova", listen: LISTEN_ANY },
  { text: "C'è qualcosa della prova che vorresti spiegare o rifare con più calma?", link: "Tutta la prova", listen: ["indica un punto preciso", "dice che cosa farebbe di diverso", "spiega come lo controllerebbe"] },
];

/** Tre domande uguali per tutti, tre dai risultati di questa persona, le altre a parte. */
export function buildInterview(d: CandidateDetail): { common: InterviewQuestion[]; personal: InterviewQuestion[]; other: InterviewQuestion[] } {
  const priority: InterviewQuestion[] = [];
  const deeper: InterviewQuestion[] = [];
  const puzzles = d.puzzles ?? [];
  const ownRooms = new Set([...(d.rooms ?? []), ...(d.candidate.customGame?.rooms ?? [])].flatMap((r) => (r.custom ? [r.id] : [])));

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
      list.push({ text, link: lk, listen: LISTEN[p.skill] ?? LISTEN_ANY });
    }
  }

  // Domanda sulle stanze: prima quella scaduta, poi quella in cui la prova si è chiusa
  const rooms = d.rooms ?? [];
  const open = rooms.find((r) => r.status === "timeout") ?? rooms.find((r) => r.status !== "solved");
  if (open) {
    priority.unshift({
      text: open.status === "timeout"
        ? `Non hai risolto la stanza ${open.title}: cosa l'ha resa difficile e come l'avresti affrontata con più tempo?`
        : `La prova si è chiusa ${neverOpened(open.status) ? "prima della" : "nella"} stanza ${open.title}: che cosa è successo?`,
      link: "Stanze risolte",
      listen: LISTEN_ANY,
    });
  } else if (rooms.length > 1) {
    priority.unshift({ text: "Hai risolto tutte le stanze: quale ti ha richiesto più ragionamento e perché?", link: "Stanze risolte", listen: LISTEN_ANY });
  }

  const a = d.metrics?.anomalies;
  if (a && a.focusLostCount > 0) {
    priority.push({
      text: `Durante la prova la finestra è stata lasciata ${a.focusLostCount === 1 ? "una volta" : "alcune volte"}: c'è stato qualche problema tecnico o di contesto?`,
      link: "Anomalia: uscite dalla finestra",
      listen: LISTEN_EVENT,
    });
  }
  if (a && a.pasteCount > 0) {
    priority.push({
      text: "Nella prova sono stati incollati dei testi: nel lavoro usi appunti o frammenti di riferimento? Come li gestisci?",
      link: "Anomalia: incolla",
      listen: LISTEN_EVENT,
    });
  }

  const own = [...priority, ...deeper];
  return { common: COMMON, personal: own.slice(0, 3), other: own.slice(3) };
}
