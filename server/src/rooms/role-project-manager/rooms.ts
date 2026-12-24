// Le 5 stanze del ruolo "project-manager" (prove pratiche = data.view, teoriche = senza view).
// ATTENZIONE: i contenuti vanno controllati da una persona del mestiere prima dell'uso con candidati veri.
// Regole, soglie e formule stanno sempre nel testo: nessuna norma, nessun metodo o certificazione da conoscere prima.
// Aziende, persone e importi sono inventati. Le soluzioni e gli aiuti stanno SOLO qui: toPublicRoom (catalog.ts) non li copia mai.
// I conti, gli ordini e le condizioni degli enigmi sono rifatti in project-manager.test.ts.
import type { Puzzle, Room, SceneProp } from "../types.js";
import { E, H, W, choice, door, match, numeric, sequence, slot } from "../build.js";

/** Importo in euro: accetta lo scarto di un centesimo. */
const euro = (h: Parameters<typeof numeric>[0], value: number, view?: "calculator") => numeric(h, value, "€", view, 0.01);

// ---------------------------------------------------------------- Livello 1: Assistente di progetto
const assistente: Puzzle[] = [
  // PRATICHE
  match(H("pm-1-01", 1, "comprensione", "Ogni nota al suo posto", "Regole: il piano dice quando si fanno le attività; il registro dei rischi raccoglie ciò che potrebbe succedere; il registro dei problemi ciò che è già successo; il verbale ciò che si è deciso in riunione. Collega ogni nota al suo documento.", "Chiediti se la nota parla di una data, di una possibilità, di un fatto o di una decisione.", "Un rischio diventa un problema solo quando succede davvero."),
    [["«I mobili si montano dal 4 all'8 maggio»", "Piano delle attività"], ["«Il corriere potrebbe arrivare in ritardo»", "Registro dei rischi"], ["«Stamattina la stampante si è rotta»", "Registro dei problemi"], ["«Il gruppo ha scelto il colore blu»", "Verbale della riunione"]], "ledger"),
  sequence(H("pm-1-02", 1, "pianificazione", "La mostra da allestire", "Regole: le pareti si dipingono solo a sala vuota; i pannelli si fissano alle pareti già dipinte; le foto si appendono ai pannelli; le luci si puntano sulle foto già appese. Metti in ordine le attività.", "Cerca l'attività che non deve aspettare nessun'altra.", "Ogni regola dice che cosa deve essere già pronto: seguile una alla volta."),
    ["Svuota la sala", "Dipingi le pareti", "Fissa i pannelli", "Appendi le foto", "Punta le luci"], "procedure"),
  choice(H("pm-1-03", 1, "controllo", "L'azione scritta bene", "Regola: ogni azione del verbale indica che cosa fare, una sola persona responsabile, chiamata per nome, e una data. Quale azione rispetta la regola?", "Controlla i tre elementi in ogni riga, uno per volta.", "Un ufficio non è una persona e «presto» non è una data."),
    ["Ordinare le sedie: Livia, appena possibile", "Ordinare le sedie: Livia, entro il 12 marzo", "Ordinare le sedie: Livia e Bruno, entro il 12 marzo", "Ordinare le sedie: ufficio acquisti, entro il 12 marzo"], 1, "documents"),
  // TEORICHE
  numeric(H("pm-1-04", 1, "pianificazione", "L'ultimo giorno di lavoro", "Un'attività dura 8 giorni lavorativi e comincia lunedì 4 maggio, che conta come primo giorno. Si lavora dal lunedì al venerdì e non ci sono feste. In quale giorno di maggio finisce?", "Conta i giorni sul calendario partendo dal lunedì compreso.", "Sabato e domenica si saltano."),
    13, "maggio"),
  choice(H("pm-1-05", 1, "logica", "Che cosa può partire?", "Un'attività può cominciare solo quando sono finite tutte quelle da cui dipende. Testi e preventivo sono finiti, le foto sono in corso, il resto non è cominciato. Quale attività può partire adesso?", "Per ogni attività controlla lo stato di tutte quelle da cui dipende.", "In corso non vuol dire finito."),
    ["Impaginazione: dipende da testi e foto", "Stampa: dipende da impaginazione e carta", "Spedizione: dipende da preventivo e stampa", "Ordine della carta: dipende da testi e preventivo"], 3),
  euro(H("pm-1-06", 1, "calcolo", "Quanto resta da spendere", "Il budget di un evento è di 5.000 €. Hai già pagato 1.250 € per la sala e 860 € per le stampe. Hai anche ordinato il rinfresco, 940 €, da pagare a fine mese. Quanti euro restano liberi per altre spese?", "Un ordine confermato impegna i soldi anche se non è ancora pagato.", "Somma tutte le uscite, fatte e promesse, poi toglile dal budget."),
    1950),
];

// ---------------------------------------------------------------- Livello 2: Coordinatore
const coordinatore: Puzzle[] = [
  // PRATICHE
  // 600 + 1.400 + 250 = 2.250; più 225.
  euro(H("pm-2-01", 2, "calcolo", "La stima a ore", "Per un sito servono 20 ore di grafica a 30 € l'ora, 40 ore di sviluppo a 35 € l'ora e 10 ore di prove a 25 € l'ora. Alla somma si aggiunge una riserva del 10% per gli imprevisti. Quanto vale la stima, riserva compresa?", "Calcola il costo di ogni lavoro e segna i tre risultati.", "La riserva si calcola sulla somma dei tre lavori."),
    2475, "calculator"),
  match(H("pm-2-02", 2, "priorita", "Il punteggio dei rischi", "Punteggio = probabilità × impatto, tutti e due da 1 a 5. Regola: fino a 4 il rischio si annota e basta; da 5 a 9 si controlla ogni settimana; da 10 a 15 si prepara un'azione; oltre 15 si avvisa la direzione. Collega ogni rischio a che cosa si fa.", "Calcola prima i quattro punteggi.", "Un impatto alto con poca probabilità può pesare meno di due valori medi."),
    [["Fornitore in ritardo: probabilità 4, impatto 5", "Si avvisa la direzione"], ["Pioggia il giorno della festa: probabilità 4, impatto 3", "Si prepara un'azione"], ["Cambio della sala: probabilità 2, impatto 4", "Si controlla ogni settimana"], ["Errore in un'insegna: probabilità 1, impatto 3", "Si annota e basta"]], "ledger"),
  // Settimana per settimana: 32 | 12, 30 | 14, 26 | 18 (ordine sbagliato), 12 | 32.
  choice(H("pm-2-03", 2, "pianificazione", "Le due settimane di Omar", "Omar ha 30 ore libere in ognuna delle due settimane. Deve fare il montaggio (18 ore), le prove (14 ore) e il rapporto (12 ore). Regola: le prove si fanno dopo il montaggio. Quale piano rispetta le ore e la regola?", "Somma le ore di ogni settimana e confrontale con quelle libere.", "Tra i piani che stanno nelle ore, controlla l'ordine di montaggio e prove."),
    ["Settimana 1: montaggio e prove. Settimana 2: rapporto.", "Settimana 1: prove e rapporto. Settimana 2: montaggio.", "Settimana 1: montaggio e rapporto. Settimana 2: prove.", "Settimana 1: rapporto. Settimana 2: montaggio e prove."], 2, "documents"),
  // TEORICHE
  choice(H("pm-2-04", 2, "comprensione", "L'avviso di ritardo", "Regola: un avviso di ritardo al cliente dice la nuova data, il motivo e che cosa deve fare il cliente, con la sua scadenza. Quale avviso è completo?", "Cerca in ogni avviso i tre elementi, uno per volta.", "Dire che c'è un ritardo non è dire la nuova data."),
    ["Nuova consegna il 14 aprile: macchina guasta. Approvi la bozza entro il 3 aprile.", "Nuova consegna il 14 aprile: macchina guasta. Le scriveremo presto altre notizie.", "La consegna slitta di qualche giorno: macchina guasta. Approvi la bozza entro il 3 aprile.", "Nuova consegna il 14 aprile. Approvi la bozza entro il 3 aprile e ci scriva per ogni dubbio."], 0),
  // Rilievi 3, poi mobili 5 e impianto 4 insieme, poi montaggio 2: 3 + 5 + 2.
  numeric(H("pm-2-05", 2, "pianificazione", "La durata più breve", "Rilievi: 3 giorni. Mobili: 5 giorni, dopo i rilievi. Impianto: 4 giorni, dopo i rilievi. Montaggio: 2 giorni, dopo mobili e impianto. Mobili e impianto si possono fare insieme. Quanti giorni servono almeno in tutto?", "Le attività fatte insieme non si sommano.", "Il montaggio aspetta la più lunga delle due attività che lo precedono."),
    10, "giorni"),
  // Budget a Rita (l'unica che resta), calendario a Ivo, verbali ad Ada.
  choice(H("pm-2-06", 2, "logica", "Tre persone, tre compiti", "Ada, Ivo e Rita si dividono budget, calendario e verbali: un compito a testa. Ada non segue il budget. Ivo non segue né il budget né i verbali. Chi segue i verbali?", "Trova prima il compito che può andare a una sola persona.", "Dopo ogni compito assegnato, guarda che cosa resta agli altri."),
    ["Ivo", "Rita", "Ada", "Non si può stabilire"], 2),
];

// ---------------------------------------------------------------- Livello 3: Project manager
const manager: Puzzle[] = [
  // PRATICHE
  // 45% di 40.000 = 18.000; 18.000 - 16.200.
  euro(H("pm-3-01", 3, "calcolo", "Il lavoro fatto e i soldi spesi", "Un progetto ha un budget di 40.000 €. È completo al 45% e finora è costato 16.200 €. Valore guadagnato = percentuale completata × budget. Scostamento dei costi = valore guadagnato - costo reale. Quanto vale lo scostamento?", "Trova prima quanto vale, in euro, il lavoro completato.", "Segui l'ordine della seconda formula: il costo reale è ciò che si toglie."),
    1800, "calculator"),
  sequence(H("pm-3-02", 3, "precisione", "La richiesta di modifica", "Regole: si stimano solo richieste già registrate; il committente decide leggendo la stima; nel piano entra solo ciò che è approvato; la squadra lavora solo sul piano aggiornato; la richiesta si chiude quando il lavoro è controllato. Metti in ordine i passi.", "Per ogni passo chiediti quale documento gli serve già pronto.", "Una richiesta non cambia il piano finché qualcuno non ha deciso."),
    ["Registra la richiesta con un numero", "Stima l'effetto su tempi e costi", "Fai decidere il committente", "Inserisci la modifica nel piano", "Affida il lavoro alla squadra", "Controlla il lavoro e chiudi la richiesta"], "procedure"),
  // Analisi 4, grafica 6, testi 3, traduzione 5, stampa 2: 12 giorni contro 14.
  choice(H("pm-3-03", 3, "pianificazione", "Il percorso critico", "Analisi: 4 giorni. Grafica: 6 giorni, dopo l'analisi. Testi: 3 giorni, dopo l'analisi. Traduzione: 5 giorni, dopo i testi. Stampa: 2 giorni, dopo grafica e traduzione. Il percorso critico è la catena di attività collegate che dura di più. Qual è?", "Scarta prima le catene che uniscono attività non collegate tra loro.", "Poi somma i giorni delle catene rimaste."),
    ["Analisi, grafica, stampa", "Analisi, grafica, traduzione, stampa", "Analisi, testi, grafica, stampa", "Analisi, testi, traduzione, stampa"], 3, "documents"),
  match(H("pm-3-04", 3, "comprensione", "Quattro risposte a un rischio", "Evitare: si toglie la causa del rischio. Ridurre: si abbassa la probabilità o il danno. Trasferire: il danno in denaro passa ad altri. Accettare: non si cambia nulla e si tiene pronta una somma. Collega ogni scelta alla sua risposta.", "Chiediti se dopo la scelta il rischio c'è ancora e chi paga se succede.", "Un controllo in più rende l'errore meno probabile, ma non impossibile."),
    [["Si toglie dal progetto la parte che crea il pericolo", "Evitare"], ["Si aggiungono due prove prima della consegna", "Ridurre"], ["Si firma una polizza che paga i danni", "Trasferire"], ["Si mettono da parte 2.000 € e si va avanti", "Accettare"]], "ledger"),
  // TEORICHE
  // Ramo dei testi 3 + 2 = 5, ramo della costruzione 9.
  numeric(H("pm-3-05", 3, "pianificazione", "Il margine della revisione", "Il margine è di quanti giorni un'attività può ritardare senza spostare la fine del progetto. Lo stesso giorno partono i testi (3 giorni) e la costruzione (9 giorni). Dopo i testi c'è la revisione (2 giorni). La consegna parte quando revisione e costruzione sono finite. Qual è il margine della revisione?", "Trova in quale giorno finirebbe la revisione se tutto va secondo i piani.", "Confronta la fine della revisione con quella della costruzione."),
    4, "giorni"),
  // Perdite attese: 3.000, 2.000, 3.600, 2.500.
  choice(H("pm-3-06", 3, "priorita", "Da quale rischio si parte?", "Perdita attesa = probabilità × danno. Regola: si affronta per primo il rischio con la perdita attesa più alta. Quale?", "Calcola la perdita attesa di tutti e quattro.", "Né il danno più grande né la probabilità più alta bastano da soli."),
    ["Permesso in ritardo: probabilità 20%, danno 15.000 €", "Errore di stampa: probabilità 40%, danno 9.000 €", "Furgone guasto: probabilità 50%, danno 4.000 €", "Tecnico assente: probabilità 10%, danno 25.000 €"], 1),
  // Primi 2 giorni: 2 x 12 = 24 ore; restano 108 ore a 18 al giorno = 6 giorni.
  numeric(H("pm-3-07", 3, "calcolo", "Una persona in meno", "Restano 132 ore di lavoro, che si possono dividere liberamente. La squadra ha 3 persone e ognuna lavora 6 ore al giorno, ma una sarà assente nei primi 2 giorni. In quanti giorni si finisce, contando anche i primi 2?", "Calcola a parte le ore fatte nei giorni con la squadra ridotta.", "Dividi le ore che restano per quelle di una giornata a squadra completa, poi somma i giorni."),
    8, "giorni"),
  // max(0, 2 - 3) = 0; max(0, 2 - 1) = 1; nessun ritardo = 0.
  choice(H("pm-3-08", 3, "logica", "Il ritardo che conta", "Tre attività sono su tre rami separati, che si riuniscono solo alla consegna. Il margine è il ritardo che un'attività può avere senza spostare la consegna. Pittura: margine 3 giorni, ritardo 2. Cavi: margine 1 giorno, ritardo 2. Pavimento: margine 0, nessun ritardo. Di quanto slitta la consegna?", "Per ogni ramo confronta il ritardo con il margine.", "I rami vanno avanti insieme: conta quello messo peggio, non la somma."),
    ["Di nessun giorno", "Di 1 giorno", "Di 2 giorni", "Di 4 giorni"], 1),
];

// ---------------------------------------------------------------- Livello 4: Project manager senior
const senior: Puzzle[] = [
  // PRATICHE
  // 24.000 / 30.000 = 0,8; 60.000 / 0,8.
  euro(H("pm-4-01", 4, "calcolo", "Quanto costerà alla fine?", "Budget: 60.000 €. Valore del lavoro fatto: 24.000 €. Costo reale finora: 30.000 €. Indice dei costi = valore del lavoro fatto / costo reale. Costo finale previsto = budget / indice dei costi. Quanto vale il costo finale previsto?", "Calcola prima l'indice: qui è più piccolo di 1.", "Se il lavoro costa più del previsto, il costo finale supera il budget."),
    75000, "calculator"),
  sequence(H("pm-4-02", 4, "pianificazione", "Il cambio di programma", "Un ufficio passa a un programma nuovo. Regole: prima di toccare i dati se ne salva una copia; la prova si fa sui dati già trasferiti; si insegna agli utenti solo un programma provato; lo usa solo chi ha fatto il corso; il vecchio si spegne quando tutti usano il nuovo. Metti in ordine i passi.", "Il primo passo protegge da un errore nei passi successivi.", "Il vecchio programma serve finché qualcuno lo usa ancora."),
    ["Salva una copia dei dati", "Trasferisci i dati nel programma nuovo", "Prova il programma nuovo", "Fai il corso agli utenti", "Fai lavorare tutti sul programma nuovo", "Spegni il programma vecchio"], "procedure"),
  choice(H("pm-4-03", 4, "controllo", "La modifica che si può accettare", "Regola: una modifica si accetta se il cliente la chiede per iscritto, costa al massimo 3.000 € e allunga i lavori di 4 giorni al massimo. Quale richiesta si accetta?", "Le condizioni sono tre e devono valere tutte insieme.", "«Al massimo» comprende anche il valore indicato."),
    ["Richiesta scritta: 2.800 €, 5 giorni in più", "Richiesta a voce: 1.500 €, 3 giorni in più", "Richiesta scritta: 2.900 €, 4 giorni in più", "Richiesta scritta: 3.200 €, 2 giorni in più"], 2, "documents"),
  match(H("pm-4-04", 4, "controllo", "Tempi e costi di quattro cantieri", "Valori in migliaia di euro. Se il guadagnato supera il pianificato il cantiere è in anticipo, se è più basso è in ritardo. Se il costo reale supera il guadagnato è oltre il budget, se è più basso è sotto. Collega ogni cantiere alla sua situazione.", "Fai due confronti separati: prima i tempi, poi i costi.", "In tutti e due i confronti c'è il valore guadagnato."),
    [["Pianificato 50, guadagnato 55, costo reale 60", "In anticipo e oltre il budget"], ["Pianificato 50, guadagnato 55, costo reale 52", "In anticipo e sotto il budget"], ["Pianificato 50, guadagnato 45, costo reale 48", "In ritardo e oltre il budget"], ["Pianificato 50, guadagnato 45, costo reale 40", "In ritardo e sotto il budget"]], "ledger"),
  // TEORICHE
  // 5 + 8 + 3 = 16 e 5 + 6 + 3 = 14: tre giorni in meno alla struttura (1.200) e uno all'impianto (300).
  euro(H("pm-4-05", 4, "pianificazione", "Finire in 13 giorni", "Scavo: 5 giorni. Poi, insieme, struttura (8 giorni) e impianto (6 giorni). Quando sono finite tutte e due, collaudo: 3 giorni. Si può accorciare solo la struttura, a 400 € per ogni giorno in meno, e l'impianto, a 300 € per ogni giorno in meno. Quanto costa almeno finire in 13 giorni?", "Calcola la durata dei due percorsi, uno con la struttura e uno con l'impianto.", "Quando accorci un percorso, controlla se l'altro è diventato il più lungo."),
    1500),
  // Margini: 4, 3, 2, 6.
  choice(H("pm-4-06", 4, "priorita", "Una gru per quattro lavori", "C'è una sola gru e serve oggi a quattro lavori. Margine = giorni tra la fine prevista e la scadenza. Regola: la gru va al lavoro con il margine più piccolo. A quale?", "Per ogni lavoro calcola la differenza tra le due date.", "La scadenza più vicina non indica per forza il margine più piccolo."),
    ["Tetto: fine prevista l'8, scadenza il 12", "Scala: fine prevista il 10, scadenza il 13", "Facciata: fine prevista il 16, scadenza il 18", "Balconi: fine prevista il 14, scadenza il 20"], 2),
  // 30% di 20.000 = 6.000; 10% = 2.000; 4.000 - 1.500.
  euro(H("pm-4-07", 4, "calcolo", "Conviene prevenire?", "Un rischio ha il 30% di probabilità di causare un danno di 20.000 €. Un controllo in più costa 1.500 € e porta la probabilità al 10%. Perdita attesa = probabilità × danno. Quanto fa risparmiare il controllo, cioè perdita attesa evitata meno costo del controllo?", "Calcola la perdita attesa prima e dopo il controllo.", "La differenza tra le due non è ancora il risultato: il controllo ha un costo."),
    2500),
  // 2.400 / 40.000 = 6%.
  choice(H("pm-4-08", 4, "comprensione", "Chi va avvisato?", "Regola: con un ritardo fino a 2 giorni si avvisa il gruppo; con 3-5 giorni di ritardo, o costi extra fino al 5% del budget, il responsabile interno; con più di 5 giorni, o costi extra oltre il 5%, il committente. Conta il caso più grave. Budget 40.000 €, ritardo di 2 giorni, costi extra di 2.400 €. Chi avvisi?", "Valuta separatamente il ritardo e i costi.", "Trasforma i costi extra in una percentuale del budget."),
    ["Il gruppo di lavoro", "Il responsabile interno", "Il committente del progetto", "Nessuno, basta annotarlo nel registro"], 2),
];

// ---------------------------------------------------------------- Livello 5: Responsabile dei progetti
const responsabile: Puzzle[] = [
  // PRATICHE
  // (80.000 - 32.000) / (80.000 - 40.000).
  numeric(H("pm-5-01", 5, "calcolo", "Il ritmo da tenere", "Budget: 80.000 €. Valore del lavoro fatto: 32.000 €. Costo reale finora: 40.000 €. Indice da tenere = lavoro che resta / soldi che restano, cioè (budget - valore del lavoro fatto) / (budget - costo reale). Quanto vale l'indice?", "Fai prima le due sottrazioni e segna i risultati.", "Resta più lavoro che denaro: il risultato è maggiore di 1."),
    1.2, undefined, "calculator"),
  // 6.000; 120 x 55 = 6.600; min(120 x 50, 5.800); 3.000 + 120 x 28 = 6.360.
  match(H("pm-5-02", 5, "controllo", "Quattro contratti, lo stesso lavoro", "Un lavoro previsto in 100 ore ne ha richieste 120. Collega ogni contratto a quanto paga il cliente.", "Decidi per ogni contratto se le ore in più cambiano il prezzo.", "Un tetto è il massimo che si paga, anche se il conto delle ore dà di più."),
    [["Prezzo fisso di 6.000 €", "6.000 €"], ["55 € per ogni ora lavorata", "6.600 €"], ["50 € per ogni ora lavorata, con un tetto di 5.800 €", "5.800 €"], ["3.000 € fissi più 28 € per ogni ora lavorata", "6.360 €"]], "ledger"),
  // Coppie nei limiti: Archivio+Portale 160, Archivio+Magazzino 170, Magazzino+Formazione 145, Archivio+Formazione 115, Portale+Formazione 135.
  choice(H("pm-5-03", 5, "priorita", "I progetti del prossimo anno", "Hai 100.000 € e 10 persone; i progetti scelti si fanno insieme. Archivio: 40.000 €, 4 persone, beneficio 70. Portale: 60.000 €, 5 persone, beneficio 90. Magazzino: 50.000 €, 6 persone, beneficio 100. Formazione: 30.000 €, 3 persone, beneficio 45. Quale scelta rispetta i due limiti e dà il beneficio totale più alto?", "Per ogni scelta somma soldi e persone e scarta quelle fuori dai limiti.", "Confronta i benefici solo tra le scelte rimaste."),
    ["Archivio e Portale", "Portale e Magazzino", "Magazzino e Formazione", "Archivio e Magazzino"], 3, "documents"),
  sequence(H("pm-5-04", 5, "precisione", "La chiusura del progetto", "Regole: il committente firma l'accettazione dopo il collaudo; l'ultima fattura cita la firma; i conti finali comprendono l'ultima fattura; la riunione sulle lezioni imparate parte dai conti finali; l'archivio contiene anche le lezioni. Metti in ordine i passi.", "Per ogni passo cerca la regola che dice che cosa gli serve.", "L'archivio si chiude quando non deve più entrare nessun documento."),
    ["Fai il collaudo", "Fai firmare l'accettazione al committente", "Emetti l'ultima fattura", "Prepara i conti finali", "Riunisci la squadra sulle lezioni imparate", "Chiudi l'archivio del progetto"], "procedure"),
  // TEORICHE
  // (4 + 24 + 14) / 6 = 7; (2 + 20 + 8) / 6 = 5.
  numeric(H("pm-5-05", 5, "pianificazione", "La stima a tre valori", "Durata stimata = (ottimistica + 4 × probabile + pessimistica) / 6. Disegno: ottimistica 4 giorni, probabile 6, pessimistica 14. Prove: ottimistica 2 giorni, probabile 5, pessimistica 8. Le prove partono quando il disegno è finito. Qual è la durata stimata delle due attività insieme?", "Applica la formula a ogni attività, separatamente.", "Le due attività si fanno una dopo l'altra: pensa a come si uniscono le durate."),
    12, "giorni"),
  // 10% di 45.000 = 4.500.
  choice(H("pm-5-06", 5, "logica", "Il piano di recupero", "Il progetto è in ritardo. Il committente accetta un piano solo se la consegna resta il 30 giugno, le prove restano complete e i costi extra non superano il 10% del budget, che è di 45.000 €. Quale piano proponi?", "Calcola la spesa extra massima.", "Scarta un piano appena trovi una condizione che non rispetta."),
    ["Due tecnici in più: 4.800 € extra, consegna il 30 giugno, prove complete", "Secondo fornitore: 4.200 € extra, consegna il 30 giugno, prove complete", "Meno controlli: nessun costo extra, consegna il 30 giugno, prove ridotte", "Stessa squadra: 1.000 € extra, consegna il 4 luglio, prove complete"], 1),
  // Quadri 4 (in due) + cavi e lampade insieme max(3, 5) + collaudo 2 (in due).
  numeric(H("pm-5-07", 5, "pianificazione", "Due elettricisti, quattro lavori", "Una squadra di 2 elettricisti ha quattro lavori, da non interrompere una volta iniziati. Quadri: 4 giorni, servono tutti e due. Cavi: 3 giorni, ne serve uno. Lampade: 5 giorni, ne serve uno. Collaudo: 2 giorni, servono tutti e due, quando il resto è finito. I tempi non si possono accorciare. Quanti giorni servono almeno?", "Trova i lavori che possono andare avanti nello stesso momento.", "Due lavori fatti insieme durano quanto il più lungo dei due."),
    11, "giorni"),
  // Formati: 2 x 15 - 4 = 26; restano 14 persone e 1 revisione.
  choice(H("pm-5-08", 5, "comprensione", "Che cosa comprende il contratto?", "Il contratto comprende 3 revisioni dei testi e un corso per 40 persone; chi era iscritto ma assente non conta. Finora: 2 revisioni e 2 giornate di corso con 15 iscritti ciascuna, 4 assenti in tutto. Quale richiesta è tutta compresa in ciò che resta?", "Trova quante revisioni e quanti posti al corso restano.", "Una richiesta va bene solo se tutte le sue parti sono nel contratto."),
    ["Una revisione e il corso per altre 14 persone", "Due revisioni e il corso per altre 10 persone", "Una revisione e il corso per altre 19 persone", "Una traduzione e il corso per altre 12 persone"], 0),
];

// ---------------------------------------------------------------- Stanze e prop
// Misure delle stanze e degli oggetti: docs/room-schema.md. Solo layout già disegnati (web/src/game/engine).
type Def = { id: string; level: number; title: string; layout: string; timeLimitSec: number; pick: number; pool: Puzzle[]; props: SceneProp[] };

const DEFS: Def[] = [
  {
    id: "pm-assistente", level: 1, title: "Assistente di progetto", layout: "reception", timeLimitSec: 360, pick: 3, pool: assistente,
    props: [
      slot({ id: "postazione-assistente", type: "terminal", position: [-2.75, 0, -1], rotationY: W, label: "Postazione dell'assistente" }),
      slot({ id: "lavagna-attivita", type: "whiteboard", position: [-3, 0, 2], rotationY: W, label: "Lavagna delle attività" }),
      slot({ id: "armadio-verbali", type: "cabinet", position: [3, 0, -0.5], rotationY: E, label: "Armadio dei verbali" }),
      { id: "banco-ingresso", type: "desk", position: [2.5, 0, 1.75], rotationY: E, label: "Banco dell'ingresso" },
      { id: "pianta", type: "plant", position: [4, 0, 2], rotationY: E, label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "pm-coordinatore", level: 2, title: "Coordinatore di progetto", layout: "open-space", timeLimitSec: 480, pick: 3, pool: coordinatore,
    props: [
      slot({ id: "postazione-stime", type: "terminal", position: [-3.25, 0, -1.5], rotationY: W, label: "Postazione delle stime" }),
      slot({ id: "monitor-carichi", type: "log-monitor", position: [3.25, 0, -1.5], rotationY: E, label: "Monitor dei carichi di lavoro" }),
      slot({ id: "lavagna-rischi", type: "whiteboard", position: [-3.5, 0, 1.5], rotationY: W, label: "Lavagna dei rischi" }),
      { id: "scrivania-squadra", type: "desk", position: [2.25, 0, 1.25], rotationY: E, label: "Scrivania della squadra" },
      { id: "pianta", type: "plant", position: [6.5, 0, -4.25], rotationY: E, label: "Pianta" },
      door(10),
    ],
  },
  {
    id: "pm-manager", level: 3, title: "Project manager", layout: "sala-riunioni", timeLimitSec: 600, pick: 4, pool: manager,
    props: [
      slot({ id: "lavagna-percorso", type: "whiteboard", position: [-4.25, 0, -1], rotationY: W, label: "Lavagna del calendario" }),
      slot({ id: "postazione-costi", type: "terminal", position: [-4.25, 0, 2], rotationY: W, label: "Postazione dei costi" }),
      slot({ id: "monitor-avanzamento", type: "log-monitor", position: [4.5, 0, -1], rotationY: E, label: "Monitor dell'avanzamento" }),
      slot({ id: "armadio-modifiche", type: "cabinet", position: [4.25, 0, 1.75], rotationY: E, label: "Armadio delle richieste di modifica" }),
      { id: "tavolino", type: "desk", position: [2.75, 0, -3], label: "Tavolino dei documenti" },
      { id: "pianta", type: "plant", position: [-3, 0, -3], rotationY: W, label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "pm-senior", level: 4, title: "Project manager senior", layout: "contabile-ufficio", timeLimitSec: 720, pick: 4, pool: senior,
    props: [
      slot({ id: "scrivania-previsioni", type: "calculator-desk", position: [-5.55, 0, -2], rotationY: W, label: "Scrivania delle previsioni" }),
      slot({ id: "schedario-richieste", type: "filing-cabinet", position: [-5.65, 0, 1], rotationY: W, label: "Schedario delle richieste" }),
      slot({ id: "monitor-cantieri", type: "log-monitor", position: [5.5, 0, -2], rotationY: E, label: "Monitor dei cantieri" }),
      slot({ id: "lavagna-risorse", type: "whiteboard", position: [5.75, 0, 1.3], rotationY: E, label: "Lavagna delle risorse" }),
      { id: "scrivania-colleghi", type: "desk", position: [3, 0, -4.5], label: "Scrivania dei colleghi" },
      { id: "pianta", type: "plant", position: [-5.5, 0, 4.5], label: "Pianta" },
      door(10),
    ],
  },
  {
    id: "pm-responsabile", level: 5, title: "Responsabile dei progetti", layout: "ufficio-direzione", timeLimitSec: 840, pick: 4, pool: responsabile,
    props: [
      slot({ id: "postazione-direzione", type: "terminal", position: [-2.5, 0, -4], label: "Postazione della direzione" }),
      slot({ id: "lavagna-portafoglio", type: "whiteboard", position: [-3.5, 0, -1], rotationY: W, label: "Lavagna dei progetti in corso" }),
      slot({ id: "monitor-indici", type: "log-monitor", position: [4.25, 0, -1], rotationY: E, label: "Monitor degli indici" }),
      slot({ id: "armadio-contratti", type: "cabinet", position: [2, 0, 2], rotationY: E, label: "Armadio dei contratti" }),
      { id: "scrivania-responsabile", type: "desk", position: [2.25, 0, -1], rotationY: E, label: "Scrivania del responsabile" },
      { id: "pianta", type: "plant", position: [-3.5, 0, 3], rotationY: W, label: "Pianta" },
      door(10),
    ],
  },
];

export const ROLE_PROJECT_MANAGER_ROOMS: Room[] = DEFS.map((d) => ({
  id: d.id,
  role: "project-manager",
  title: d.title,
  level: d.level,
  pick: d.pick,
  timeLimitSec: d.timeLimitSec,
  skills: [...new Set(d.pool.map((p) => p.skill))],
  scene: { layout: d.layout, props: d.props },
  puzzles: d.pool,
}));
