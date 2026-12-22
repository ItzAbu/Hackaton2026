// Le 5 stanze del ruolo "contabile" (prove pratiche = data.view, teoriche = senza view).
// ATTENZIONE: i contenuti vanno controllati da un contabile prima dell'uso con candidati veri.
// Riferimenti: codice civile (artt. 2220, 2423-bis, 2426, 2429, 2430, 2435), DPR 633/72. Aliquote, soglie e date sono sempre nel testo.
// Aziende, persone e importi sono inventati. Le soluzioni e gli aiuti stanno SOLO qui: toPublicRoom (catalog.ts) non li copia mai.
// I conti degli enigmi numerici sono rifatti in contabile.test.ts.
import type { Puzzle, Room, SceneProp } from "../types.js";
import { E, H, W, choice, door, match, numeric, sequence, slot } from "../build.js";

/** Importo in euro: accetta lo scarto di un centesimo. */
const euro = (h: Parameters<typeof numeric>[0], value: number, view?: "calculator") => numeric(h, value, "€", view, 0.01);

// ---------------------------------------------------------------- Livello 1: Addetto
const addetto: Puzzle[] = [
  // PRATICHE
  match(H("co-1-01", 1, "precisione", "Dove va il documento?", "Collega ogni documento al posto in cui si usa o si registra.", "Chiediti se il documento riguarda un acquisto, una vendita, la banca o la cassa.", "La fattura che emettiamo noi è una vendita; quella che riceviamo è un acquisto."),
    [["Fattura ricevuta da un fornitore", "Registro IVA degli acquisti"], ["Fattura emessa a un cliente", "Registro IVA delle vendite"], ["Estratto conto della banca", "Riconciliazione bancaria"], ["Ricevuta di una piccola spesa in contanti", "Prima nota di cassa"]], "ledger"),
  euro(H("co-1-02", 1, "calcolo", "Il totale della fattura", "Una fattura ha un imponibile di 250 € e l'IVA al 22%. Qual è il totale da pagare?", "Prima calcola l'IVA sull'imponibile.", "Il totale è imponibile più IVA."),
    305, "calculator"),
  choice(H("co-1-03", 1, "controllo", "Il doppione", "In contabilità c'è già questa fattura: Carta Nova Srl, n. 118 del 4 marzo, 366,00 €. Sulla scrivania ne trovi altre quattro. Quale è già stata registrata?", "Confronta fornitore, numero, data e importo: devono coincidere tutti.", "La stessa azienda può essere scritta in maiuscolo o con i punti; guarda bene l'ordine delle cifre."),
    ["CARTA NOVA S.R.L., n. 118, 04/03, 366,00 €", "Carta Nova Srl, n. 181, 04/03, 366,00 €", "Carta Nuova Srl, n. 118, 04/03, 366,00 €", "CARTA NOVA S.R.L., n. 119, 04/03, 636,00 €"], 0, "documents"),
  sequence(H("co-1-04", 1, "precisione", "La fattura del fornitore", "Arriva la fattura di una merce già consegnata, da pagare tra 30 giorni. Metti in ordine i passi.", "Non si registra un documento che non è stato controllato.", "Il debito nasce con la registrazione della fattura e si chiude solo dopo il pagamento."),
    ["Confronta la fattura con l'ordine e la merce ricevuta", "Registra la fattura e il debito verso il fornitore", "Paga la fattura alla scadenza", "Registra il pagamento e chiudi il debito"], "procedure"),
  // TEORICHE
  choice(H("co-1-05", 1, "logica", "La partita doppia", "Quale regola vale per ogni scrittura in partita doppia?", "Ogni operazione si guarda da due lati.", "Pensa a una bilancia con due piatti."),
    ["Il totale in dare è uguale al totale in avere", "Si usano sempre e solo due conti", "Il totale in dare è maggiore del totale in avere", "Ogni conto si muove una volta in dare e una in avere"], 0),
  choice(H("co-1-06", 1, "priorita", "La posta del mattino", "Oggi è il 12 maggio. Regola dell'ufficio: si paga prima ciò che scade prima; a parità di scadenza, l'importo più alto. Quale fattura paghi per prima?", "Guarda prima le date e solo dopo gli importi.", "Se due fatture scadono lo stesso giorno, vale la seconda parte della regola."),
    ["9.000 €, scade il 14 maggio", "140 €, scade il 12 maggio", "820 €, scade il 12 maggio", "2.300 €, scade il 20 maggio"], 2),
];

// ---------------------------------------------------------------- Livello 2: Contabile junior
const junior: Puzzle[] = [
  // PRATICHE
  match(H("co-2-01", 2, "precisione", "L'acquisto di merci", "Hai comprato merci per 1.000 € più IVA al 22%, da pagare tra 60 giorni. Collega ogni conto al suo movimento.", "I costi e i crediti aumentano dalla stessa parte.", "Il debito verso il fornitore comprende anche l'IVA."),
    [["Merci c/acquisti", "Dare 1.000 €"], ["IVA a credito", "Dare 220 €"], ["Debiti verso fornitori", "Avere 1.220 €"]], "ledger"),
  euro(H("co-2-02", 2, "calcolo", "Scorporare l'IVA", "Un incasso di 732 € comprende l'IVA al 22%. Qual è l'imponibile?", "732 € è il 122% dell'imponibile.", "Non si toglie il 22% da 732: si divide il totale per il coefficiente giusto."),
    600, "calculator"),
  euro(H("co-2-03", 2, "controllo", "Il fondo cassa", "Stamattina in cassa c'erano 480 €. Oggi: incasso di 350 €, pagamento di 75 €, incasso di 120 €, pagamento di 210 €. Quanto devi trovare in cassa stasera?", "Somma tutti gli incassi e, a parte, tutti i pagamenti.", "Saldo finale = saldo iniziale + incassi - pagamenti."),
    665, "calculator"),
  choice(H("co-2-04", 2, "controllo", "La fattura che non torna", "Quattro fatture, tutte con IVA al 22%. In quale il totale è sbagliato?", "Ricalcola ogni volta imponibile più IVA.", "Qui le quattro IVA sono giuste: guarda bene le somme."),
    ["Imponibile 200 €, IVA 44 €, totale 244 €", "Imponibile 350 €, IVA 77 €, totale 427 €", "Imponibile 500 €, IVA 110 €, totale 610 €", "Imponibile 150 €, IVA 33 €, totale 173 €"], 3, "documents"),
  // TEORICHE
  choice(H("co-2-05", 2, "normativa", "Il conto economico", "Quale di queste voci si trova nel conto economico del bilancio?", "Il conto economico raccoglie costi e ricavi dell'anno.", "Crediti, debiti e denaro in banca descrivono il patrimonio in un certo momento."),
    ["Crediti verso clienti", "Costi per servizi", "Depositi bancari", "Debiti verso fornitori"], 1),
  // Se importo > 5.000 allora due firme; una sola firma e regola rispettata = importo non oltre 5.000.
  choice(H("co-2-06", 2, "logica", "Le due firme", "Regola: ogni pagamento oltre 5.000 € richiede due firme. Un pagamento eseguito nel rispetto della regola ha una sola firma. Che cosa si può dire con certezza?", "Che cosa sarebbe servito se l'importo fosse stato oltre la soglia?", "La regola non dice nulla di preciso sui pagamenti sotto la soglia, tranne che due firme non sono obbligatorie."),
    ["L'importo è esattamente di 5.000 €", "L'importo supera 5.000 €", "L'importo non supera 5.000 €", "Il pagamento non è valido"], 2),
];

// ---------------------------------------------------------------- Livello 3: Contabile
const contabile: Puzzle[] = [
  // PRATICHE
  euro(H("co-3-01", 3, "calcolo", "La quota di ammortamento", "Un macchinario costa 12.000 €, più 1.500 € di trasporto e installazione (IVA esclusa e detraibile). Si ammortizza in 5 anni a quote costanti, senza valore residuo e con quota intera già dal primo anno. Quanto vale la quota annua?", "Le spese per portare il bene in azienda e farlo funzionare fanno parte del suo costo.", "Quote costanti: lo stesso importo ogni anno."),
    2700, "calculator"),
  euro(H("co-3-02", 3, "calcolo", "La polizza a cavallo d'anno", "Il 1° ottobre paghi 2.400 € per una polizza che copre 12 mesi, dal 1° ottobre al 30 settembre. L'esercizio chiude il 31 dicembre. Ragionando in mesi, quanto vale il risconto attivo?", "Trova il costo di un mese di polizza.", "Il risconto è la parte di costo che riguarda i mesi dell'anno dopo."),
    1800, "calculator"),
  match(H("co-3-03", 3, "normativa", "Ratei e risconti", "Fine esercizio: collega ogni situazione alla voce corretta.", "Risconto: il denaro si è già mosso. Rateo: il denaro si muoverà dopo.", "Attivo o passivo: chiediti se per l'azienda è un credito (o un costo rinviato) oppure un debito (o un ricavo rinviato)."),
    [["Affitto già pagato che riguarda in parte l'anno prossimo", "Risconto attivo"], ["Canone già incassato che riguarda in parte l'anno prossimo", "Risconto passivo"], ["Interessi maturati a nostro favore, da incassare l'anno prossimo", "Rateo attivo"], ["Interessi maturati a nostro carico, da pagare l'anno prossimo", "Rateo passivo"]], "ledger"),
  // Contabilità 8.450 > banca 8.415: manca in contabilità un'uscita di 35.
  choice(H("co-3-04", 3, "controllo", "I 35 euro di differenza", "Il conto Banca in contabilità segna 8.450 €, l'estratto conto alla stessa data 8.415 €. Un solo movimento spiega la differenza. Quale?", "La banca ha meno di quanto risulta a noi.", "Per ogni ipotesi chiediti quale dei due saldi risulterebbe più basso."),
    ["Un assegno di 35 € emesso e registrato, non ancora incassato", "Commissioni di 35 € addebitate dalla banca, non ancora registrate", "Un bonifico di 35 € accreditato in banca, non ancora registrato", "Commissioni di 35 € registrate da noi, non ancora addebitate"], 1, "documents"),
  sequence(H("co-3-05", 3, "precisione", "La riconciliazione bancaria", "Metti in ordine i passi per riconciliare il conto Banca con l'estratto conto del mese.", "Si parte da un punto in cui i due documenti sono d'accordo.", "Prima si trovano le differenze, poi si capiscono, poi si registra."),
    ["Verifica che i saldi di inizio mese siano riconciliati", "Spunta i movimenti presenti in entrambi i documenti", "Cerca la causa dei movimenti rimasti senza riscontro", "Registra in contabilità i movimenti che mancavano", "Ricalcola il saldo e verifica che ogni differenza rimasta sia spiegata"], "procedure"),
  // TEORICHE
  choice(H("co-3-06", 3, "normativa", "Quanto si conservano?", "Secondo il codice civile (art. 2220), per quanti anni dall'ultima registrazione si conservano le scritture contabili?", "Un anno o due non bastano: servono anche dopo molto tempo.", "È lo stesso numero di anni della prescrizione ordinaria."),
    ["2 anni", "5 anni", "30 anni", "10 anni"], 3),
  // 5.200 + 2.100 + 2.400 = 9.700; con altri 900 si arriva a 10.600.
  choice(H("co-3-07", 3, "priorita", "Lo scadenzario", "Oggi puoi spendere 10.000 €. Regola: prima gli stipendi, poi le imposte, poi i fornitori in ordine di scadenza; niente pagamenti parziali e ci si ferma al primo che non si riesce a coprire. Da pagare: Fornitore Brina 900 € (scade il 15), stipendi 5.200 €, Fornitore Alba 2.400 € (scade il 10), imposte 2.100 €. Che cosa paghi?", "Metti prima le voci nell'ordine della regola, poi somma una alla volta.", "Fermati quando il totale supererebbe la somma disponibile."),
    ["Stipendi, imposte e Fornitore Alba", "Stipendi, imposte e Fornitore Brina", "Stipendi e imposte soltanto", "Stipendi, imposte e tutti e due i fornitori"], 0),
  choice(H("co-3-08", 3, "logica", "Il numero che manca", "Le fatture emesse hanno una numerazione progressiva unica. Nel registro trovi i numeri 41, 42, 43, 45 e 46. Che cosa si può dire con certezza?", "Separa quello che vedi dalle spiegazioni possibili.", "Un registro mostra che cosa c'è, non perché qualcosa manca."),
    ["La fattura 44 non è stata pagata", "La fattura 44 è stata cancellata di proposito", "La sequenza ha un salto e va cercato il motivo", "Due fatture hanno lo stesso numero"], 2),
];

// ---------------------------------------------------------------- Livello 4: Contabile senior
const senior: Puzzle[] = [
  // PRATICHE
  euro(H("co-4-01", 4, "calcolo", "La liquidazione IVA", "Nel periodo hai vendite per 18.000 € con IVA al 22% e per 5.000 € con IVA al 10% (imponibili). L'IVA detraibile sugli acquisti è di 2.760 € e c'è un credito IVA precedente di 400 €. Quanta IVA devi versare?", "Calcola l'IVA a debito separatamente per ogni aliquota.", "Dall'IVA a debito si tolgono sia l'IVA detraibile sia il credito precedente."),
    1300, "calculator"),
  // Valore contabile 10.000 - 7.000 = 3.000; plusvalenza 1.000; dare 4.880 + 7.000 = avere 10.000 + 880 + 1.000.
  match(H("co-4-02", 4, "precisione", "Il macchinario venduto", "Vendi a credito per 4.000 € più IVA al 22% un macchinario costato 10.000 € e già ammortizzato per 7.000 €. In un'unica scrittura, collega ogni conto al suo movimento.", "Costo storico e fondo ammortamento del bene vanno chiusi tutti e due.", "Confronta il prezzo di vendita senza IVA con il valore ancora da ammortizzare; alla fine dare e avere devono coincidere."),
    [["Crediti verso clienti", "Dare 4.880 €"], ["Fondo ammortamento macchinari", "Dare 7.000 €"], ["Macchinari", "Avere 10.000 €"], ["IVA a debito", "Avere 880 €"], ["Plusvalenza", "Avere 1.000 €"]], "ledger"),
  euro(H("co-4-03", 4, "controllo", "Dal saldo banca al saldo contabile", "L'estratto conto chiude a 15.200 €. Assegni emessi e registrati, non ancora addebitati: 1.350 €. Versamenti registrati, non ancora accreditati: 600 €. Commissioni già addebitate dalla banca, non ancora registrate: 40 €. Quale saldo mostra ora il conto Banca in contabilità?", "Parti dal saldo della banca e chiediti, per ogni voce, che cosa sa la contabilità che la banca non sa ancora.", "Le commissioni la contabilità non le conosce ancora: il suo saldo non le ha tolte."),
    14490, "calculator"),
  choice(H("co-4-04", 4, "controllo", "Il nuovo IBAN", "Un'email con il logo del fornitore Officine Belcolle chiede di pagare la fattura di oggi su un nuovo IBAN. Che cosa fai per prima cosa?", "Chi ha scritto l'email controlla anche le risposte a quell'email.", "Serve una conferma da un contatto che conoscevi già prima del messaggio."),
    ["Rispondo all'email chiedendo una conferma scritta firmata", "Pago sul nuovo IBAN e conservo l'email come prova", "Faccio un bonifico di prova da 1 € sul nuovo IBAN", "Sospendo e chiamo il fornitore al numero già in anagrafica"], 3, "documents"),
  sequence(H("co-4-05", 4, "priorita", "La chiusura dell'esercizio", "Metti in ordine i passi della chiusura dei conti di fine anno.", "Le scritture di assestamento si fanno su saldi già controllati.", "Il risultato nasce dai conti economici; i conti patrimoniali si chiudono per ultimi."),
    ["Riconcilia i saldi di banca, clienti e fornitori", "Registra ammortamenti, ratei e risconti", "Controlla il bilancio di verifica dopo gli assestamenti", "Chiudi i conti di costo e ricavo e rileva il risultato", "Chiudi i conti patrimoniali"], "procedure"),
  // TEORICHE
  choice(H("co-4-06", 4, "normativa", "L'inversione contabile", "Ricevi da un fornitore italiano una fattura senza IVA, emessa correttamente in inversione contabile (reverse charge). Che cosa fai?", "Con l'inversione contabile chi deve l'imposta non è il venditore.", "L'IVA va calcolata da chi compra e l'operazione tocca tutti e due i registri."),
    ["La registro solo tra gli acquisti, come operazione esente da IVA", "La integro con l'IVA e la annoto nei registri vendite e acquisti", "La rimando al fornitore, che deve aggiungere l'IVA e riemetterla", "Verso l'IVA al fornitore con un bonifico separato dalla fattura"], 1),
  euro(H("co-4-07", 4, "calcolo", "Gli interessi del mutuo", "Un mutuo prevede interessi di 1.800 € ogni sei mesi, pagati alla fine del semestre, il 1° marzo e il 1° settembre. L'esercizio chiude il 31 dicembre. Ragionando in mesi, quanto vale il rateo passivo?", "Conta i mesi interi passati dall'ultimo pagamento alla chiusura.", "Trova gli interessi di un mese, poi moltiplica per i mesi maturati."),
    1200),
  // Avere più basso di 270: 1.520 - 1.250 = 270 (gli altri: 360, 720, 90).
  choice(H("co-4-08", 4, "logica", "Le cifre scambiate", "Nel bilancio di verifica il totale dare supera il totale avere di 270 €. L'unico errore è un importo in avere trascritto con due cifre scambiate. Quale?", "L'importo trascritto è più basso di quello vero.", "Per ogni ipotesi calcola la differenza tra importo vero e importo trascritto."),
    ["840 € trascritto come 480 €", "910 € trascritto come 190 €", "1.520 € trascritto come 1.250 €", "760 € trascritto come 670 €"], 2),
];

// ---------------------------------------------------------------- Livello 5: Responsabile amministrativo
const responsabile: Puzzle[] = [
  // PRATICHE
  // 5% di 48.000 = 2.400, ma il limite è 50.000 / 5 = 10.000 e ne mancano 1.500.
  euro(H("co-5-01", 5, "normativa", "La riserva legale", "Codice civile, art. 2430: almeno il 5% dell'utile annuo va a riserva legale, finché la riserva non raggiunge un quinto del capitale sociale. Una S.p.A. ha capitale di 50.000 €, riserva legale di 8.500 € e utile di 48.000 €. Qual è l'accantonamento minimo obbligatorio?", "Calcola sia il 5% dell'utile sia il limite della riserva.", "L'obbligo si ferma quando la riserva arriva al limite: controlla quanto manca."),
    1500, "calculator"),
  choice(H("co-5-02", 5, "controllo", "Sotto la soglia", "In azienda i pagamenti oltre 5.000 € richiedono una seconda firma. Quale gruppo di pagamenti fa sospettare che qualcuno stia aggirando il controllo?", "Cerca una spesa unica che, sommata, avrebbe richiesto la seconda firma.", "Importi uguali ogni mese o già firmati da due persone non aggirano nulla."),
    ["Affitto di 4.900 € pagato ogni mese allo stesso locatore, come da contratto", "Due fatture da 4.900 € e 4.800 € dello stesso fornitore, stesso giorno, stesso lavoro", "Una fattura da 9.700 € di un fornitore nuovo, con due firme e ordine approvato", "Tre fatture da 300 € di tre fornitori diversi, per tre riparazioni diverse"], 1, "documents"),
  // 100 x 12 + 80 x 17 = 1.200 + 1.360.
  euro(H("co-5-03", 5, "calcolo", "Il valore del magazzino", "Le rimanenze si valutano, articolo per articolo, al minore tra il costo e il valore di realizzo ricavabile dal mercato. Lampade: 100 pezzi, costo 12 €, realizzo 15 €. Sedie: 80 pezzi, costo 20 €, realizzo 17 €. Quanto valgono in bilancio le rimanenze?", "Scegli il valore unitario giusto separatamente per ogni articolo.", "Non sempre il minore è il costo: controlla i due articoli."),
    2560, "calculator"),
  sequence(H("co-5-04", 5, "normativa", "Il percorso del bilancio", "In una S.p.A. con collegio sindacale, metti in ordine i passaggi del bilancio d'esercizio.", "I soci decidono su un documento già preparato, controllato e consultabile.", "Nel registro delle imprese va il bilancio definitivo."),
    ["Gli amministratori redigono il progetto di bilancio", "Il collegio sindacale riceve il progetto e prepara la relazione", "Progetto e relazioni restano depositati in sede per i soci", "L'assemblea approva il bilancio", "Il bilancio approvato si deposita nel registro delle imprese"], "procedure"),
  // TEORICHE
  match(H("co-5-05", 5, "controllo", "Rischi e controlli", "Collega ogni rischio al controllo pensato per prevenirlo o scoprirlo.", "Chiediti quale controllo farebbe emergere proprio quel problema.", "Chi può creare un'anagrafica e anche pagare ha troppo potere da solo."),
    [["Un dipendente crea un fornitore falso e lo paga", "Anagrafica fornitori e pagamenti affidati a persone diverse"], ["La stessa fattura viene pagata due volte", "Blocco se fornitore, numero e data sono già registrati"], ["Il cassiere nasconde un ammanco", "Conta di cassa a sorpresa fatta da un'altra persona"], ["Si paga merce mai arrivata", "Confronto tra ordine, documento di consegna e fattura"]]),
  // 22.000 + 40.000 x 85% - 51.000.
  euro(H("co-5-06", 5, "calcolo", "La liquidità di fine mese", "In banca ci sono 22.000 €. Questo mese sono previsti incassi per 40.000 €, ma il 15% arriverà il mese prossimo, e uscite per 51.000 €. Quale saldo prevedi a fine mese?", "Conta solo gli incassi che arrivano davvero entro il mese.", "Saldo iniziale, più incassi del mese, meno uscite."),
    5000),
  choice(H("co-5-07", 5, "normativa", "Il cliente fallito a gennaio", "Al 31 dicembre un cliente era già in grave crisi e ti doveva 20.000 €. A gennaio fallisce e il credito risulta perso; il bilancio al 31 dicembre non è ancora stato redatto. Che cosa fai?", "Chiediti quando è nata la perdita, non quando ne hai avuto notizia.", "La prudenza chiede di considerare le perdite dell'esercizio anche se conosciute dopo la chiusura."),
    ["Rilevo la perdita nel bilancio dell'anno dopo, quando c'è stato il fallimento", "Lascio il credito a 20.000 € e aspetto la fine della procedura", "Divido la perdita in parti uguali tra i due bilanci", "Svaluto il credito già nel bilancio chiuso al 31 dicembre"], 3),
  choice(H("co-5-08", 5, "priorita", "Le segnalazioni del lunedì", "Sono le 9 e hai quattro segnalazioni. Regola: prima ciò che oggi può causare una perdita di denaro difficile da recuperare. Da quale cominci?", "Guarda sia l'importo sia l'ora in cui non si torna più indietro.", "Un errore correggibile domani può aspettare."),
    ["Bonifico di 18.000 € in partenza alle 11 verso un IBAN cambiato ieri via email", "Differenza di 12 € nella conta di cassa di venerdì", "Report mensile per la direzione, da consegnare domani", "Fattura a un cliente con la descrizione incompleta, da correggere entro venerdì"], 0),
];

// ---------------------------------------------------------------- Stanze e prop
// Misure delle stanze e degli oggetti: docs/room-schema.md. Gli unici ingombri sono le prop:
// la partenza (centro, z = +depth/2 - 1.2) e il corridoio centrale x in [-0.9, 0.9] restano liberi.
type Def = { id: string; level: number; title: string; layout: string; timeLimitSec: number; pick: number; pool: Puzzle[]; props: SceneProp[] };

const DEFS: Def[] = [
  {
    id: "co-addetto", level: 1, title: "Addetto amministrativo", layout: "contabile-ingresso", timeLimitSec: 360, pick: 3, pool: addetto,
    props: [
      slot({ id: "scrivania-calcolatrice", type: "calculator-desk", position: [-4.55, 0, -1.2], rotationY: W, label: "Scrivania con la calcolatrice" }),
      slot({ id: "schedario-fatture", type: "filing-cabinet", position: [-4.65, 0, 1.6], rotationY: W, label: "Schedario delle fatture" }),
      slot({ id: "scaffale-registri", type: "ledger-shelf", position: [4.75, 0, 0.5], rotationY: E, label: "Scaffale dei registri" }),
      { id: "banco-accettazione", type: "desk", position: [4.45, 0, -2.2], rotationY: E, label: "Banco dell'accettazione" },
      { id: "pianta-ingresso", type: "plant", position: [-4.5, 0, 3.5], label: "Pianta" },
      { id: "pianta-porta", type: "plant", position: [2.2, 0, -3.6], label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "co-junior", level: 2, title: "Contabile junior", layout: "contabile-archivio", timeLimitSec: 480, pick: 3, pool: junior,
    props: [
      slot({ id: "schedario-clienti", type: "filing-cabinet", position: [-5.65, 0, -2], rotationY: W, label: "Schedario dei clienti" }),
      slot({ id: "scaffale-prima-nota", type: "ledger-shelf", position: [-5.75, 0, 1.5], rotationY: W, label: "Scaffale della prima nota" }),
      slot({ id: "scrivania-archivio", type: "calculator-desk", position: [5.55, 0, -1], rotationY: E, label: "Scrivania dell'archivista" }),
      { id: "schedario-vecchio", type: "filing-cabinet", position: [-5.65, 0, -3.4], rotationY: W, label: "Schedario degli anni passati" },
      { id: "scaffale-est", type: "ledger-shelf", position: [5.75, 0, 2], rotationY: E, label: "Faldoni archiviati" },
      { id: "scaffale-nord", type: "ledger-shelf", position: [-3, 0, -4.75], label: "Faldoni archiviati" },
      { id: "armadio-cancelleria", type: "cabinet", position: [3, 0, -4.65], label: "Armadio della cancelleria" },
      door(10),
    ],
  },
  {
    id: "co-contabile", level: 3, title: "Contabile", layout: "contabile-ufficio", timeLimitSec: 600, pick: 4, pool: contabile,
    props: [
      slot({ id: "scrivania-contabile", type: "calculator-desk", position: [-5.55, 0, -2], rotationY: W, label: "Scrivania del contabile" }),
      slot({ id: "schedario-banca", type: "filing-cabinet", position: [-5.65, 0, 1], rotationY: W, label: "Schedario degli estratti conto" }),
      slot({ id: "scaffale-giornale", type: "ledger-shelf", position: [5.75, 0, -2], rotationY: E, label: "Scaffale del libro giornale" }),
      slot({ id: "lavagna-scadenze", type: "whiteboard", position: [5.75, 0, 1.5], rotationY: E, label: "Lavagna delle scadenze" }),
      { id: "scrivania-collega", type: "desk", position: [-3, 0, -4.5], label: "Scrivania di un collega" },
      { id: "pianta", type: "plant", position: [3, 0, -4.6], label: "Pianta" },
      { id: "armadio", type: "cabinet", position: [3.2, 0, 4.6], rotationY: Math.PI, label: "Armadio dei documenti" },
      door(10),
    ],
  },
  {
    id: "co-senior", level: 4, title: "Contabile senior", layout: "contabile-riunioni", timeLimitSec: 720, pick: 4, pool: senior,
    props: [
      slot({ id: "lavagna-chiusura", type: "whiteboard", position: [-4.75, 0, -0.8], rotationY: W, label: "Lavagna della chiusura" }),
      slot({ id: "scrivania-iva", type: "calculator-desk", position: [4.55, 0, -1.5], rotationY: E, label: "Scrivania della liquidazione IVA" }),
      slot({ id: "schedario-cespiti", type: "filing-cabinet", position: [4.65, 0, 1.2], rotationY: E, label: "Schedario dei cespiti" }),
      slot({ id: "scaffale-bilanci", type: "ledger-shelf", position: [-4.75, 0, 1.8], rotationY: W, label: "Scaffale dei bilanci" }),
      { id: "tavolo-revisori", type: "desk", position: [-2.9, 0, -3.45], label: "Tavolo dei revisori" },
      { id: "pianta", type: "plant", position: [2.3, 0, -3.6], label: "Pianta" },
      door(8),
    ],
  },
  {
    id: "co-responsabile", level: 5, title: "Responsabile amministrativo", layout: "contabile-direzione", timeLimitSec: 840, pick: 4, pool: responsabile,
    props: [
      slot({ id: "cassaforte", type: "safe", position: [-5.6, 0, -2.5], rotationY: W, label: "Cassaforte" }),
      slot({ id: "scrivania-direzione", type: "calculator-desk", position: [5.55, 0, -2], rotationY: E, label: "Scrivania dei conti" }),
      slot({ id: "scaffale-libri-sociali", type: "ledger-shelf", position: [-5.75, 0, 1], rotationY: W, label: "Scaffale dei libri sociali" }),
      slot({ id: "lavagna-controlli", type: "whiteboard", position: [5.75, 0, 1.5], rotationY: E, label: "Lavagna dei controlli" }),
      { id: "scrivania-responsabile", type: "desk", position: [-3, 0, -4.5], label: "Scrivania del responsabile" },
      { id: "schedario-riservato", type: "filing-cabinet", position: [3.2, 0, -4.65], label: "Schedario riservato" },
      { id: "pianta", type: "plant", position: [-5.5, 0, 4.5], label: "Pianta" },
      door(10),
    ],
  },
];

export const ROLE_CONTABILE_ROOMS: Room[] = DEFS.map((d) => ({
  id: d.id,
  role: "contabile",
  title: d.title,
  level: d.level,
  pick: d.pick,
  timeLimitSec: d.timeLimitSec,
  skills: [...new Set(d.pool.map((p) => p.skill))],
  scene: { layout: d.layout, props: d.props },
  puzzles: d.pool,
}));
