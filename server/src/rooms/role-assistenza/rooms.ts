// Le 5 stanze del ruolo "assistenza" (prove pratiche = data.view, teoriche = senza view).
// ATTENZIONE: i contenuti vanno controllati da una persona del mestiere prima dell'uso con candidati veri.
// Le regole aziendali sono inventate e stanno sempre nel testo. Unica norma citata: recesso di 14 giorni (Codice del consumo, art. 52).
// Aziende, persone e importi sono inventati. Le soluzioni e gli aiuti stanno SOLO qui: toPublicRoom (catalog.ts) non li copia mai.
// I conti e le condizioni degli enigmi sono rifatti in assistenza.test.ts.
import type { Puzzle, Room, SceneProp } from "../types.js";
import { E, H, W, choice, door, match, numeric, sequence, slot } from "../build.js";

/** Importo in euro sulla calcolatrice: accetta lo scarto di un centesimo. */
const euro = (h: Parameters<typeof numeric>[0], value: number) => numeric(h, value, "€", "calculator", 0.01);

// ---------------------------------------------------------------- Livello 1: Operatore
const operatore: Puzzle[] = [
  // PRATICHE
  match(H("as-1-01", 1, "comprensione", "A quale reparto?", "Collega ogni messaggio al reparto che se ne occupa.", "Cerca in ogni messaggio che cosa chiede il cliente, non solo il prodotto di cui parla.", "Un pacco mai arrivato e un prodotto arrivato ma difettoso sono due problemi diversi."),
    [["«Il pacco doveva arrivare lunedì e non c'è ancora»", "Consegne: pacchi in viaggio o in ritardo"], ["«Vorrei restituire la giacca, ho sbagliato taglia»", "Resi: prodotti integri da restituire"], ["«Nel documento manca la partita IVA della mia ditta»", "Fatture: documenti e dati fiscali"], ["«La lampada è arrivata, ma non si accende»", "Assistenza tecnica: prodotti che non funzionano"]], "ledger"),
  choice(H("as-1-02", 1, "controllo", "L'ordine di Marta", "Marta Rinaldi non ricorda il numero dell'ordine. Dice: «Ho comprato una borsa verde il 6 marzo, da consegnare a Pavia». Quale scheda è la sua?", "Confronta un dato alla volta: nome, prodotto, città e data.", "Le schede si assomigliano: in quelle sbagliate cambia un solo dato, oltre al numero."),
    ["Ordine 40718: Marta Rinaldi, borsa verde, Pavia, 6 marzo", "Ordine 40781: Marta Rinaldi, borsa verde, Pavia, 16 marzo", "Ordine 40729: Marta Rinaldi, borsa grigia, Pavia, 6 marzo", "Ordine 40733: Maria Rinaldi, borsa verde, Pavia, 6 marzo"], 0, "documents"),
  sequence(H("as-1-03", 1, "precisione", "La telefonata in ordine", "Regole: il saluto apre la chiamata e il riepilogo la chiude; la scheda si apre solo dopo aver verificato chi chiama; la soluzione si propone solo dopo aver letto la scheda. Metti in ordine i passi.", "Trova prima il passo iniziale e quello finale: li dice la regola.", "Per i passi centrali chiediti quale permette di fare l'altro."),
    ["Saluta e di' il tuo nome", "Verifica l'identità di chi chiama", "Apri la scheda dell'ordine e leggila", "Proponi la soluzione", "Riepiloga quanto deciso e saluta"], "procedure"),
  // TEORICHE
  choice(H("as-1-04", 1, "priorita", "Il primo ticket", "Regola: prima i ticket urgenti, poi quelli normali; a parità di urgenza, il più vecchio. Sono le 10:00. Quale ticket prendi per primo?", "Applica le due parti della regola una dopo l'altra.", "L'orario serve solo per scegliere tra ticket con la stessa urgenza."),
    ["Normale, arrivato alle 8:10", "Urgente, arrivato alle 9:40", "Urgente, arrivato alle 9:15", "Normale, arrivato alle 7:55"], 2),
  numeric(H("as-1-05", 1, "calcolo", "I ticket di fine giornata", "Stamattina i ticket aperti erano 38. Durante il giorno ne arrivano 21 nuovi, il gruppo ne chiude 27 e 3 di quelli chiusi vengono riaperti. Quanti ticket sono aperti a fine giornata?", "Separa ciò che fa crescere il numero da ciò che lo fa scendere.", "Un ticket riaperto torna tra quelli aperti."),
    35, "ticket"),
  choice(H("as-1-06", 1, "comprensione", "Due domande, una risposta", "Un cliente scrive: «Quando arriva il mio ordine? Posso ancora cambiare l'indirizzo?». La scheda dice: ordine già spedito, consegna giovedì. Regola: dopo la spedizione l'indirizzo non si cambia. Quale risposta è corretta e risponde a tutte le domande?", "Conta le domande del cliente e cerca la risposta a ognuna.", "Scarta sia le risposte incomplete sia quelle che promettono qualcosa contro la regola."),
    ["Arriva giovedì. L'indirizzo non si può più cambiare, perché l'ordine è già partito.", "Arriva giovedì. Per l'indirizzo, mi scriva quello nuovo e lo aggiorno prima della consegna.", "L'ordine è già partito, quindi l'indirizzo non si può più cambiare. Le auguro buona giornata.", "L'ordine è già partito e arriva giovedì. Grazie per averci scritto, le auguro buona giornata."], 0),
];

// ---------------------------------------------------------------- Livello 2: Operatore esperto
const esperto: Puzzle[] = [
  // PRATICHE
  euro(H("as-2-01", 2, "calcolo", "Il rimborso di una parte", "Un ordine comprende 2 camicie da 35 € l'una, una cintura da 18 € e 6 € di spedizione. Il cliente cambia idea e rende una camicia e la cintura. Regola del negozio per i resi parziali: si rimborsa il prezzo dei prodotti resi, non la spedizione, e si trattengono 4,50 € per l'etichetta di reso. Quanto rimborsi?", "Somma solo i prodotti che tornano indietro.", "Alla fine togli il costo che la regola lascia al cliente."),
    48.5),
  sequence(H("as-2-02", 2, "precisione", "Il viaggio del reso", "Regole: il pacco viaggia con il codice di reso; il rimborso si autorizza solo dopo il controllo del prodotto; al cliente si annuncia solo un rimborso già autorizzato. Metti in ordine i passi.", "Senza codice il cliente non può spedire nulla.", "L'ultimo messaggio al cliente parla di una decisione già presa."),
    ["Registra la richiesta e dai al cliente il codice di reso", "Ricevi il pacco e abbina il codice alla richiesta", "Controlla lo stato del prodotto", "Autorizza il rimborso", "Avvisa il cliente del rimborso"], "procedure"),
  choice(H("as-2-03", 2, "controllo", "Manca un vassoio", "Un cliente ha ordinato 3 tazze blu, 1 teiera bianca e 2 vassoi. Dice: «Manca un vassoio, tutto il resto è giusto». Quale documento di consegna conferma le sue parole?", "Scrivi che cosa avrebbe ricevuto il cliente se ha ragione.", "Controlla quantità e colori di tutte le righe, non solo dei vassoi."),
    ["3 tazze blu, 1 teiera bianca, 2 vassoi", "2 tazze blu, 1 teiera bianca, 2 vassoi", "3 tazze blu, 1 teiera blu, 1 vassoio", "3 tazze blu, 1 teiera bianca, 1 vassoio"], 3, "documents"),
  // TEORICHE
  choice(H("as-2-04", 2, "normativa", "Il fratello al telefono", "Regola: i dati di un ordine si danno solo alla persona che lo ha fatto, dopo averne verificato l'identità. Chiama il fratello di una cliente: conosce il nome di lei e il numero dell'ordine e chiede l'indirizzo di consegna. Che cosa rispondi?", "La regola pone due condizioni: controlla la prima.", "Sapere molte cose su un ordine non vuol dire averlo fatto."),
    ["Le do l'indirizzo, perché conosce sia il nome sia il numero dell'ordine", "Non posso dare dati dell'ordine: deve contattarci chi lo ha fatto", "Le confermo soltanto la città, senza la via e senza il numero civico", "Le do l'indirizzo, se mi dice anche l'email usata per fare l'ordine"], 1),
  numeric(H("as-2-05", 2, "calcolo", "La prima risposta", "Oggi hai risposto a cinque ticket dopo 12, 25, 8, 40 e 15 minuti. Qual è il tempo medio di prima risposta?", "Per la media servono la somma dei tempi e il numero dei ticket.", "Controlla che il risultato stia tra il tempo più breve e quello più lungo."),
    20, "minuti"),
  // La regola dice chiuso -> nota, non nota -> chiuso.
  choice(H("as-2-06", 2, "logica", "La nota finale", "Regola sempre rispettata: ogni ticket chiuso ha una nota finale. La regola non dice nulla sui ticket aperti. Il ticket 512 ha una nota finale. Che cosa si può dire del suo stato?", "Leggi la regola nel verso in cui è scritta, senza rovesciarla.", "Chiediti se la regola vieta a un ticket aperto di avere una nota."),
    ["È chiuso, perché ha la nota finale", "È aperto, perché la regola non ne parla", "Non si può stabilire se è chiuso o aperto", "È stato chiuso e poi riaperto da un collega"], 2),
];

// ---------------------------------------------------------------- Livello 3: Specialista
const specialista: Puzzle[] = [
  // PRATICHE
  euro(H("as-3-01", 3, "calcolo", "Il buono per il ritardo", "Regola: per ogni giorno di ritardo il cliente riceve un buono pari al 5% del prezzo dei prodotti, fino a un massimo del 20%. Un ordine con 160 € di prodotti e 9 € di spedizione arriva con 6 giorni di ritardo. Quanto vale il buono?", "Trova prima la percentuale e confrontala con il limite.", "La percentuale si calcola solo sui prodotti."),
    32),
  match(H("as-3-02", 3, "priorita", "Da P1 a P4", "Regola: P1 blocca l'uso del servizio a molti clienti; P2 lo blocca a un solo cliente; P3 è un difetto che non blocca, visto da molti; P4 è un difetto che non blocca, visto da uno solo. Collega ogni segnalazione alla sua priorità.", "Fai due domande per ogni segnalazione: blocca? Quanti clienti riguarda?", "Un difetto visto da tutti può pesare meno di un blocco che riguarda una persona."),
    [["Nessun cliente riesce a pagare sul sito", "P1"], ["Una cliente non riesce più a entrare nel suo account", "P2"], ["In tutte le email ai clienti il logo appare sfocato", "P3"], ["Un cliente vede il suo nome scritto tutto in minuscolo", "P4"]], "ledger"),
  choice(H("as-3-03", 3, "controllo", "Pagato due volte?", "Regola: c'è un doppio addebito quando lo stesso ordine ha due pagamenti riusciti dello stesso importo. Un pagamento in attesa non è un addebito. Quale estratto dimostra un doppio addebito?", "Controlla tre cose: numero dell'ordine, importo e stato di ogni pagamento.", "Guarda bene l'ordine delle cifre nei numeri."),
    ["Ordine 7315, 64 €, riuscito; ordine 7315, 64 €, in attesa", "Ordine 7315, 64 €, riuscito; ordine 7315, 64 €, riuscito", "Ordine 7315, 64 €, riuscito; ordine 7351, 64 €, riuscito", "Ordine 7315, 64 €, riuscito; ordine 7315, 46 €, riuscito"], 1, "documents"),
  sequence(H("as-3-04", 3, "precisione", "Il reclamo scritto", "Regole: la conferma al cliente riporta il numero del reclamo e parte prima di raccogliere i documenti; la causa si stabilisce solo sui documenti raccolti; la risposta contiene la causa; si chiude solo dopo aver risposto. Metti in ordine i passi.", "Per ogni passo chiediti quale informazione gli serve e chi la produce.", "La conferma dice solo che il reclamo è arrivato: non contiene ancora una spiegazione."),
    ["Registra il reclamo e assegna un numero", "Manda al cliente la conferma con il numero", "Raccogli ordine, tracciamento e messaggi precedenti", "Stabilisci la causa del problema", "Manda la risposta con causa e rimedio", "Chiudi il reclamo"], "procedure"),
  // TEORICHE
  choice(H("as-3-05", 3, "comprensione", "La nota per il collega", "Regola: la nota di passaggio contiene il problema, i tentativi già fatti e il prossimo passo con la sua scadenza. Quale nota è completa?", "Cerca in ogni nota i tre elementi, uno per volta.", "Una nota può essere chiara e avere comunque un elemento in meno."),
    ["Stampante ferma, errore 14. Riavvio provato, senza esito. Il cliente ci ha già scritto due volte ieri.", "Stampante ferma, errore 14. Spedire il ricambio entro domani alle 12. È nostro cliente da anni.", "Riavvio provato, senza esito. Spedire il ricambio entro domani alle 12. È nostro cliente da anni.", "Stampante ferma, errore 14. Riavvio provato, senza esito. Spedire il ricambio entro domani alle 12."], 3),
  numeric(H("as-3-06", 3, "calcolo", "Entro quattro ore", "Questa settimana sono arrivati 250 ticket. Tutti hanno avuto risposta, ma 35 dopo più di quattro ore. Quale percentuale ha avuto risposta entro quattro ore?", "La domanda riguarda i ticket in tempo, non quelli in ritardo.", "Percentuale = parte diviso totale, per cento."),
    86, "%"),
  // Codice del consumo, art. 52: 14 giorni dalla consegna del bene; il giorno della consegna non si conta.
  choice(H("as-3-07", 3, "normativa", "L'ultimo giorno per il recesso", "Un consumatore compra online una sedia di serie, consegnata il 3 settembre. Per il recesso ha 14 giorni: si contano a partire dal giorno dopo la consegna. L'ultimo giorno non è festivo. Fino a quando può comunicare il recesso?", "Il giorno della consegna non si conta.", "Il primo giorno del conteggio è il 4 settembre."),
    ["Fino al 16 settembre compreso", "Fino al 18 settembre compreso", "Fino al 17 settembre compreso", "Fino al 3 ottobre compreso"], 2),
  choice(H("as-3-08", 3, "logica", "Pagamenti non riusciti", "Lunedì è cambiata la pagina di pagamento del sito; quella dell'app è rimasta uguale. Ticket «pagamento non riuscito», settimana prima e settimana dopo: sito da 12 a 48, app da 10 a 11. Il numero degli ordini non è cambiato in nessuno dei due canali. Quale ipotesi va d'accordo con tutti i dati?", "Confronta il canale che è cambiato con quello rimasto uguale.", "Scarta le ipotesi che farebbero crescere allo stesso modo i ticket dei due canali."),
    ["La nuova pagina di pagamento del sito ha un difetto", "La banca rifiuta più pagamenti in tutti e due i canali", "La pagina di pagamento dell'app ha un nuovo difetto", "I clienti hanno iniziato a fare più ordini sul sito"], 0),
];

// ---------------------------------------------------------------- Livello 4: Referente di turno
const referente: Puzzle[] = [
  // PRATICHE
  // Quota di sconto della lampada: 25 x 60 / 150 = 10.
  euro(H("as-4-01", 4, "calcolo", "Il reso con lo sconto", "Un ordine comprende un tappeto da 90 € e una lampada da 60 €, con spedizione gratuita. Il cliente ha usato un buono da 25 € su tutto l'ordine e rende solo la lampada. Regola: lo sconto si divide tra i prodotti in proporzione al prezzo e si rimborsa quanto pagato davvero per il prodotto reso. Quanto rimborsi?", "Calcola quale parte del prezzo totale riguarda la lampada.", "Applica la stessa parte al buono e toglila dal prezzo della lampada."),
    50),
  sequence(H("as-4-02", 4, "priorita", "Il sito è fermo", "Regole: ai tecnici si manda una sola segnalazione, dopo aver verificato che il problema riguarda più clienti; l'avviso pubblico riporta il numero della segnalazione; i ticket si collegano subito dopo l'avviso; ai clienti si scrive solo quando i tecnici confermano la soluzione. Metti in ordine i passi.", "L'avviso ha bisogno di un numero: chiediti da dove arriva.", "Le regole indicano, per quasi ogni passo, che cosa deve venire prima."),
    ["Verifica che il problema riguardi più clienti", "Apri la segnalazione ai tecnici", "Pubblica l'avviso con il numero della segnalazione", "Collega alla segnalazione i ticket ricevuti", "Ricevi dai tecnici la conferma della soluzione", "Scrivi ai clienti dei ticket collegati"], "procedure"),
  choice(H("as-4-03", 4, "controllo", "L'email da approvare", "Scheda: ordine 2286, rimborso di 72,40 € partito l'8 maggio, accredito entro 5 giorni lavorativi. Quattro colleghi hanno preparato un'email. Quale puoi approvare?", "Confronta ogni email con la scheda, un numero alla volta.", "In ogni email sbagliata c'è un solo dato diverso."),
    ["Ordine 2286: 74,20 € partiti l'8 maggio, accredito entro 5 giorni lavorativi", "Ordine 2268: 72,40 € partiti l'8 maggio, accredito entro 5 giorni lavorativi", "Ordine 2286: 72,40 € partiti l'8 maggio, accredito entro 5 giorni lavorativi", "Ordine 2286: 72,40 € partiti il 5 maggio, accredito entro 5 giorni lavorativi"], 2, "documents"),
  match(H("as-4-04", 4, "logica", "Problemi che si ripetono", "Collega ogni gruppo di ticket alla prima cosa da controllare.", "Cerca che cosa hanno in comune i ticket dello stesso gruppo.", "L'elemento in comune può essere un modello, una zona, un canale o un luogo di partenza."),
    [["Molti resi per la taglia, tutti dello stesso modello", "La tabella delle misure di quell'articolo"], ["Molte consegne in ritardo, tutte nella stessa provincia", "Il corriere che serve quella zona"], ["Molte fatture non ricevute, tutte di ordini fatti con l'app", "L'invio dei documenti da quel canale"], ["Molti oggetti rotti, tutti partiti dallo stesso magazzino", "L'imballaggio usato in quella sede"]], "ledger"),
  // TEORICHE
  // 110 x 8 = 880 minuti; 48 x 2 = 96 minuti a persona; 880 / 96 = 9,17.
  numeric(H("as-4-05", 4, "calcolo", "Le persone per il turno", "Tra le 14 e le 16 aspetti 110 chiamate, da 8 minuti di lavoro ciascuna. Ogni persona può dedicare alle chiamate 48 minuti all'ora. Considera solo il lavoro totale delle due ore, non i momenti di punta. Quante persone servono almeno?", "Calcola i minuti di lavoro totali e quelli che una persona copre in tutto il turno.", "Le persone sono intere: controlla se quelle trovate coprono davvero tutti i minuti."),
    10, "persone"),
  choice(H("as-4-06", 4, "normativa", "Il file alla persona sbagliata", "Regola aziendale: se dati personali arrivano alla persona sbagliata, si avvisa subito il responsabile della protezione dei dati, prima di ogni altra azione, e non si cancella nulla. Un collega ha appena mandato a un cliente un file con gli indirizzi di altri 40 clienti. Che cosa fai per prima cosa?", "La regola dice chi avvisare, quando farlo e che cosa non fare.", "Anche un'azione utile può essere sbagliata se viene fatta troppo presto."),
    ["Chiedo al cliente di cancellare il file, poi avviso il responsabile", "Cancello l'email inviata e avviso subito il responsabile", "Scrivo ai 40 clienti coinvolti, poi avviso il responsabile", "Avviso subito il responsabile e conservo l'email inviata"], 3),
  // Scadenze: 16:20, 15:45, 15:30, 16:10.
  choice(H("as-4-07", 4, "priorita", "La coda delle 15", "Tempo massimo di risposta dall'apertura: urgente 2 ore, alta 4 ore, normale 8 ore. Regola: si lavora prima il ticket che scade prima. Sono le 15:00. Quale prendi?", "Per ogni ticket calcola l'ora di scadenza.", "Il livello serve a trovare la scadenza, non a scegliere direttamente il ticket."),
    ["Urgente, aperto alle 14:20", "Normale, aperto alle 7:30", "Alta, aperto alle 11:45", "Alta, aperto alle 12:10"], 1),
  choice(H("as-4-08", 4, "logica", "Il turno di sabato", "Per sabato servono due persone tra Elia, Nora, Pietro e Sara. Regole: almeno una deve parlare tedesco (lo parlano solo Nora e Sara); chi ha lavorato sabato scorso riposa (ha lavorato Nora); chi è in ferie non si chiama (è in ferie Elia). Chi mandi in turno?", "Togli prima chi non può lavorare.", "Poi controlla che la coppia rimasta rispetti anche la regola sulla lingua."),
    ["Nora e Pietro", "Elia e Sara", "Nora e Sara", "Pietro e Sara"], 3),
];

// ---------------------------------------------------------------- Livello 5: Responsabile assistenza
const responsabile: Puzzle[] = [
  // PRATICHE
  // 2.400 x 5% = 120 resi; 30 in meno; 30 x 7,50 - 120.
  euro(H("as-5-01", 5, "calcolo", "Conviene la nuova guida?", "Ogni mese ci sono 2.400 ordini e il 5% viene reso. Gestire un reso costa 7,50 €. Una nuova guida alle taglie costa 120 € al mese e riduce i resi di un quarto. Quanto si risparmia al mese, tolto il costo della guida?", "Trova quanti resi ci sono oggi e quanti se ne evitano.", "Il risparmio sui resi non è ancora il risultato: manca il costo della guida."),
    105),
  match(H("as-5-02", 5, "controllo", "L'indicatore giusto", "Collega ogni domanda della direzione all'indicatore che le risponde.", "Chiediti se la domanda parla di tempo, di chiamate perse, di soluzioni o di lavoro rimasto.", "Chi riaggancia non ha mai parlato con un operatore; chi richiama invece sì."),
    [["Quanto passa prima che un operatore risponda?", "Tempo medio di attesa"], ["Quanti clienti riagganciano prima della risposta?", "Tasso di abbandono"], ["Quanti problemi si chiudono senza una seconda chiamata?", "Risoluzione al primo contatto"], ["Quanti ticket aspettano ancora una soluzione?", "Arretrato"]], "ledger"),
  // 387 / 450 = 86%.
  choice(H("as-5-03", 5, "controllo", "La riga sbagliata", "Il rapporto indica, per ogni mese, i ticket ricevuti, quelli risolti in tempo e la percentuale. In quale mese la percentuale è sbagliata?", "Ricalcola ogni percentuale: risolti in tempo diviso ricevuti.", "L'errore è piccolo: una stima a occhio non basta."),
    ["Marzo: 400 ricevuti, 340 in tempo, 85%", "Aprile: 500 ricevuti, 410 in tempo, 82%", "Maggio: 450 ricevuti, 387 in tempo, 84%", "Giugno: 600 ricevuti, 528 in tempo, 88%"], 2, "documents"),
  sequence(H("as-5-04", 5, "logica", "Dal ticket al rimedio", "Regole: si lavora sul motivo più frequente del mese; la correzione nasce dalla causa trovata; prima di estenderla a tutti gli ordini si prova su una parte e si confrontano i risultati. Metti in ordine i passi.", "Per sapere qual è il motivo più frequente, i ticket devono essere già divisi.", "Il confronto ha bisogno dei dati della prova e serve a decidere l'ultimo passo."),
    ["Dividi i ticket del mese per motivo", "Scegli il motivo più frequente", "Cerca la causa comune a quei ticket", "Prova la correzione su una parte degli ordini", "Confronta i ticket prima e dopo la prova", "Estendi la correzione a tutti gli ordini"], "procedure"),
  // TEORICHE
  choice(H("as-5-05", 5, "normativa", "Le chiamate registrate", "Regola aziendale: una registrazione si cancella quando ha più di 90 giorni, tranne se è collegata a un reclamo ancora aperto. Quale registrazione va cancellata oggi?", "Controlla prima i giorni, poi l'eccezione.", "Un reclamo già chiuso non fa scattare l'eccezione."),
    ["Di 120 giorni fa, collegata a un reclamo aperto", "Di 95 giorni fa, collegata a un reclamo chiuso", "Di 60 giorni fa, collegata a un reclamo chiuso", "Di 88 giorni fa, non collegata a un reclamo"], 1),
  // 600 x 90% + 400 x 75% = 840 su 1.000.
  numeric(H("as-5-06", 5, "calcolo", "Telefono ed email insieme", "Questo mese il 90% delle 600 telefonate e il 75% delle 400 email hanno avuto risposta in tempo. Quale percentuale di tutti i contatti ha avuto risposta in tempo?", "I due canali non hanno lo stesso numero di contatti: la media semplice non va bene.", "Trova quanti contatti sono stati gestiti in tempo in ogni canale, poi dividi per il totale."),
    84, "%"),
  // Ticket evitati al giorno: 20, 30, 25, 25.
  choice(H("as-5-07", 5, "priorita", "Da quale progetto si parte?", "Regola: si comincia dal progetto che evita più ticket al mese per ogni giorno di lavoro richiesto. Quale scegli?", "Per ogni progetto dividi i ticket evitati per i giorni di lavoro.", "Il progetto che evita più ticket in assoluto può richiedere troppi giorni."),
    ["Pagina dei resi: 120 ticket evitati, 6 giorni", "Modulo per le fatture: 200 ticket evitati, 8 giorni", "Guida alle taglie: 100 ticket evitati, 4 giorni", "Avviso di ritardo: 90 ticket evitati, 3 giorni"], 3),
  // 40 / 2.000 = 2%; 60 / 4.000 = 1,5%.
  choice(H("as-5-08", 5, "comprensione", "Leggere i reclami", "Da un anno all'altro i reclami passano da 40 a 60 e gli ordini da 2.000 a 4.000. Quale frase descrive bene i dati?", "Calcola quanti reclami ci sono ogni 100 ordini nei due anni.", "Il numero totale e il rapporto con gli ordini possono andare in direzioni diverse."),
    ["I reclami crescono in totale, ma calano in rapporto agli ordini", "I reclami crescono sia in totale sia in rapporto agli ordini", "I reclami calano in totale, ma crescono in rapporto agli ordini", "I reclami crescono in totale e restano uguali in rapporto agli ordini"], 0),
];

// ---------------------------------------------------------------- Stanze e prop
// Misure delle stanze e degli oggetti: docs/room-schema.md. Gli unici ingombri sono le prop:
// la partenza (centro, z = +depth/2 - 1.2) e il corridoio centrale x in [-0.9, 0.9] restano liberi.
type Def = { id: string; level: number; title: string; layout: string; timeLimitSec: number; pick: number; pool: Puzzle[]; props: SceneProp[] };

const DEFS: Def[] = [
  {
    id: "as-operatore", level: 1, title: "Operatore", layout: "assistenza-accoglienza", timeLimitSec: 360, pick: 3, pool: operatore,
    props: [
      slot({ id: "postazione-chiamate", type: "terminal", position: [-4.5, 0, -1.2], rotationY: W, label: "Postazione delle chiamate" }),
      slot({ id: "schedario-ordini", type: "filing-cabinet", position: [4.65, 0, -1.8], rotationY: E, label: "Schedario degli ordini" }),
      slot({ id: "lavagna-ticket", type: "whiteboard", position: [4.75, 0, 1], rotationY: E, label: "Lavagna dei ticket" }),
      { id: "banco-accoglienza", type: "desk", position: [-4.5, 0, 1.6], rotationY: W, label: "Banco dell'accoglienza" },
      { id: "pianta-porta", type: "plant", position: [-2.2, 0, -3.6], label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "as-esperto", level: 2, title: "Operatore esperto", layout: "assistenza-resi", timeLimitSec: 480, pick: 3, pool: esperto,
    props: [
      slot({ id: "banco-rimborsi", type: "calculator-desk", position: [-5.55, 0, -1.5], rotationY: W, label: "Banco dei rimborsi" }),
      slot({ id: "scaffale-resi", type: "ledger-shelf", position: [5.75, 0, -2], rotationY: E, label: "Scaffale dei resi" }),
      slot({ id: "schedario-consegne", type: "filing-cabinet", position: [5.65, 0, 1.2], rotationY: E, label: "Schedario delle consegne" }),
      { id: "armadio-imballaggi", type: "cabinet", position: [-5.65, 0, 1.5], rotationY: W, label: "Armadio degli imballaggi" },
      { id: "scaffale-nord", type: "ledger-shelf", position: [3, 0, -4.75], label: "Resi già controllati" },
      { id: "pianta", type: "plant", position: [-3, 0, -4.6], label: "Pianta" },
      door(10),
    ],
  },
  {
    id: "as-specialista", level: 3, title: "Specialista", layout: "assistenza-centralino", timeLimitSec: 600, pick: 4, pool: specialista,
    props: [
      slot({ id: "postazione-specialista", type: "terminal", position: [-5.5, 0, -2.2], rotationY: W, label: "Postazione dello specialista" }),
      slot({ id: "schedario-reclami", type: "filing-cabinet", position: [-5.65, 0, 0.8], rotationY: W, label: "Schedario dei reclami" }),
      slot({ id: "monitor-coda", type: "log-monitor", position: [5.5, 0, -2], rotationY: E, label: "Monitor della coda" }),
      slot({ id: "scrivania-buoni", type: "calculator-desk", position: [5.55, 0, 1.5], rotationY: E, label: "Scrivania dei buoni" }),
      { id: "scrivania-collega", type: "desk", position: [3, 0, -4.5], label: "Scrivania di un collega" },
      { id: "armadio-cuffie", type: "cabinet", position: [-3, 0, -4.65], label: "Armadio delle cuffie" },
      { id: "pianta", type: "plant", position: [-5.5, 0, 4.5], label: "Pianta" },
      door(10),
    ],
  },
  {
    id: "as-referente", level: 4, title: "Referente di turno", layout: "assistenza-turni", timeLimitSec: 720, pick: 4, pool: referente,
    props: [
      slot({ id: "lavagna-turni", type: "whiteboard", position: [-4.75, 0, -1], rotationY: W, label: "Lavagna dei turni" }),
      slot({ id: "schedario-email", type: "filing-cabinet", position: [-4.65, 0, 1.7], rotationY: W, label: "Schedario delle risposte" }),
      slot({ id: "monitor-servizio", type: "log-monitor", position: [4.5, 0, -1.5], rotationY: E, label: "Monitor del servizio" }),
      slot({ id: "scrivania-referente", type: "calculator-desk", position: [4.55, 0, 1.4], rotationY: E, label: "Scrivania del referente" }),
      { id: "tavolo-riunione", type: "desk", position: [2.9, 0, -3.45], label: "Tavolo del cambio turno" },
      { id: "pianta", type: "plant", position: [-2.4, 0, -3.6], label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "as-responsabile", level: 5, title: "Responsabile assistenza", layout: "assistenza-direzione", timeLimitSec: 840, pick: 4, pool: responsabile,
    props: [
      slot({ id: "monitor-indicatori", type: "log-monitor", position: [-5.5, 0, -2], rotationY: W, label: "Monitor degli indicatori" }),
      slot({ id: "lavagna-progetti", type: "whiteboard", position: [-5.75, 0, 1.4], rotationY: W, label: "Lavagna dei progetti" }),
      slot({ id: "scrivania-costi", type: "calculator-desk", position: [5.55, 0, -2], rotationY: E, label: "Scrivania dei costi" }),
      slot({ id: "scaffale-rapporti", type: "ledger-shelf", position: [5.75, 0, 1.2], rotationY: E, label: "Scaffale dei rapporti" }),
      { id: "scrivania-responsabile", type: "desk", position: [-3, 0, -4.5], label: "Scrivania del responsabile" },
      { id: "schedario-riservato", type: "filing-cabinet", position: [3.2, 0, -4.65], label: "Schedario riservato" },
      { id: "pianta", type: "plant", position: [5.5, 0, 4.5], label: "Pianta" },
      door(10),
    ],
  },
];

export const ROLE_ASSISTENZA_ROOMS: Room[] = DEFS.map((d) => ({
  id: d.id,
  role: "assistenza",
  title: d.title,
  level: d.level,
  pick: d.pick,
  timeLimitSec: d.timeLimitSec,
  skills: [...new Set(d.pool.map((p) => p.skill))],
  scene: { layout: d.layout, props: d.props },
  puzzles: d.pool,
}));
