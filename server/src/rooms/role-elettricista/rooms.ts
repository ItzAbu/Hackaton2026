// Le 5 stanze del ruolo "elettricista" (prove pratiche = data.view, teoriche = senza view).
// Riferimenti: CEI 64-8, DM 37/08, CEI EN 50110. I contenuti vanno ricontrollati da un elettricista prima dell'uso con candidati veri.
// Le soluzioni e gli aiuti stanno SOLO qui: toPublicRoom (catalog.ts) non li copia mai nella vista del candidato.
import type { NetworkNode, NetworkSolution, Puzzle, Room, SceneProp } from "../types.js";
import { E, H, W, choice, door, match, network, numeric, sequence, slot } from "../build.js";
import { NETWORK_ENABLED } from "../network/enabled.js";

type CatalogPuzzle = Puzzle;
type CatalogRoom = { id: string; level: number; title: string; layout: string; role: string; timeLimitSec: number; pick: number; skills: string[]; pool: Puzzle[]; props: SceneProp[]; places?: Room["places"] };

// Impianti da costruire (CEI 64-8): i comandi interrompono la fase, blu solo per il neutro, giallo-verde solo per la terra.
// Per la fase vanno bene marrone, nero e grigio: contano solo quelli offerti dall'enigma.
const F = "marrone|nero|grigio";
// Punti di fissaggio di el-apprendista: dicono dove, mai che cosa ci va
const NEAR_BENCH = "Sul muro vicino al banco con il tester, a 1,1 m da terra";
const LOW = "Sul muro della parete di montaggio, a 0,45 m da terra";
const BY_DOOR = "Accanto alla porta, a 1,1 m da terra";
const FAR_END = "In fondo alla stanza, sul muro di fronte alla porta, a 1,1 m da terra";
const LEFT_LOW = "In basso sul muro della porta, a 0,45 m da terra";

// ---------------------------------------------------------------- Livello 1: Apprendista
const apprendista: CatalogPuzzle[] = [
  // PRATICHE
  match(H("el-1-01", 1, "sicurezza", "I colori dei fili", "Collega ogni filo alla sua funzione.", "Il giallo-verde è sempre il filo di terra.", "Il blu è il neutro; marrone, nero e grigio sono le fasi."),
    [["Filo blu", "Neutro (N)"], ["Filo giallo-verde", "Protezione di terra (PE)"], ["Filo marrone", "Fase (L)"]], "wiring"),
  choice(H("el-1-02", 1, "sicurezza", "Quale interruttore apro?", "Devi cambiare il faretto del corridoio. Nel quadro vuoi togliere tensione solo alla linea delle luci del corridoio, per poi verificare con il tester. Quale interruttore abbassi?", "Leggi le targhette: cerca la linea che alimenta le luci.", "Le prese e il generale non servono: togli tensione solo dove lavori."),
    ["Magnetotermico 16 A - Prese ufficio", "Magnetotermico 10 A - Luci corridoio", "Differenziale 30 mA - Generale", "Magnetotermico 16 A - Prese cucina"], 1, "panel"),
  numeric(H("el-1-03", 1, "circuiti", "Il tester sulla presa", "Il multimetro, in misura di tensione alternata, è collegato ai due fori di una normale presa di casa italiana. Quanti volt legge?", "È la tensione nominale monofase in Italia.", "Un numero a tre cifre che comincia per 2."),
    230, "V", "multimeter"),
  sequence(H("el-1-04", 1, "sicurezza", "Cambiare una lampadina", "Metti in ordine i passi per sostituire in sicurezza una lampadina di una plafoniera.", "Prima si toglie tensione, poi si controlla che sia davvero tolta.", "La tensione si ridà solo alla fine, per la prova."),
    ["Togli tensione dall'interruttore del quadro", "Verifica con il tester che non ci sia tensione", "Svita la lampadina bruciata e avvita la nuova", "Ridai tensione e prova che si accenda"], "procedure"),
  // TEORICHE
  choice(H("el-1-05", 1, "sicurezza", "Che cosa indosso?", "Devi lavorare vicino a parti che potrebbero essere in tensione. Quale dotazione è corretta?", "I guanti devono essere isolanti, non da giardinaggio.", "Gli occhi si proteggono sempre dagli archi e dalle scintille."),
    ["Guanti isolanti ed occhiali di protezione", "Guanti di cotone da giardinaggio", "Nessuna protezione, se si sta attenti"], 0),
  choice(H("el-1-06", 1, "circuiti", "La tensione tra le fasi", "In un impianto trifase italiano, quanti volt ci sono tra due fasi?", "Tra una fase e il neutro ci sono 230 V.", "Tra due fasi la tensione è maggiore: circa 1,73 volte."),
    ["230 V", "400 V", "24 V"], 1),
  match(H("el-1-07", 1, "sicurezza", "Gli attrezzi", "Collega ogni attrezzo al suo uso.", "Lo spelafili lavora sulla guaina del filo.", "Il nastro isolante serve per coprire le parti nude."),
    [["Pinza spelafili", "Toglie la guaina dal filo"], ["Multimetro", "Misura tensione e corrente"], ["Nastro isolante", "Copre e isola le giunzioni"], ["Cacciavite isolato", "Stringe le viti dei morsetti in sicurezza"]]),
  // lg-el-1: regola "se non verifichi l'assenza di tensione, non inizi" = "se inizi, hai verificato". Marco ha rispettato la regola → ha verificato.
  choice(H("el-1-08", 1, "logica", "La regola del cantiere", "Regola del cantiere: se non è stata verificata l'assenza di tensione, non si inizia a lavorare. Marco ha iniziato a lavorare e ha rispettato la regola. Cosa si può dire con certezza?", "Se Marco avesse saltato la verifica, avrebbe potuto iniziare?", "Se ha iniziato nel rispetto della regola, la verifica c'è stata."),
    ["Marco ha verificato l'assenza di tensione", "Marco non ha verificato l'assenza di tensione", "Nel cantiere non c'era mai tensione"], 0),
  // IMPIANTI
  // el-1-20: fase quadro → interruttore → lampada; neutro e terra diretti alla lampada. Interruttore aperto = lampada senza fase.
  // Il pulsante non va bene: la lampada si spegnerebbe appena lo si lascia. Il punto in basso è da presa e resta libero.
  network(H("el-1-20", 1, "circuiti", "Il punto luce", "Prima monta i pezzi, poi collegali. Il quadro va sulla parete di montaggio, la lampada sul soffitto, il suo comando vicino al banco. La lampada deve restare accesa anche quando togli il dito dal comando. Rispetta i colori dei fili e collega la lampada a terra. Non servono tutti i pezzi né tutti i punti.", "Il pulsante funziona solo finché lo premi: qui serve l'interruttore, sulla strada della fase.", "Neutro e terra vanno dal quadro alla lampada senza passare dall'interruttore."), "electric",
    {},
    [["parete.L", "banco.1", F], ["banco.2", "soffitto.L", F], ["parete.N", "soffitto.N", "blu"], ["parete.PE", "soffitto.PE", "giallo-verde"]],
    ["marrone", "nero", "blu", "giallo-verde"],
    {
      points: {
        parete: ["quadro", 0, "Sulla parete di montaggio, in alto a sinistra"], soffitto: ["lampada", 2, "Sul soffitto, verso il centro della stanza"],
        banco: ["interruttore", 5, NEAR_BENCH], basso: ["", 6, LOW],
      },
      extra: ["pulsante", "presa", "valvola"],
    }),
  // el-1-21: L-L, N-N, PE-PE, tutto in 2,5 mm² come chiede il testo per la linea della presa da 16 A.
  network(H("el-1-21", 1, "circuiti", "Una presa da 16 A", "Collega la presa al quadro. È una presa da 16 A: tutta la linea va fatta con filo da 2,5 mm².", "Servono tre fili: fase, neutro e terra.", "Guarda la sezione scritta sulle bobine: qui 1,5 mm² non basta."), "electric",
    { q: ["quadro", 0], p: ["presa", 6] },
    [["q.L", "p.L", "marrone-2.5"], ["q.N", "p.N", "blu-2.5"], ["q.PE", "p.PE", "giallo-verde-2.5"]],
    ["marrone", "blu", "giallo-verde", "marrone-2.5", "blu-2.5", "giallo-verde-2.5"]),
  // el-1-22: fase e neutro passano dal magnetotermico, la terra va diretta. Il differenziale puro non protegge da sovraccarichi e cortocircuiti.
  network(H("el-1-22", 1, "circuiti", "La presa e la sua protezione", "Il quadro è già montato e contiene già il differenziale. Aggiungi una presa da 16 A nel punto in basso e, sulla parete di montaggio, la protezione della sua linea da sovraccarichi e cortocircuiti. Usa filo da 2,5 mm² per tutta la linea. Non servono tutti i pezzi né tutti i punti.", "Il differenziale protegge dalle scosse. Da sovraccarichi e cortocircuiti protegge il magnetotermico.", "Fase e neutro passano dal magnetotermico, la terra va dritta dal quadro alla presa."), "electric",
    { q: ["quadro", 0] },
    [["q.L", "parete.in-L", "marrone-2.5"], ["q.N", "parete.in-N", "blu-2.5"], ["parete.out-L", "basso.L", "marrone-2.5"], ["parete.out-N", "basso.N", "blu-2.5"], ["q.PE", "basso.PE", "giallo-verde-2.5"]],
    ["marrone", "blu", "giallo-verde", "marrone-2.5", "blu-2.5", "giallo-verde-2.5"],
    {
      points: { parete: ["magnetotermico", 1, "Sulla parete di montaggio, in alto, secondo posto da sinistra"], basso: ["presa", 6, LOW], banco: ["", 5, NEAR_BENCH] },
      extra: ["differenziale", "interruttore", "sifone"],
    }),
];

// ---------------------------------------------------------------- Livello 2: Aiuto elettricista
const aiuto: CatalogPuzzle[] = [
  // PRATICHE
  // el-2-01: I = P / V = 2300 W / 230 V = 10 A.
  numeric(H("el-2-01", 2, "calcolo", "La stufa", "Il multimetro legge 230 V su una stufa da 2300 W. Quanta corrente assorbe la stufa?", "Dalla potenza: P = V × I.", "Si divide la potenza per la tensione."),
    10, "A", "multimeter"),
  match(H("el-2-02", 2, "circuiti", "La presa 2P+T", "Collega ogni filo al suo morsetto nella presa.", "La terra va al contatto centrale della presa.", "Fase e neutro vanno ai due contatti laterali: il marrone è la fase, il blu è il neutro."),
    [["Filo marrone", "Morsetto della fase (L)"], ["Filo blu", "Morsetto del neutro (N)"], ["Filo giallo-verde", "Morsetto di terra (contatto centrale)"]], "wiring"),
  match(H("el-2-03", 2, "circuiti", "Lampada con interruttore", "Collega ogni filo al suo punto: l'interruttore deve interrompere la fase.", "L'interruttore va sempre sul filo di fase, mai sul neutro.", "Dal portalampada il neutro arriva diretto, la fase passa dall'interruttore."),
    [["Fase in arrivo dal quadro", "Ingresso dell'interruttore"], ["Ritorno dall'interruttore", "Contatto centrale del portalampada"], ["Neutro (filo blu)", "Filetto laterale del portalampada"]], "wiring"),
  // el-2-04: serie: R = 10 + 10 = 20 ohm; I = V / R = 20 / 20 = 1 A.
  numeric(H("el-2-04", 2, "calcolo", "Due resistenze in serie", "Due resistenze da 10 ohm sono collegate in serie e alimentate a 20 V. Quanta corrente legge il multimetro?", "In serie le resistenze si sommano.", "I = V / R, con R totale di 20 ohm."),
    1, "A", "multimeter"),
  // PRATICA procedura
  sequence(H("el-2-05", 2, "sicurezza", "Montare una presa nuova", "Metti in ordine i passi per montare una presa nuova.", "Non si tocca nessun filo prima di avere tolto e verificato la tensione.", "I collegamenti vengono prima del fissaggio e della prova finale."),
    ["Togli tensione alla linea dal magnetotermico", "Verifica con il tester l'assenza di tensione", "Collega terra, fase e neutro ai morsetti", "Fissa la presa nella scatola e monta la placca", "Ridai tensione e prova con il tester"], "procedure"),
  // TEORICHE
  // el-2-06: V = R × I = 50 ohm × 2 A = 100 V.
  numeric(H("el-2-06", 2, "calcolo", "La legge di Ohm", "Una resistenza da 50 ohm è attraversata da 2 A. Quanti volt ci sono ai suoi capi?", "Legge di Ohm: V = R × I.", "50 × 2."),
    100, "V"),
  choice(H("el-2-07", 2, "circuiti", "Lampade in parallelo", "Due lampade identiche sono collegate in parallelo alla stessa linea. Una si brucia. Cosa fa l'altra?", "In parallelo ogni lampada ha la sua strada.", "Ognuna riceve tutta la tensione della linea."),
    ["Resta accesa", "Si spegne anche lei", "Si accende più debole"], 0),
  choice(H("el-2-08", 2, "calcolo", "La formula della potenza", "Quale formula dà la potenza elettrica?", "La potenza si misura in watt.", "Watt = volt × ampere."),
    ["P = V / I", "P = V × I", "P = I / V"], 1),
  // el-2-09: E = P × t = 2 kW × 3 h = 6 kWh.
  numeric(H("el-2-09", 2, "calcolo", "I consumi del cantiere", "Una stufa da 2 kW resta accesa per 3 ore. Quanti kWh consuma?", "Energia = potenza × tempo.", "2 × 3."),
    6, "kWh"),
  // el-2-10: Anna non è al 1 né al 3, quindi al 2; Bruno non è al 1, quindi al 3; Carla è al 1.
  choice(H("el-2-10", 2, "logica", "Chi è al primo piano?", "Anna, Bruno e Carla lavorano ognuno a un piano diverso (1, 2 o 3). Anna non è né al primo né al terzo piano. Bruno non è al primo piano. Chi lavora al primo piano?", "Parti da Anna: le resta un solo piano.", "Dopo Anna, a Bruno resta il terzo piano."),
    ["Anna", "Bruno", "Carla"], 2),
  // IMPIANTI
  // el-2-20: parallelo: le due L sullo stesso ritorno dell'interruttore, le due N sul neutro, quindi 230 V su ognuna.
  network(H("el-2-20", 2, "circuiti", "Due lampade, un interruttore", "Prima monta i pezzi, poi collegali. Il quadro è già montato. Un solo comando accanto alla porta accende insieme due lampade da 230 V sul soffitto, che restano accese anche quando togli il dito. Se una si brucia, l'altra deve restare accesa. Collega a terra tutte e due. Non servono tutti i pezzi né tutti i punti.", "Le lampade vanno in parallelo: ognuna riceve tutta la tensione.", "Il filo che esce dall'interruttore arriva alla L di entrambe le lampade."), "electric",
    { q: ["quadro", 0] },
    [["q.L", "porta.1", F], ["porta.2", "soffitto-a.L", F], ["soffitto-a.L", "soffitto-b.L", F], ["q.N", "soffitto-a.N", "blu"], ["soffitto-a.N", "soffitto-b.N", "blu"], ["q.PE", "soffitto-a.PE", "giallo-verde"], ["soffitto-a.PE", "soffitto-b.PE", "giallo-verde"]],
    ["marrone", "nero", "blu", "giallo-verde"],
    {
      points: {
        "soffitto-a": ["lampada", 2, "Sul soffitto, dal lato della parete di montaggio"], "soffitto-b": ["lampada", 3, "Sul soffitto, dal lato opposto alla parete di montaggio"],
        porta: ["interruttore", 5, BY_DOOR], basso: ["", 6, "In basso sul muro di fronte alla porta, a 0,45 m da terra"],
      },
      extra: ["pulsante", "presa"],
    }),
  // el-2-21: fase del quadro su interruttore e presa (sempre in tensione), ritorno solo alla lampada, neutro e terra comuni. La scatola è facoltativa.
  network(H("el-2-21", 2, "circuiti", "La scatola di derivazione", "Una sola linea da 1,5 mm² alimenta una presa da 10 A e una lampada. L'interruttore comanda solo la lampada: la presa resta sempre in tensione. Usa la scatola per unire i fili.", "Dalla scatola la fase va in due posti: alla presa e all'interruttore.", "Neutro e terra arrivano sia alla presa sia alla lampada."), "electric",
    { q: ["quadro", 0], s: ["scatola", 1], l: ["lampada", 3], i: ["interruttore", 5], p: ["presa", 7] },
    [["q.L", "s.L", F], ["s.L", "i.1", F], ["s.L", "p.L", F], ["i.2", "l.L", F], ["q.N", "s.N", "blu"], ["s.N", "l.N", "blu"], ["s.N", "p.N", "blu"],
      ["q.PE", "s.PE", "giallo-verde"], ["s.PE", "l.PE", "giallo-verde"], ["s.PE", "p.PE", "giallo-verde"]],
    ["marrone", "nero", "blu", "giallo-verde"]),
];

// ---------------------------------------------------------------- Livello 3: Elettricista qualificato
const qualificato: CatalogPuzzle[] = [
  // PRATICHE
  choice(H("el-3-01", 3, "normativa", "Il magnetotermico della linea prese", "Devi proteggere una linea prese realizzata con cavo da 2,5 mm². Quale magnetotermico scegli sul quadro?", "Il 10 A è per le linee luci in 1,5 mm².", "Per una linea prese da 2,5 mm² si usa tipicamente un 16 A."),
    ["Magnetotermico 10 A", "Magnetotermico 16 A", "Magnetotermico 32 A", "Differenziale 30 mA"], 1, "panel"),
  choice(H("el-3-02", 3, "sicurezza", "Proteggere le persone", "Sul quadro devi aggiungere la protezione che riduce il pericolo per le persone in caso di contatto con parti in tensione. Quale interruttore monti?", "Per le persone serve un differenziale, non un magnetotermico.", "Il valore di sicurezza per le persone è 30 mA."),
    ["Differenziale 300 mA", "Differenziale 30 mA", "Magnetotermico 16 A", "Sezionatore"], 1, "panel"),
  match(H("el-3-03", 3, "circuiti", "Il deviatore", "Nel circuito di due deviatori collega ogni morsetto al suo collegamento.", "I due comuni sono uno verso la fase e l'altro verso la lampada.", "I morsetti deviati dei due deviatori si collegano tra loro con due fili."),
    [["Comune del primo deviatore", "Fase dal quadro"], ["Comune del secondo deviatore", "Filo verso la lampada"], ["Morsetti deviati dei due deviatori", "Collegati tra loro con due fili"]], "wiring"),
  // el-3-04: P totale = 2300 + 1150 = 3450 W; I = 3450 / 230 = 15 A.
  numeric(H("el-3-04", 3, "calcolo", "La pinza amperometrica", "Su una linea a 230 V sono accesi un forno da 2300 W e un asciugacapelli da 1150 W. Quanta corrente totale legge la pinza amperometrica?", "Prima somma le due potenze.", "I = P totale / V, con P totale 3450 W."),
    15, "A", "multimeter"),
  // TEORICHE
  choice(H("el-3-05", 3, "sicurezza", "A cosa serve il differenziale", "Cosa fa il differenziale?", "Confronta la corrente che entra con quella che torna.", "Se una parte della corrente si disperde verso terra, apre il circuito."),
    ["Apre il circuito se la corrente si disperde verso terra", "Protegge solo dal sovraccarico del cavo", "Misura i consumi dell'impianto"], 0),
  choice(H("el-3-06", 3, "normativa", "La sezione dei cavi delle luci", "Quale sezione si usa tipicamente per una linea luci?", "È la sezione più piccola tra quelle usate in un impianto civile.", "Per le prese si sale a 2,5 mm²."),
    ["0,5 mm²", "1,5 mm²", "6 mm²"], 1),
  match(H("el-3-07", 3, "normativa", "I gradi IP", "Collega ogni grado IP alla sua protezione.", "La prima cifra riguarda polvere e oggetti solidi, la seconda l'acqua.", "IP20 non protegge dall'acqua."),
    [["IP20", "Interni asciutti: nessuna protezione dall'acqua"], ["IP44", "Protetto da spruzzi d'acqua"], ["IP65", "A tenuta di polvere e di getti d'acqua"]]),
  // lg-el-3: 50 / 12 = 4,17 → 4 punti presa interi.
  numeric(H("el-3-08", 3, "logica", "La bobina di cavo", "Una bobina contiene 50 metri di cavo. Ogni punto presa richiede 12 metri di cavo. Quanti punti presa interi puoi cablare con una bobina?", "Dividi 50 per 12.", "Un punto a metà non vale: conta solo quelli interi."),
    4),
  choice(H("el-3-09", 3, "normativa", "Il tasto T", "A cosa serve il tasto di prova (T) di un differenziale?", "Provoca una dispersione controllata.", "Va premuto periodicamente."),
    ["A verificare periodicamente che il differenziale scatti", "A togliere tensione per i lavori", "A regolare la soglia di intervento"], 0),
  // IMPIANTI
  // el-3-20: fase sul comune del deviatore vicino al quadro, due fili tra i morsetti deviati, comune dell'altro verso la lampada.
  // Lampada accesa solo se i due deviatori sono sullo stesso filo: ogni manovra, da una parte o dall'altra, cambia lo stato.
  network(H("el-3-20", 3, "circuiti", "Luce da due punti", "Prima monta i pezzi, poi collegali. Il quadro è già montato. La lampada del corridoio va sul soffitto e si comanda da due punti: accanto alla porta e in fondo alla stanza, di fronte. La fase arriva dal quadro al comando accanto alla porta; la lampada è alimentata da quello in fondo. Ogni manovra, da una parte o dall'altra, deve accenderla o spegnerla. Collegala a terra. Non servono tutti i pezzi né tutti i punti.", "Il morsetto comune di ogni deviatore guarda verso il quadro o verso la lampada.", "Tra un deviatore e l'altro passano due fili."), "electric",
    { q: ["quadro", 0] },
    [["q.L", "porta.C", F], ["porta.1", "fondo.1", F], ["porta.2", "fondo.2", F], ["fondo.C", "soffitto.L", F], ["q.N", "soffitto.N", "blu"], ["q.PE", "soffitto.PE", "giallo-verde"]],
    ["marrone", "nero", "grigio", "blu", "giallo-verde"],
    {
      points: {
        soffitto: ["lampada", 2, "Sul soffitto, verso il centro della stanza"], porta: ["deviatore", 5, BY_DOOR],
        fondo: ["deviatore", 7, FAR_END], basso: ["", 6, LEFT_LOW],
      },
      extra: ["interruttore", "pulsante"],
    }),
  // el-3-21: i due magnetotermici in parallelo sul quadro; a valle le due linee non si toccano (neutri separati). Terra comune in 2,5 mm².
  network(H("el-3-21", 3, "normativa", "Luci e prese separate", "Fai due linee separate, ognuna con il suo magnetotermico: una per la lampada con il suo interruttore, una per la presa. Usa 1,5 mm² solo per la fase e il neutro a valle del magnetotermico luci: tutto il resto, terra compresa, è da 2,5 mm².", "Fase e neutro del quadro arrivano all'ingresso di entrambi i magnetotermici.", "A valle dei magnetotermici i neutri delle due linee non si uniscono."), "electric",
    { q: ["quadro", 0], a: ["magnetotermico", 1, "Magnetotermico luci"], l: ["lampada", 3], i: ["interruttore", 6], b: ["magnetotermico", 5, "Magnetotermico prese"], p: ["presa", 7] },
    [["q.L", "a.in-L", "marrone-2.5"], ["a.in-L", "b.in-L", "marrone-2.5"], ["q.N", "a.in-N", "blu-2.5"], ["a.in-N", "b.in-N", "blu-2.5"],
      ["a.out-L", "i.1", "marrone"], ["i.2", "l.L", "marrone"], ["a.out-N", "l.N", "blu"], ["b.out-L", "p.L", "marrone-2.5"], ["b.out-N", "p.N", "blu-2.5"],
      ["q.PE", "l.PE", "giallo-verde-2.5"], ["l.PE", "p.PE", "giallo-verde-2.5"]],
    ["marrone", "blu", "giallo-verde", "marrone-2.5", "blu-2.5", "giallo-verde-2.5"]),
];

// ---------------------------------------------------------------- Livello 4: Elettricista specializzato
const specializzato: CatalogPuzzle[] = [
  // PRATICHE
  // el-4-01: le cinque regole della messa in sicurezza (CEI EN 50110).
  sequence(H("el-4-01", 4, "sicurezza", "Messa in sicurezza", "Prima di lavorare su un impianto, metti in ordine le fasi della messa in sicurezza.", "Si parte da sezionare, poi si evita che qualcuno richiuda.", "La messa a terra e in cortocircuito viene dopo la verifica dell'assenza di tensione."),
    ["Sezionare: togliere tensione", "Impedire la richiusura con lucchetto e cartello", "Verificare l'assenza di tensione", "Mettere a terra e in cortocircuito", "Proteggersi dalle parti attive vicine"], "procedure"),
  choice(H("el-4-02", 4, "diagnosi", "Dispersione verso terra", "Una lavatrice ha l'involucro in tensione e disperde corrente verso terra. Quale interruttore del quadro dovrebbe scattare?", "La dispersione verso terra è il compito del differenziale.", "Il magnetotermico guarda il sovraccarico e il corto, non la dispersione."),
    ["Magnetotermico 16 A - Prese", "Magnetotermico 10 A - Luci", "Differenziale 30 mA", "Sezionatore generale"], 2, "panel"),
  choice(H("el-4-03", 4, "diagnosi", "Troppi apparecchi", "Su una linea prese protetta con 16 A sono collegati contemporaneamente tre forni e due stufe. Dopo qualche minuto scatta un interruttore, senza dispersione. Quale?", "Il guasto è un sovraccarico, non una dispersione.", "Scatta il magnetotermico della linea, non il differenziale."),
    ["Differenziale 30 mA", "Magnetotermico 16 A - Prese", "Magnetotermico 10 A - Luci", "Sezionatore generale"], 1, "panel"),
  // el-4-04: ΔV = R × I = 0,25 ohm × 16 A = 4 V.
  numeric(H("el-4-04", 4, "calcolo", "Caduta di tensione", "Su una linea monofase passano 16 A e la resistenza totale (andata e ritorno) è 0,25 ohm. Di quanti volt cala la tensione lungo la linea?", "Legge di Ohm applicata al cavo: ΔV = R × I.", "0,25 × 16."),
    4, "V", "multimeter"),
  // TEORICHE
  choice(H("el-4-05", 4, "circuiti", "Tensione fase-neutro", "In un sistema trifase 230/400 V, quanti volt ci sono tra una fase e il neutro?", "Tra due fasi ce ne sono 400.", "È la stessa tensione della presa di casa."),
    ["400 V", "230 V", "690 V"], 1),
  choice(H("el-4-06", 4, "circuiti", "I conduttori del trifase", "Una linea trifase con neutro e terra quanti conduttori ha?", "Tre fasi, il neutro e la terra.", "3 + 1 + 1."),
    ["3", "4", "5"], 2),
  choice(H("el-4-07", 4, "sicurezza", "Il lucchetto sul sezionatore", "Perché si mette un lucchetto con un cartello sul sezionatore durante un lavoro?", "Qualcuno potrebbe non sapere che si sta lavorando.", "Si evita che l'impianto venga riacceso con le mani sui cavi."),
    ["Per impedire che qualcun altro richiuda l'interruttore", "Per tenere pulito il quadro", "Per misurare meglio la corrente"], 0),
  choice(H("el-4-08", 4, "normativa", "Caduta di tensione massima", "Per un impianto utilizzatore, quale caduta di tensione massima si raccomanda (CEI 64-8)?", "È un valore percentuale a una cifra.", "È il 4%."),
    ["15%", "0,5%", "4%"], 2),
  match(H("el-4-09", 4, "diagnosi", "Ricerca guasti", "Collega ogni sintomo alla causa più probabile.", "Il differenziale controlla la dispersione verso terra.", "Il magnetotermico scatta presto per il corto e dopo un po' per il sovraccarico."),
    [["Scatta il differenziale", "Dispersione verso terra"], ["Il magnetotermico scatta dopo molti minuti", "Sovraccarico"], ["Il magnetotermico scatta subito", "Cortocircuito"]]),
  // lg-el-4: lavoro = 3 elettricisti × 4 ore = 12 ore-persona; con 2 elettricisti 12 / 2 = 6 ore.
  numeric(H("el-4-10", 4, "logica", "Squadra ridotta", "Un lavoro richiede 3 elettricisti per 4 ore. Se ne lavorano solo 2, con lo stesso ritmo, quante ore servono?", "Calcola prima le ore di lavoro totali di tutta la squadra.", "12 ore di lavoro diviso 2 persone."),
    6, "ore"),
  // IMPIANTI
  // el-4-20: deviatore → invertitore → deviatore, due fili per tratto. L'invertitore scambia i due fili (1-3 e 2-4, oppure 1-4 e 2-3),
  // quindi anche lui cambia lo stato a ogni manovra. Il lato dei morsetti è scritto nel testo: girato al contrario funzionerebbe lo stesso.
  network(H("el-4-20", 4, "circuiti", "Luce da tre punti", "Prima monta i pezzi, poi collegali. Il quadro è già montato. La lampada del corridoio va sul soffitto e si comanda da tre punti: accanto alla porta, a metà stanza e in fondo, di fronte alla porta. La fase arriva dal quadro al comando accanto alla porta, la lampada è alimentata da quello in fondo. Sul comando a metà, 1 e 2 sono il lato della porta, 3 e 4 il lato del fondo. Collega la lampada a terra. Non servono tutti i pezzi né tutti i punti.", "Tra un comando e il successivo passano sempre due fili.", "I comuni dei deviatori vanno solo al quadro e alla lampada."), "electric",
    { q: ["quadro", 0] },
    [["q.L", "porta.C", F], ["porta.1", "meta.1", F], ["porta.2", "meta.2", F], ["meta.3", "fondo.1", F], ["meta.4", "fondo.2", F], ["fondo.C", "soffitto.L", F], ["q.N", "soffitto.N", "blu"], ["q.PE", "soffitto.PE", "giallo-verde"]],
    ["marrone", "nero", "grigio", "blu", "giallo-verde"],
    {
      points: {
        soffitto: ["lampada", 3, "Sul soffitto, verso il centro della stanza"], porta: ["deviatore", 4, BY_DOOR],
        meta: ["invertitore", 5, "A metà stanza, sul muro alla destra di chi guarda la porta, a 1,1 m da terra"], fondo: ["deviatore", 7, FAR_END], basso: ["", 6, LEFT_LOW],
      },
      extra: ["interruttore"],
    }),
  // el-4-21: pulsanti in parallelo tra fase e bobina, altro capo della bobina al neutro; contatto tra fase e lampada.
  network(H("el-4-21", 4, "circuiti", "La luce delle scale", "La luce delle scale si comanda con due pulsanti e un relè passo-passo con bobina a 230 V: ogni pressione, da un pulsante o dall'altro, la accende o la spegne. Pulsanti e contatto del relè interrompono la fase. Collega la lampada a terra.", "I due pulsanti sono in parallelo: basta premerne uno per alimentare la bobina.", "La bobina sta tra i pulsanti e il neutro, il contatto tra la fase e la lampada."), "electric",
    { q: ["quadro", 0], k: ["rele", 1, "Relè passo-passo"], l: ["lampada", 3], a: ["pulsante", 5, "Pulsante piano terra"], b: ["pulsante", 6, "Pulsante primo piano"] },
    [["q.L", "a.1", F], ["a.1", "b.1", F], ["a.2", "b.2", F], ["a.2", "k.A1", F], ["k.A2", "q.N", "blu"], ["q.L", "k.1", F], ["k.2", "l.L", F], ["q.N", "l.N", "blu"], ["q.PE", "l.PE", "giallo-verde"]],
    ["marrone", "nero", "grigio", "blu", "giallo-verde"]),
];

// ---------------------------------------------------------------- Livello 5: Responsabile tecnico
const responsabile: CatalogPuzzle[] = [
  // PRATICHE
  sequence(H("el-5-01", 5, "logica", "Pianificare il cantiere", "Metti in ordine le fasi di lavoro dell'impianto elettrico dell'ufficio, rispettando le dipendenze.", "I cavi si infilano solo dopo i tubi e le scatole.", "Le verifiche si fanno a impianto finito; la dichiarazione di conformità chiude il lavoro."),
    ["Posa di tubi e scatole", "Infilaggio dei cavi", "Montaggio di frutti, placche e cablaggio del quadro", "Verifiche iniziali e prove", "Dichiarazione di conformità e consegna"], "procedure"),
  sequence(H("el-5-02", 5, "sicurezza", "Infortunio elettrico", "Un collega è rimasto attaccato a un cavo in tensione. Metti in ordine i passi da fare.", "Prima della tua sicurezza non si tocca nessuno.", "Togli tensione, poi chiama i soccorsi, poi controlla respiro e coscienza."),
    ["Togli tensione senza toccare l'infortunato", "Chiama il 112", "Controlla coscienza e respiro", "Se non respira, avvia le manovre di rianimazione fino all'arrivo dei soccorsi"], "procedure"),
  choice(H("el-5-03", 5, "diagnosi", "Selettività dei differenziali", "A monte c'è un differenziale generale da 300 mA di tipo S (ritardato). Per avere selettività, sulla linea prese deve scattare per primo un differenziale a valle: quale monti?", "A valle serve una soglia più bassa e senza ritardo.", "I 30 mA istantanei scattano prima del generale ritardato."),
    ["Differenziale 30 mA istantaneo", "Differenziale 300 mA tipo S", "Differenziale 1 A", "Magnetotermico 16 A"], 0, "panel"),
  // el-5-04: I = P / V = 4600 W / 230 V = 20 A.
  numeric(H("el-5-04", 5, "calcolo", "Corrente di impiego", "Un carico monofase da 4600 W è alimentato a 230 V (cos φ = 1). Quale corrente di impiego Ib legge la pinza amperometrica?", "Dalla potenza: P = V × I.", "4600 / 230."),
    20, "A", "multimeter"),
  // TEORICHE
  choice(H("el-5-05", 5, "normativa", "La dichiarazione di conformità", "A fine lavori l'impresa installatrice abilitata, secondo il DM 37/08, cosa rilascia al committente?", "Il documento attesta che l'impianto è fatto a regola d'arte.", "Non è la fattura: è la dichiarazione di conformità."),
    ["La dichiarazione di conformità", "Solo la fattura", "Un verbale scritto dal committente"], 0),
  choice(H("el-5-06", 5, "sicurezza", "Priorità: sicurezza o consegna", "Trovi un quadro con un cavo scoperto in tensione e la consegna è domani. Cosa fai?", "La sicurezza viene prima del calendario.", "Si mette in sicurezza e si segnala il problema."),
    ["Metto in sicurezza e segnalo, anche se la consegna slitta", "Lo copro con il nastro e proseguo", "Lo lascio e avviso a fine lavori"], 0),
  match(H("el-5-07", 5, "normativa", "I documenti", "Collega ogni riferimento al suo significato.", "CEI 64-8 è una norma tecnica.", "Il POS è il documento di sicurezza dell'impresa per il cantiere."),
    [["DM 37/08", "Regola l'installazione degli impianti negli edifici"], ["CEI 64-8", "Norma tecnica per gli impianti utilizzatori in bassa tensione"], ["Dichiarazione di conformità", "Documento finale rilasciato dall'installatore"], ["POS", "Documento di cantiere con i rischi delle lavorazioni dell'impresa"]]),
  choice(H("el-5-08", 5, "diagnosi", "Selettività dei magnetotermici", "Un generale da 32 A alimenta una linea prese protetta da un 16 A. C'è un corto sulla linea prese. Per avere selettività cosa deve succedere?", "Il guasto deve lasciare al buio solo la parte guasta.", "Scatta il 16 A e il generale resta inserito."),
    ["Scatta solo il 16 A, il generale resta inserito", "Scatta solo il generale", "Scattano entrambi insieme"], 0),
  choice(H("el-5-09", 5, "calcolo", "Scegliere la protezione", "Una linea ha corrente di impiego Ib = 20 A e il cavo ha portata Iz = 27 A. Quale magnetotermico scegli, rispettando Ib ≤ In ≤ Iz?", "Deve reggere i 20 A senza superare la portata del cavo.", "Tra 20 A e 27 A c'è il 25 A."),
    ["16 A", "25 A", "32 A"], 1),
  // lg-el-5: 3 piani, 2 giorni a piano, due squadre in parallelo: due piani in 2 giorni, il terzo in altri 2 giorni = 4 giorni.
  numeric(H("el-5-10", 5, "logica", "Le squadre del cantiere", "Ci sono 3 piani da cablare. Ogni piano richiede 2 giorni a una squadra, e ogni squadra lavora a un piano alla volta. Con 2 squadre in parallelo, in quanti giorni finite?", "Nei primi 2 giorni le due squadre fanno 2 piani.", "Resta un piano: altri 2 giorni."),
    4, "giorni"),
  // IMPIANTI
  // el-5-20: tutta la corrente passa dal differenziale, fase e neutro; a valle due magnetotermici in parallelo, neutri separati, terra fuori dalle protezioni.
  network(H("el-5-20", 5, "normativa", "Il quadro dell'ufficio", "Cabla il quadro: un differenziale protegge tutto l'impianto, poi un magnetotermico per la lampada con il suo interruttore e uno per la presa. Usa 1,5 mm² solo per la fase e il neutro a valle del magnetotermico luci: tutto il resto, terra compresa, è da 2,5 mm².", "Fase e neutro passano entrambi dal differenziale, la terra no.", "A valle dei magnetotermici le due linee hanno neutri separati."), "electric",
    { q: ["quadro", 0], d: ["differenziale", 1, "Differenziale generale"], a: ["magnetotermico", 2, "Magnetotermico luci"], l: ["lampada", 3], b: ["magnetotermico", 5, "Magnetotermico prese"], i: ["interruttore", 6], p: ["presa", 7] },
    [["q.L", "d.in-L", "marrone-2.5"], ["q.N", "d.in-N", "blu-2.5"], ["d.out-L", "a.in-L", "marrone-2.5"], ["a.in-L", "b.in-L", "marrone-2.5"], ["d.out-N", "a.in-N", "blu-2.5"], ["a.in-N", "b.in-N", "blu-2.5"],
      ["a.out-L", "i.1", "marrone"], ["i.2", "l.L", "marrone"], ["a.out-N", "l.N", "blu"], ["b.out-L", "p.L", "marrone-2.5"], ["b.out-N", "p.N", "blu-2.5"],
      ["q.PE", "l.PE", "giallo-verde-2.5"], ["l.PE", "p.PE", "giallo-verde-2.5"]],
    ["marrone", "blu", "giallo-verde", "marrone-2.5", "blu-2.5", "giallo-verde-2.5"]),
  // el-5-21: due rami indipendenti, ognuno quadro → differenziale → magnetotermico → carico: una dispersione apre solo il differenziale del suo ramo.
  network(H("el-5-21", 5, "diagnosi", "Il guasto non spegne tutto", "Un guasto a terra sulla presa non deve spegnere la luce del corridoio, e viceversa: ogni linea ha il suo differenziale e, subito a valle, il suo magnetotermico. La luce resta sempre accesa: non ha interruttore. Fase in marrone, collega a terra i due apparecchi.", "I due differenziali prendono fase e neutro dal quadro, uno accanto all'altro.", "Dopo i differenziali le due linee non hanno più nessun filo in comune, a parte la terra."), "electric",
    { q: ["quadro", 0], a: ["differenziale", 1, "Differenziale luce"], b: ["magnetotermico", 2, "Magnetotermico luce"], l: ["lampada", 3, "Luce del corridoio"], c: ["differenziale", 5, "Differenziale presa"], d: ["magnetotermico", 6, "Magnetotermico presa"], p: ["presa", 7] },
    [["q.L", "a.in-L", "marrone"], ["a.in-L", "c.in-L", "marrone"], ["q.N", "a.in-N", "blu"], ["a.in-N", "c.in-N", "blu"],
      ["a.out-L", "b.in-L", "marrone"], ["a.out-N", "b.in-N", "blu"], ["b.out-L", "l.L", "marrone"], ["b.out-N", "l.N", "blu"],
      ["c.out-L", "d.in-L", "marrone"], ["c.out-N", "d.in-N", "blu"], ["d.out-L", "p.L", "marrone"], ["d.out-N", "p.N", "blu"],
      ["q.PE", "l.PE", "giallo-verde"], ["l.PE", "p.PE", "giallo-verde"]],
    ["marrone", "blu", "giallo-verde"]),
];

// ---------------------------------------------------------------- Stanze e prop
// Rotazione: 0 guarda verso +z (parete nord), PI/2 verso +x (parete ovest), -PI/2 verso -x (parete est), PI verso -z.
// Zona di partenza (centro, z = +depth/2 - 1.2) e corridoio centrale x in [-0.9, 0.9] sempre liberi.
/** Parete di montaggio, con il retro contro il muro. */
const installWall = (x: number, z: number, rotationY: number): SceneProp[] =>
  NETWORK_ENABLED ? [slot({ id: "parete-montaggio", type: "install-wall", position: [x, 0, z], rotationY, label: "Parete di montaggio" })] : [];

const DEFS: CatalogRoom[] = [
  {
    id: "el-apprendista", level: 1, title: "Apprendista", layout: "cantiere-ingresso", role: "elettricista", timeLimitSec: 360, pick: 3,
    skills: ["sicurezza", "circuiti", "logica"], pool: apprendista,
    // Fuori dalla parete di montaggio (muro sud), a 3-4 m da lì: la presa di el-1-21 e i punti di el-1-20 e el-1-22
    places: {
      presa: [{ surface: "south", x: 2, y: 0.45 }],
      basso: [{ surface: "south", x: 2, y: 0.45 }],
      banco: [{ surface: "east", x: 2.2, y: 1.1 }],
      soffitto: [{ surface: "ceiling", x: 0.9, y: 0.2 }],
    },
    props: [
      slot({ id: "quadro-provvisorio", type: "electrical-panel", position: [-4.85, 0, -1], rotationY: W, label: "Quadro provvisorio di cantiere" }),
      slot({ id: "scatola-derivazione", type: "junction-box", position: [-4.85, 0, 1.8], rotationY: W, label: "Scatola di derivazione" }),
      slot({ id: "banco-tester", type: "workbench", position: [4.5, 0, 0.5], rotationY: E, label: "Banco con il tester" }),
      ...installWall(2.2, 3.85, Math.PI),
      { id: "scala", type: "ladder", position: [2.8, 0, -3.3], rotationY: E, label: "Scala" },
      { id: "bobina", type: "cable-reel", position: [-2.3, 0, -3.2], label: "Bobina di cavo" },
      { id: "faro", type: "work-light", position: [4.3, 0, -1.6], rotationY: E, label: "Faro da cantiere" },
      door(8),
    ],
  },
  {
    id: "el-aiuto", level: 2, title: "Aiuto elettricista", layout: "cantiere-openspace", role: "elettricista", timeLimitSec: 480, pick: 3,
    skills: ["circuiti", "calcolo", "sicurezza", "logica"], pool: aiuto,
    // porta a nord, parete di montaggio a est: comandi e prese a qualche passo, lampade ai due lati della stanza
    places: {
      lampada: [{ surface: "ceiling", x: 2.5, y: 0 }],
      interruttore: [{ surface: "north", x: 1.2, y: 1.1 }],
      presa: [{ surface: "south", x: -3, y: 0.45 }],
      "soffitto-a": [{ surface: "ceiling", x: 2.5, y: 0 }],
      "soffitto-b": [{ surface: "ceiling", x: -2.5, y: 0 }],
      porta: [{ surface: "north", x: 1.2, y: 1.1 }],
      basso: [{ surface: "south", x: -3, y: 0.45 }],
    },
    props: [
      slot({ id: "quadro-piano", type: "electrical-panel", position: [-6.85, 0, -1.5], rotationY: W, label: "Quadro di piano" }),
      slot({ id: "banco-multimetro", type: "workbench", position: [6.4, 0, -2], rotationY: E, label: "Banco con il multimetro" }),
      slot({ id: "scatola-prese", type: "junction-box", position: [-6.85, 0, 2], rotationY: W, label: "Scatola delle prese" }),
      ...installWall(6.85, 0.55, E),
      { id: "bobina", type: "cable-reel", position: [-4.5, 0, -4.4], label: "Bobina di cavo" },
      { id: "scala", type: "ladder", position: [5, 0, -4.3], label: "Scala" },
      { id: "scrivania-cantiere", type: "desk", position: [-2.5, 0, 4.45], rotationY: Math.PI, label: "Scrivania del capocantiere" },
      door(10),
    ],
  },
  {
    id: "el-qualificato", level: 3, title: "Elettricista qualificato", layout: "cantiere-riunioni", role: "elettricista", timeLimitSec: 600, pick: 4,
    skills: ["normativa", "sicurezza", "circuiti", "calcolo", "logica"], pool: qualificato,
    places: {
      lampada: [{ surface: "ceiling", x: 1, y: 0.4 }],
      interruttore: [{ surface: "north", x: 1.2, y: 1.1 }],
      presa: [{ surface: "north", x: -1.5, y: 0.45 }],
      soffitto: [{ surface: "ceiling", x: 1, y: 0.4 }],
      porta: [{ surface: "north", x: 1.2, y: 1.1 }],
      fondo: [{ surface: "south", x: 3, y: 1.1 }],
      basso: [{ surface: "north", x: -1.5, y: 0.45 }],
    },
    props: [
      slot({ id: "quadro-sala", type: "electrical-panel", position: [-4.85, 0, -1.5], rotationY: W, label: "Quadro della sala" }),
      slot({ id: "tavolo-progetti", type: "blueprint-table", position: [4.4, 0, -1.6], rotationY: E, label: "Tavolo con i progetti" }),
      slot({ id: "lavagna-schemi", type: "whiteboard", position: [-4.7, 0, 1], rotationY: W, label: "Lavagna degli schemi" }),
      slot({ id: "scatola-deviatori", type: "junction-box", position: [4.85, 0, 1.5], rotationY: E, label: "Scatola dei deviatori" }),
      ...installWall(1.3, 3.85, Math.PI),
      { id: "scala", type: "ladder", position: [-2.3, 0, -3.3], label: "Scala" },
      { id: "faro", type: "work-light", position: [2.4, 0, -3.4], label: "Faro da cantiere" },
      door(8),
    ],
  },
  {
    id: "el-specializzato", level: 4, title: "Elettricista specializzato", layout: "cantiere-locale-tecnico", role: "elettricista", timeLimitSec: 720, pick: 4,
    skills: ["sicurezza", "diagnosi", "calcolo", "circuiti", "normativa", "logica"], pool: specializzato,
    places: {
      lampada: [{ surface: "ceiling", x: 0.8, y: 0 }],
      pulsante: [{ surface: "north", x: 1.2, y: 1.1 }, { surface: "south", x: 3, y: 1.1 }],
      soffitto: [{ surface: "ceiling", x: 0.8, y: 0 }],
      porta: [{ surface: "north", x: 1.2, y: 1.1 }],
      meta: [{ surface: "east", x: -0.3, y: 1.1 }],
      fondo: [{ surface: "south", x: 3, y: 1.1 }],
      basso: [{ surface: "north", x: -1.8, y: 0.45 }],
    },
    props: [
      slot({ id: "quadro-a", type: "electrical-panel", position: [-5.85, 0, -2.5], rotationY: W, label: "Quadro generale A" }),
      slot({ id: "quadro-b", type: "electrical-panel", position: [-5.85, 0, 1.5], rotationY: W, label: "Quadro di distribuzione B" }),
      slot({ id: "scatola-trifase", type: "junction-box", position: [5.85, 0, -2.5], rotationY: E, label: "Scatola trifase" }),
      slot({ id: "banco-misure", type: "workbench", position: [5.4, 0, 1.5], rotationY: E, label: "Banco delle misure" }),
      ...installWall(0.9, 4.85, Math.PI),
      { id: "bobina", type: "cable-reel", position: [-3.5, 0, -4.3], label: "Bobina di cavo" },
      { id: "faro", type: "work-light", position: [3.5, 0, -4.3], label: "Faro da cantiere" },
      { id: "armadio-attrezzi", type: "cabinet", position: [3.2, 0, 4.2], rotationY: Math.PI, label: "Armadio degli attrezzi" },
      door(10),
    ],
  },
  {
    id: "el-responsabile", level: 5, title: "Responsabile tecnico", layout: "cantiere-direzione", role: "elettricista", timeLimitSec: 840, pick: 4,
    skills: ["normativa", "sicurezza", "diagnosi", "calcolo", "logica"], pool: responsabile,
    props: [
      slot({ id: "tavolo-direzione", type: "blueprint-table", position: [-4.4, 0, -2], rotationY: W, label: "Tavolo dei progetti" }),
      slot({ id: "quadro-generale", type: "electrical-panel", position: [4.85, 0, -2.5], rotationY: E, label: "Quadro generale" }),
      slot({ id: "lavagna-lavori", type: "whiteboard", position: [-2.25, 0, -4.75], label: "Lavagna dei lavori" }),
      slot({ id: "banco-collaudo", type: "workbench", position: [4.4, 0, 1.8], rotationY: E, label: "Banco del collaudo" }),
      ...installWall(1.5, 4.85, Math.PI),
      { id: "scala", type: "ladder", position: [4.3, 0, 3.4], label: "Scala" },
      { id: "faro", type: "work-light", position: [4.5, 0, -1.2], label: "Faro da cantiere" },
      { id: "armadio-documenti", type: "cabinet", position: [-3.2, 0, 4.4], rotationY: Math.PI, label: "Armadio dei documenti" },
      door(10),
    ],
  },
];

/** Secondi in più per ogni componente da raggiungere a piedi e per ogni pezzo da scegliere e montare. */
const WALK_SEC = 20;
const MOUNT_SEC = 20;
const extraSec = (p: Puzzle, places: Room["places"]) => {
  if (p.type !== "network") return 0;
  const toMount = Object.entries((p.solution as NetworkSolution).mounted ?? {}).filter(([, types]) => types.length).map(([id]) => id);
  const far = [...(p.data.nodes as NetworkNode[]).map((n) => n.type), ...toMount].filter((key) => places?.[key]);
  return WALK_SEC * far.length + MOUNT_SEC * toMount.length;
};

export const ROLE_ELETTRICISTA_ROOMS: Room[] = DEFS.map((d) => {
  const puzzles = (NETWORK_ENABLED ? d.pool : d.pool.filter((p) => p.type !== "network"))
    .map((p) => ({ ...p, expectedSec: p.expectedSec + extraSec(p, d.places) }));
  return {
    id: d.id,
    role: "elettricista",
    title: d.title,
    level: d.level,
    pick: d.pick,
    // si estrae un solo impianto: basta quello che chiede più tempo (0 a impianti spenti)
    timeLimitSec: d.timeLimitSec + Math.max(0, ...puzzles.map((p) => extraSec(p, d.places))),
    skills: d.skills,
    scene: { layout: d.layout, props: d.props },
    puzzles,
    ...(d.places && { places: d.places }),
  };
});

/** Tutti gli impianti, anche quando sono spenti: network.test.ts li controlla sempre. */
export const ELECTRICIAN_NETWORK_PUZZLES: Puzzle[] = DEFS.flatMap((d) => d.pool.filter((p) => p.type === "network"));
