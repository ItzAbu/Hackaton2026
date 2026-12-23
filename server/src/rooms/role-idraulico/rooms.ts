// Le 5 stanze del ruolo "idraulico" (prove pratiche = network o data.view, teoriche = senza view).
// Riferimenti: DM 37/08, UNI 9182, UNI EN 806, UNI EN 12056. I contenuti vanno ricontrollati da un idraulico prima dell'uso con candidati veri.
// Le soluzioni e gli aiuti stanno SOLO qui: toPublicRoom (catalog.ts) non li copia mai nella vista del candidato.
import type { Puzzle, Room, SceneProp } from "../types.js";
import { E, H, W, choice, door, match, network, numeric, sequence, slot } from "../build.js";
import { NETWORK_ENABLED } from "../network/enabled.js";

const PIPES = ["fredda", "calda", "scarico-40", "scarico-110"];
// istantaneo: un accumulo chiederebbe anche il gruppo di sicurezza sull'ingresso, che tra i componenti non c'è
const HEATER = "Scaldabagno istantaneo";

// ---------------------------------------------------------------- Livello 1: Apprendista
const apprendista: Puzzle[] = [
  // PRATICHE
  network(H("id-1-01", 1, "impianti", "Acqua fredda al lavabo", "Porta l'acqua fredda dall'arrivo al lavabo. La valvola di arresto sta in mezzo: quando è chiusa, al lavabo non arriva più acqua. Usa il tubo blu. L'acqua calda e lo scarico oggi non si collegano.", "Segui la strada dell'acqua: da dove parte e che cosa incontra prima del lavabo?", "Servono due tubi dello stesso tipo, uno prima e uno dopo la valvola."), "water",
    { a: ["arrivo", 4], v: ["valvola", 5, "Valvola di arresto"], l: ["lavabo", 2] },
    [["a.out", "v.1", "fredda"], ["v.2", "l.fredda", "fredda"]],
    ["fredda", "calda", "scarico-40"]),
  network(H("id-1-02", 1, "impianti", "Fredda e calda", "Il lavabo ha bisogno di acqua fredda e di acqua calda. Lo scaldabagno riceve acqua fredda, la scalda e la manda al lavabo. Tubo blu per la fredda, tubo rosso per la calda. Lo scarico oggi non si collega.", "Dall'arrivo l'acqua fredda va in due posti.", "Dallo scaldabagno esce un solo tubo, e non è dello stesso tipo di quello che entra."), "water",
    { a: ["arrivo", 4], s: ["scaldabagno", 1, HEATER], l: ["lavabo", 3] },
    [["a.out", "l.fredda", "fredda"], ["a.out", "s.fredda", "fredda"], ["s.calda", "l.calda", "calda"]],
    ["fredda", "calda", "scarico-40"]),
  sequence(H("id-1-03", 1, "impianti", "Una giunzione che non perde", "Devi unire due raccordi filettati usando il nastro di teflon. Metti in ordine i passi.", "Il nastro non aderisce bene su un filetto sporco.", "La chiave si usa dopo le mani; la prova con l'acqua chiude il lavoro."),
    ["Pulisci la filettatura del raccordo maschio", "Avvolgi il teflon sul maschio, nel verso in cui si avvita", "Avvita il raccordo a mano", "Stringi con la chiave, senza forzare", "Apri l'acqua e controlla che non goccioli"], "procedure"),
  choice(H("id-1-04", 1, "impianti", "L'etichetta del tubo", "Devi portare acqua da bere, fredda e calda, a un rubinetto. In magazzino leggi le etichette dei tubi. Quale prendi?", "Cerca un tubo adatto all'acqua che si beve.", "Scarta i tubi per scarichi, gas e cavi elettrici."),
    ["Multistrato 20 mm - acqua potabile fredda e calda", "PVC 40 mm - scarichi a gravità", "Corrugato 25 mm - protezione di cavi elettrici", "Polietilene 32 mm - gas interrato, con banda gialla"], 0, "documents"),
  // id-1-05: 400 - 3 × 120 = 40 cm.
  numeric(H("id-1-05", 1, "calcolo", "Il pezzo che avanza", "Da una barra di tubo lunga 400 cm tagli 3 pezzi da 120 cm. Il tagliatubi non consuma materiale. Quanti centimetri di tubo avanzano?", "Prima calcola quanto tubo usi in tutto.", "Togli dalla barra la lunghezza dei tre pezzi."),
    40, "cm", "calculator"),
  // TEORICHE
  match(H("id-1-06", 1, "impianti", "La borsa dell'idraulico", "Collega ogni attrezzo dell'idraulico al suo uso.", "La pinza a pappagallo ha la bocca regolabile.", "La ventosa lavora con l'acqua, spingendo e tirando."),
    [["Pinza a pappagallo", "Stringe dadi e raccordi di misure diverse"], ["Tagliatubi", "Taglia il tubo diritto e pulito"], ["Ventosa", "Libera uno scarico intasato"], ["Livella", "Controlla se un tubo è in piano o in pendenza"]]),
  match(H("id-1-07", 1, "impianti", "Il materiale giusto", "Collega ogni materiale al suo uso.", "Il teflon e la guarnizione fanno tenuta in due modi diversi.", "Sul filetto si avvolge, tra due facce piane si appoggia."),
    [["Nastro di teflon", "Fa tenuta sulla filettatura"], ["Guarnizione piatta di gomma", "Fa tenuta tra due facce piane"], ["Collare con tassello", "Tiene fermo il tubo alla parete"], ["Tubo in PVC da 110 mm", "Porta via lo scarico del WC"]]),
  choice(H("id-1-08", 1, "impianti", "Da che parte si stringe?", "Un dado ha la normale filettatura destra. Lo guardi dalla parte della chiave. In che verso giri per stringerlo?", "Pensa a come chiudi il tappo di una bottiglia.", "Guarda le lancette di un orologio: girano nel verso che stringe?"),
    ["In senso orario", "In senso antiorario", "Non importa: basta girare con forza"], 0),
  choice(H("id-1-09", 1, "sicurezza", "Prima di smontare", "Devi smontare il rubinetto di un lavabo. Che cosa fai per prima cosa?", "Finché il tubo è in pressione, l'acqua esce appena allenti.", "Ferma l'acqua e poi controlla che non ne arrivi più."),
    ["Chiudo l'acqua e apro il rubinetto per togliere la pressione", "Allento i dadi piano piano e tengo un secchio sotto il lavabo per l'acqua", "Smonto in fretta, così esce meno acqua"], 0),
  // Se la valvola fosse chiusa non uscirebbe acqua; l'acqua esce, quindi la valvola non è chiusa.
  choice(H("id-1-10", 1, "logica", "L'acqua in cucina", "Se la valvola generale è chiusa, in casa non esce acqua da nessun rubinetto. Dal rubinetto della cucina l'acqua esce. Che cosa è certo?", "Immagina la valvola chiusa: che cosa vedresti in cucina?", "Quello che vedi va d'accordo con la valvola chiusa oppure no?"),
    ["La valvola generale non è chiusa", "La valvola generale è chiusa", "La valvola generale è guasta e chiude male"], 0),
];

// ---------------------------------------------------------------- Livello 2: Aiuto idraulico
const aiuto: Puzzle[] = [
  // PRATICHE
  network(H("id-2-01", 2, "impianti", "Il lavabo con lo scarico", "Completa il lavabo: acqua fredda, acqua calda dallo scaldabagno e scarico. L'acqua usata passa dal sifone e poi entra nell'attacco a parete.", "Lavora su tre strade separate: fredda, calda e scarico.", "Lo scaldabagno prende l'acqua dallo stesso arrivo del lavabo."), "water",
    { a: ["arrivo", 4], s: ["scaldabagno", 1, HEATER], l: ["lavabo", 2], f: ["sifone", 6], p: ["colonna", 7, "Attacco a parete"] },
    [["a.out", "l.fredda", "fredda"], ["a.out", "s.fredda", "fredda"], ["s.calda", "l.calda", "calda"], ["l.scarico", "f.in", "scarico-40"], ["f.out", "p.in", "scarico-40"]],
    PIPES),
  network(H("id-2-02", 2, "impianti", "La lavatrice", "Collega la lavatrice. Il suo rubinetto deve poter chiudere l'acqua. Lo scarico arriva all'attacco a parete passando dal sifone, che ferma gli odori.", "La lavatrice prende solo acqua fredda.", "Lo scarico di una lavatrice non ha bisogno del tubo grande usato per il WC."), "water",
    { a: ["arrivo", 0], v: ["valvola", 1, "Rubinetto lavatrice"], w: ["lavatrice", 2], f: ["sifone", 6], p: ["colonna", 7, "Attacco a parete"] },
    [["a.out", "v.1", "fredda"], ["v.2", "w.fredda", "fredda"], ["w.scarico", "f.in", "scarico-40"], ["f.out", "p.in", "scarico-40"]],
    PIPES),
  network(H("id-2-03", 2, "impianti", "Il bagno con il collettore", "Tutta l'acqua fredda passa dal collettore: lavabo, WC e scaldabagno hanno ognuno la propria uscita. L'acqua calda del lavabo arriva dallo scaldabagno. Gli scarichi oggi non si collegano.", "Il collettore ha un ingresso e tre uscite: usale tutte.", "Il WC non usa acqua calda."), "water",
    { a: ["arrivo", 4], c: ["collettore", 5], s: ["scaldabagno", 1, HEATER], l: ["lavabo", 2], w: ["wc", 7] },
    [["a.out", "c.in", "fredda"], ["c.1", "s.fredda", "fredda"], ["c.2", "l.fredda", "fredda"], ["c.3", "w.fredda", "fredda"], ["s.calda", "l.calda", "calda"]],
    ["fredda", "calda", "scarico-40"]),
  sequence(H("id-2-04", 2, "impianti", "Cambiare un rubinetto", "Il rubinetto di un lavabo va sostituito. Metti in ordine i passi.", "Non si svita nulla finché nei flessibili c'è pressione.", "L'acqua si riapre solo con tutti i collegamenti fatti."),
    ["Chiudi le valvole di arresto sotto il lavabo", "Apri il rubinetto vecchio per togliere la pressione", "Svita i flessibili e togli il rubinetto vecchio", "Monta il rubinetto nuovo e collega i suoi flessibili", "Riapri le valvole e controlla che non ci siano perdite"], "procedure"),
  // id-2-05: 1,5 cm/m × 4 m = 6 cm.
  numeric(H("id-2-05", 2, "calcolo", "La pendenza dello scarico", "Uno scarico orizzontale è lungo 4 metri. Deve scendere di 1,5 cm per ogni metro. Di quanti centimetri è più bassa la fine rispetto all'inizio?", "La discesa si ripete uguale a ogni metro.", "Moltiplica la discesa di un metro per la lunghezza."),
    6, "cm", "calculator"),
  // TEORICHE
  choice(H("id-2-06", 2, "impianti", "L'acqua nel sifone", "Nel sifone sotto il lavabo resta sempre un po' d'acqua. A che cosa serve?", "Dietro il sifone c'è il tubo che va alla fogna.", "Quell'acqua fa da tappo: per che cosa?"),
    ["Blocca i cattivi odori che risalgono dallo scarico", "Tiene pulito il tubo perché scioglie il calcare a poco a poco", "Rallenta l'acqua per fare meno rumore"], 0),
  choice(H("id-2-07", 2, "diagnosi", "Lo scarico al contrario", "Uno scarico orizzontale è stato posato male: la parte vicina alla colonna è più alta di quella vicina al lavabo. Che cosa succede?", "Negli scarichi l'acqua si muove solo perché scende.", "Pensa a dove si ferma l'acqua se il tubo sale."),
    ["L'acqua ristagna e con il tempo lo scarico si intasa", "L'acqua scorre più in fretta e tiene pulito tutto il tubo", "Non cambia nulla: l'acqua è in pressione"], 0),
  match(H("id-2-08", 2, "impianti", "I pezzi dell'impianto", "Collega ogni pezzo a quello che fa.", "Il collettore ha un ingresso e più uscite.", "Il contatore non chiude e non divide: legge soltanto."),
    [["Contatore", "Misura quanta acqua si consuma"], ["Valvola di arresto", "Apre e chiude l'acqua di un tratto"], ["Collettore", "Divide l'acqua tra più apparecchi"], ["Flessibile", "Collega il rubinetto ai tubi della parete"]]),
  // id-2-09: 2 litri/ora × 24 ore = 48 litri.
  numeric(H("id-2-09", 2, "calcolo", "Il rubinetto che gocciola", "Un rubinetto che gocciola perde 2 litri ogni ora, sempre allo stesso ritmo. Quanti litri si sprecano in un giorno intero?", "Quante ore ci sono in un giorno?", "Moltiplica i litri di un'ora per le ore del giorno."),
    48, "litri"),
  // id-2-10: B = bagno; A non è la cucina, quindi A = lavanderia; resta C = cucina.
  choice(H("id-2-10", 2, "logica", "Tre valvole senza etichetta", "Tre valvole, A, B e C, chiudono ognuna una stanza diversa: cucina, bagno e lavanderia. La valvola B chiude il bagno. La valvola A non chiude la cucina. Quale valvola chiude la cucina?", "Parti dalla valvola di cui sai già la stanza.", "Tolto il bagno, alla valvola A resta una sola stanza possibile."),
    ["La valvola A", "La valvola B", "La valvola C"], 2),
];

// ---------------------------------------------------------------- Livello 3: Idraulico qualificato
const qualificato: Puzzle[] = [
  // PRATICHE
  network(H("id-3-01", 3, "impianti", "Filtro e riduttore", "L'acqua passa dal contatore e poi dalla valvola generale. Subito dopo la valvola, il filtro ferma lo sporco prima che arrivi al riduttore di pressione. Scaldabagno e rubinetto della cucina ricevono solo acqua a pressione ridotta. In cucina serve anche l'acqua calda.", "Metti in fila i quattro pezzi, uno dopo l'altro, prima di dividere l'acqua.", "Dopo il riduttore l'acqua fredda va in due posti."), "water",
    { a: ["arrivo", 4], m: ["contatore", 5], v: ["valvola", 6, "Valvola generale"], f: ["filtro", 7], r: ["riduttore", 3], s: ["scaldabagno", 2, HEATER], k: ["miscelatore", 0, "Rubinetto cucina"] },
    [["a.out", "m.in", "fredda"], ["m.out", "v.1", "fredda"], ["v.2", "f.in", "fredda"], ["f.out", "r.in", "fredda"], ["r.out", "s.fredda", "fredda"], ["r.out", "k.fredda", "fredda"], ["s.calda", "k.calda", "calda"]],
    PIPES),
  network(H("id-3-02", 3, "impianti", "Lavabo e WC", "Una sola valvola chiude l'acqua a tutto il bagno. Il lavabo, che per ora ha solo la fredda, scarica nell'attacco a parete passando dal sifone. Il WC scarica nella colonna. Scegli il diametro giusto per ogni scarico.", "La valvola viene prima del punto in cui l'acqua si divide.", "Il WC ha già il sifone al suo interno e ha bisogno dello scarico più largo."), "water",
    { a: ["arrivo", 0], v: ["valvola", 1, "Valvola del bagno"], l: ["lavabo", 2], w: ["wc", 3], f: ["sifone", 6], p: ["colonna", 5, "Attacco a parete"], c: ["colonna", 7, "Colonna"] },
    [["a.out", "v.1", "fredda"], ["v.2", "l.fredda", "fredda"], ["v.2", "w.fredda", "fredda"], ["l.scarico", "f.in", "scarico-40"], ["f.out", "p.in", "scarico-40"], ["w.scarico", "c.in", "scarico-110"]],
    PIPES),
  network(H("id-3-03", 3, "impianti", "Due collettori", "L'acqua fredda si divide nel suo collettore: un'uscita per lo scaldabagno, una per il lavabo, una per la doccia. L'acqua calda si divide nell'altro collettore, con un'uscita per ogni apparecchio. Gli scarichi non si collegano.", "Lo scaldabagno sta tra i due collettori.", "Nel collettore della calda una uscita resta chiusa."), "water",
    { a: ["arrivo", 4], cf: ["collettore", 5, "Collettore fredda"], s: ["scaldabagno", 1, HEATER], cc: ["collettore", 2, "Collettore calda"], l: ["lavabo", 3], d: ["doccia", 7] },
    [["a.out", "cf.in", "fredda"], ["cf.1", "s.fredda", "fredda"], ["cf.2", "l.fredda", "fredda"], ["cf.3", "d.fredda", "fredda"], ["s.calda", "cc.in", "calda"], ["cc.1", "l.calda", "calda"], ["cc.2", "d.calda", "calda"]],
    PIPES),
  sequence(H("id-3-04", 3, "impianti", "La prova di tenuta", "I tubi dell'acqua sono posati ma ancora a vista. Metti in ordine i passi della prova di tenuta con acqua.", "Con le uscite aperte l'acqua scappa e i tubi non si riempiono.", "L'aria rimasta nei tubi falsa la lettura: va tolta prima di pompare."),
    ["Chiudi con i tappi tutte le uscite", "Riempi i tubi d'acqua e sfiata l'aria dal punto più alto", "Porta i tubi alla pressione di prova con la pompa", "Aspetta il tempo previsto e rileggi il manometro", "Scarica la pressione e annota il risultato"], "procedure"),
  // id-3-05: cali 0,1 - 0,1 - 0,4 - 0,1 bar; solo il tratto C supera 0,2.
  choice(H("id-3-05", 3, "diagnosi", "I verbali di prova", "Quattro tratti sono stati provati con acqua per lo stesso tempo e alla stessa temperatura. In questo cantiere si accetta un calo fino a 0,2 bar. Quale tratto non supera la prova?", "Per ogni tratto fai inizio meno fine.", "Conta il calo, non la pressione di partenza."),
    ["Tratto A - inizio 10,0 bar, fine 9,9 bar", "Tratto B - inizio 10,1 bar, fine 10,0 bar", "Tratto C - inizio 10,2 bar, fine 9,8 bar", "Tratto D - inizio 9,8 bar, fine 9,7 bar"], 2, "documents"),
  // TEORICHE
  // id-3-06: 4,5 - 15 × 0,1 = 3 bar.
  numeric(H("id-3-06", 3, "calcolo", "La pressione ai piani alti", "Al piano terra il manometro segna 4,5 bar. Un rubinetto è 15 metri più in alto. Salendo si perde circa 0,1 bar per ogni metro. Con l'acqua ferma, quanti bar ci sono a quel rubinetto?", "Calcola prima quanta pressione si perde salendo.", "Togli la pressione persa da quella del piano terra."),
    3, "bar"),
  choice(H("id-3-07", 3, "diagnosi", "Il colpo nei tubi", "Quando si chiude di scatto un rubinetto a leva si sente un colpo secco nei tubi: è il colpo d'ariete. Da che cosa dipende?", "Pensa a un treno che frena all'improvviso.", "Se si chiude piano il colpo non c'è: che cosa cambia per l'acqua?"),
    ["L'acqua in movimento viene fermata all'improvviso", "Lo scarico è mezzo intasato e l'acqua usata torna indietro", "Lo scaldabagno scalda troppo l'acqua"], 0),
  choice(H("id-3-08", 3, "sicurezza", "Prova con acqua o con aria", "Un tubo si può provare con acqua oppure con aria compressa. Alla stessa pressione, perché la prova con aria è più pericolosa?", "L'acqua quasi non si comprime, l'aria sì.", "Pensa a un palloncino che scoppia."),
    ["L'aria compressa accumula più energia, che si libera di colpo se un pezzo cede", "L'aria pesa meno dell'acqua, quindi i tubi vuoti si staccano più facilmente dai collari", "L'aria raffredda i tubi e li fa gelare"], 0),
  // id-3-09: 2 × 9 + 6 = 24 litri/min: il 20 mm (20) non basta, il 26 mm (35) sì.
  choice(H("id-3-09", 3, "calcolo", "Il diametro che basta", "Tabella del progetto, portata massima di ogni tubo: 16 mm 10 litri al minuto, 20 mm 20 litri, 26 mm 35 litri, 32 mm 60 litri. Un tratto alimenta due docce da 9 litri al minuto e un lavabo da 6, aperti insieme. Qual è il tubo più piccolo che basta?", "Somma l'acqua che serve con tutto aperto.", "Confronta il totale con la tabella, partendo dal tubo più piccolo."),
    ["Tubo da 16 mm", "Tubo da 20 mm", "Tubo da 26 mm", "Tubo da 32 mm"], 2),
  choice(H("id-3-10", 3, "logica", "Il contatore che gira", "Tutti i rubinetti di casa sono chiusi, ma il contatore gira. Chiudi la valvola del bagno e il contatore si ferma. Dov'è la perdita?", "Prima della valvola del bagno è cambiato qualcosa?", "La valvola chiusa ha fermato anche la perdita: da che parte sta?"),
    ["Nella linea del bagno, dopo la sua valvola", "Nel tratto tra il contatore e la valvola del bagno", "Nella linea della cucina"], 0),
];

// ---------------------------------------------------------------- Livello 4: Idraulico specializzato
const specializzato: Puzzle[] = [
  // PRATICHE
  network(H("id-4-01", 4, "impianti", "Fermare solo lo scaldabagno", "Lo scaldabagno dà acqua calda a lavabo e doccia. Quando si rompe, chiudi la valvola e a lui non arriva più acqua, mentre lavabo e doccia tengono la fredda. Gli scarichi non si collegano.", "Chiediti chi deve restare senz'acqua quando la valvola è chiusa.", "Lavabo e doccia prendono la fredda prima della valvola."), "water",
    { a: ["arrivo", 4], v: ["valvola", 5, "Valvola di arresto"], s: ["scaldabagno", 1, HEATER], l: ["lavabo", 2], d: ["doccia", 7] },
    [["a.out", "v.1", "fredda"], ["a.out", "l.fredda", "fredda"], ["a.out", "d.fredda", "fredda"], ["v.2", "s.fredda", "fredda"], ["s.calda", "l.calda", "calda"], ["s.calda", "d.calda", "calda"]],
    PIPES),
  network(H("id-4-02", 4, "impianti", "Due bagni, due valvole", "Ogni bagno ha la sua uscita del collettore e la sua valvola, che chiude insieme WC e lavabo di quel bagno e lascia l'acqua all'altro. Si collega solo l'acqua fredda. La terza uscita del collettore resta chiusa.", "Disegna un bagno per volta: il secondo è uguale al primo.", "Dopo ogni valvola l'acqua va in due apparecchi."), "water",
    { a: ["arrivo", 0], c: ["collettore", 4], v1: ["valvola", 1, "Valvola bagno 1"], l1: ["lavabo", 2, "Lavabo bagno 1"], w1: ["wc", 3, "WC bagno 1"], v2: ["valvola", 5, "Valvola bagno 2"], l2: ["lavabo", 6, "Lavabo bagno 2"], w2: ["wc", 7, "WC bagno 2"] },
    [["a.out", "c.in", "fredda"], ["c.1", "v1.1", "fredda"], ["c.2", "v2.1", "fredda"], ["v1.2", "l1.fredda", "fredda"], ["v1.2", "w1.fredda", "fredda"], ["v2.2", "l2.fredda", "fredda"], ["v2.2", "w2.fredda", "fredda"]],
    PIPES),
  network(H("id-4-03", 4, "impianti", "Un contatore per casa", "Un riduttore abbassa la pressione per due appartamenti, A e B. Poi il collettore divide l'acqua: ogni appartamento ha la sua uscita e il suo contatore, che misura solo la sua acqua. Porta la fredda ai due lavabi.", "Il riduttore lavora per tutti, quindi viene prima della divisione.", "Ogni contatore sta tra il collettore e il lavabo del suo appartamento."), "water",
    { a: ["arrivo", 0], r: ["riduttore", 4], c: ["collettore", 5], ma: ["contatore", 2, "Contatore A"], la: ["lavabo", 3, "Lavabo A"], mb: ["contatore", 6, "Contatore B"], lb: ["lavabo", 7, "Lavabo B"] },
    [["a.out", "r.in", "fredda"], ["r.out", "c.in", "fredda"], ["c.1", "ma.in", "fredda"], ["ma.out", "la.fredda", "fredda"], ["c.2", "mb.in", "fredda"], ["mb.out", "lb.fredda", "fredda"]],
    PIPES),
  sequence(H("id-4-04", 4, "sicurezza", "Svuotare lo scaldabagno", "Devi svuotare uno scaldabagno elettrico ad accumulo per cambiare un pezzo. Prima si toglie il pericolo elettrico, poi si ferma l'acqua. L'aria deve poter entrare prima di aprire lo scarico. Metti in ordine i passi.", "La resistenza accesa senz'acqua si brucia.", "Un rubinetto della calda aperto lascia entrare l'aria."),
    ["Togli la corrente allo scaldabagno dal quadro", "Chiudi l'acqua fredda in ingresso", "Apri un rubinetto dell'acqua calda", "Apri lo scarico e lascia uscire tutta l'acqua", "Smonta il pezzo da cambiare"], "procedure"),
  // id-4-05: 1.200 / 100 × 0,5 = 6 litri; 6 / 2 = 3 taniche.
  numeric(H("id-4-05", 4, "calcolo", "Le taniche di anticorrosivo", "Nell'impianto di riscaldamento va aggiunto un anticorrosivo: 0,5 litri ogni 100 litri d'acqua. L'impianto contiene 1.200 litri. Ogni tanica contiene 2 litri di prodotto. Quante taniche servono?", "Quante volte ci stanno 100 litri nell'impianto?", "Trova i litri di prodotto, poi dividi per il contenuto di una tanica."),
    3, "taniche", "calculator"),
  // TEORICHE
  match(H("id-4-06", 4, "diagnosi", "Dal sintomo alla causa", "Collega ogni problema alla causa più probabile.", "Guarda se il problema riguarda tutta la casa o un punto solo.", "Un sifone che non si usa per mesi si asciuga."),
    [["Poca acqua in tutta la casa", "Filtro generale intasato"], ["Poca acqua da un solo rubinetto", "Filtrino del rubinetto pieno di calcare"], ["Cattivo odore da uno scarico mai usato", "Sifone rimasto senz'acqua"], ["L'acqua calda finisce dopo una doccia", "Accumulo troppo piccolo per i consumi"]]),
  // id-4-07: 8 m × 0,025 mm × (65 - 15) = 10 mm.
  numeric(H("id-4-07", 4, "calcolo", "Il tubo che si allunga", "Un tubo dell'acqua calda è lungo 8 metri. Ogni metro si allunga di 0,025 mm per ogni grado in più. L'acqua passa da 15 °C a 65 °C. Di quanti millimetri si allunga tutto il tubo?", "Calcola prima di quanti gradi sale la temperatura.", "Moltiplica metri, gradi e allungamento di un metro."),
    10, "mm"),
  choice(H("id-4-08", 4, "impianti", "Il vaso di espansione", "Un impianto di riscaldamento chiuso ha un vaso di espansione. A che cosa serve?", "Che cosa fa l'acqua quando si scalda in uno spazio chiuso?", "Senza il vaso, a impianto caldo la pressione salirebbe troppo."),
    ["Fa spazio all'acqua, che scaldandosi aumenta di volume", "Tiene da parte acqua già calda per averne di più nei termosifoni", "Raccoglie lo sporco dei termosifoni"], 0),
  choice(H("id-4-09", 4, "logica", "L'acqua resta fredda", "Uno scaldabagno istantaneo parte solo se passa abbastanza acqua. Dalla doccia, tutta aperta, l'acqua esce calda. Dal rubinetto della cucina esce solo un filo d'acqua, sempre fredda. Qual è la causa più probabile?", "Con la doccia lo scaldabagno funziona.", "Che cosa c'è di diverso tra la doccia e il rubinetto della cucina?"),
    ["In cucina passa troppo poca acqua per farlo partire", "Lo scaldabagno è troppo piccolo per scaldare l'acqua della casa", "Allo scaldabagno manca il gas"], 0),
  choice(H("id-4-10", 4, "sicurezza", "La valvola che gocciola", "Quando un accumulo scalda, la sua valvola di sicurezza gocciola molto. Il cliente ti chiede di chiuderla con un tappo. Che cosa fai?", "Quella valvola si apre quando la pressione è troppo alta.", "Si cerca la causa, non si spegne l'allarme."),
    ["Non la tappo: controllo la pressione e il vaso di espansione", "La tappo, perché il termostato basta a non far salire troppo la pressione", "La tappo e torno a controllare tra sei mesi"], 0),
];

// ---------------------------------------------------------------- Livello 5: Responsabile tecnico
const responsabile: Puzzle[] = [
  // PRATICHE
  network(H("id-5-01", 5, "impianti", "Acqua piovana per il WC", "Il WC usa acqua piovana, non potabile, che passa prima dal filtro. Lavabo e lavatrice usano l'acqua dell'acquedotto, dopo il contatore. Le due reti non si devono unire in nessun punto; in cantiere quella non potabile va anche segnalata. Acqua calda e scarichi non si collegano.", "Sono due impianti separati: finisci il primo, poi fai il secondo.", "Qui solo il WC riceve acqua che non si beve."), "water",
    { p: ["arrivo", 0, "Acquedotto"], m: ["contatore", 1], l: ["lavabo", 2], w: ["lavatrice", 3], r: ["arrivo", 4, "Acqua piovana"], f: ["filtro", 5], c: ["wc", 7] },
    [["p.out", "m.in", "fredda"], ["m.out", "l.fredda", "fredda"], ["m.out", "w.fredda", "fredda"], ["r.out", "f.in", "fredda"], ["f.out", "c.fredda", "fredda"]],
    PIPES),
  network(H("id-5-02", 5, "impianti", "Il bagno finito", "Completa tutto il bagno. Lavabo, WC e scaldabagno hanno ognuno la propria uscita del collettore. Il lavabo ha fredda e calda e scarica nell'attacco a parete. Il WC scarica nella colonna. Dagli scarichi non devono salire odori.", "Fai prima la fredda, poi la calda, poi i due scarichi.", "Il WC ha già il sifone al suo interno: a chi serve quello che vedi?"), "water",
    { a: ["arrivo", 4], c: ["collettore", 5], s: ["scaldabagno", 0, HEATER], l: ["lavabo", 1], w: ["wc", 2], f: ["sifone", 6], p: ["colonna", 7, "Attacco a parete"], k: ["colonna", 3, "Colonna"] },
    [["a.out", "c.in", "fredda"], ["c.1", "s.fredda", "fredda"], ["c.2", "l.fredda", "fredda"], ["c.3", "w.fredda", "fredda"], ["s.calda", "l.calda", "calda"], ["l.scarico", "f.in", "scarico-40"], ["f.out", "p.in", "scarico-40"], ["w.scarico", "k.in", "scarico-110"]],
    PIPES),
  sequence(H("id-5-03", 5, "logica", "Il programma dei lavori", "Rifai l'impianto di un bagno, con i tubi dentro i muri. Metti in ordine le fasi.", "Dopo le piastrelle i tubi non si vedono più: che cosa va controllato prima?", "Sanitari e rubinetti si montano sulle pareti finite."),
    ["Sopralluogo, misure e progetto", "Tracce nei muri e posa dei tubi", "Prova di tenuta con i tubi a vista", "Chiusura delle tracce e piastrelle", "Montaggio di sanitari e rubinetti", "Verifica finale e consegna dei documenti"], "procedure"),
  // id-5-04: 30 × 4 = 120; 12 × 5 = 60; 10 × 35 = 350; totale 530 €.
  choice(H("id-5-04", 5, "calcolo", "Il preventivo giusto", "Per un lavoro servono 30 metri di tubo a 4 € al metro, 12 raccordi a 5 € l'uno e 10 ore di lavoro a 35 € l'ora. Quale preventivo è giusto in tutte le voci e nel totale?", "Controlla prima le tre voci, una per volta.", "Se le voci tornano, rifai la somma."),
    ["Tubo 120 €, raccordi 60 €, lavoro 350 € - totale 530 €", "Tubo 120 €, raccordi 60 €, lavoro 350 € - totale 520 €", "Tubo 120 €, raccordi 50 €, lavoro 350 € - totale 520 €", "Tubo 120 €, raccordi 60 €, lavoro 315 € - totale 495 €"], 0, "documents"),
  // id-5-05: 46 × 1,10 = 50,6 m; 50,6 / 25 = 2,02 -> 3 rotoli interi.
  numeric(H("id-5-05", 5, "calcolo", "Quanti rotoli ordinare", "Il progetto prevede 46 metri di tubo. Si aggiunge sempre il 10% per gli scarti di taglio. Il fornitore vende solo rotoli interi da 25 metri. Quanti rotoli ordini?", "Aggiungi gli scarti prima di contare i rotoli.", "Il tubo non deve mancare: controlla se i rotoli interi bastano davvero."),
    3, "rotoli", "calculator"),
  // TEORICHE
  match(H("id-5-06", 5, "normativa", "Norme e carte", "Collega ogni riferimento a ciò di cui parla.", "Una norma riguarda l'acqua che arriva, un'altra quella che se ne va.", "Il POS riguarda la sicurezza di chi lavora."),
    [["DM 37/08", "Imprese abilitate e dichiarazione di conformità"], ["UNI 9182", "Impianti di acqua fredda e calda sanitaria"], ["UNI EN 12056", "Scarichi a gravità dentro gli edifici"], ["POS", "Rischi e misure di sicurezza dell'impresa in cantiere"]]),
  choice(H("id-5-07", 5, "sicurezza", "L'ala chiusa dell'albergo", "In un albergo un'ala è rimasta chiusa per due mesi. Nei tubi l'acqua è ferma e tiepida, intorno ai 35 °C. Perché è un rischio per le persone?", "Pensa a che cosa si respira quando si riapre una doccia.", "Il problema non riguarda i tubi, ma la salute di chi fa la doccia."),
    ["Nell'acqua ferma e tiepida può crescere la legionella", "L'acqua ferma e tiepida consuma i tubi e li buca in poche settimane", "L'acqua tiepida fa intasare gli scarichi"], 0),
  choice(H("id-5-08", 5, "sicurezza", "Lo scavo per il tubo", "Per riparare un tubo interrato è stato fatto uno scavo profondo 2 metri, con le pareti diritte e senza sostegni. Il cliente ha fretta. Che cosa decidi?", "La terra può cadere senza dare segnali.", "Il casco non protegge chi resta sepolto."),
    ["Nessuno scende finché le pareti non sono messe in sicurezza", "Scende solo la persona più esperta, con il casco e per pochi minuti", "Scendiamo in due, così uno aiuta l'altro"], 0),
  choice(H("id-5-09", 5, "normativa", "Chi firma la conformità", "Hai rifatto l'impianto idrico di un appartamento. Secondo il DM 37/08, chi rilascia la dichiarazione di conformità e quando?", "La firma chi si prende la responsabilità del lavoro fatto.", "Non si può dichiarare conforme un impianto non ancora provato."),
    ["L'impresa installatrice abilitata, a lavori finiti e verificati", "Il proprietario dell'appartamento, prima che comincino i lavori nel bagno", "Il negozio che ha venduto i tubi, alla consegna"], 0),
  // id-5-10: la squadra tubi finisce il terzo bagno al giorno 6, poi un giorno di sanitari: 3 × 2 + 1 = 7.
  numeric(H("id-5-10", 5, "logica", "Tre bagni, due squadre", "In ogni bagno la squadra dei tubi lavora 2 giorni, poi la squadra dei sanitari lavora 1 giorno. Ogni squadra sta in un bagno alla volta. I bagni sono 3. Quanti giorni servono come minimo per finirli tutti?", "Mentre una squadra monta i sanitari, l'altra può già passare al bagno dopo.", "Trova quando finiscono i tubi dell'ultimo bagno e aggiungi quello che manca."),
    7, "giorni"),
];

// ---------------------------------------------------------------- Stanze e prop
// Rotazione: 0 guarda verso +z (parete nord), PI/2 verso +x (parete ovest), -PI/2 verso -x (parete est).
// Zona di partenza (centro, z = +depth/2 - 1.2) e corridoio centrale x in [-0.9, 0.9] sempre liberi.
// La posizione è il centro dell'ingombro: retro contro il muro = metà profondità di distanza dalla parete.
type RoomDef = { id: string; level: number; title: string; layout: string; timeLimitSec: number; pick: number; pool: Puzzle[]; props: SceneProp[] };

const DEFS: RoomDef[] = [
  {
    id: "id-apprendista", level: 1, title: "Apprendista", layout: "idraulica-bagno", timeLimitSec: 360, pick: 3,
    pool: apprendista,
    props: [
      slot({ id: "parete-montaggio", type: "install-wall", position: [-3.2, 0, -3.85], label: "Parete di montaggio" }),
      slot({ id: "rastrelliera", type: "pipe-rack", position: [-4.65, 0, 0.8], rotationY: W, label: "Rastrelliera dei tubi" }),
      slot({ id: "lavabo", type: "sink", position: [4.65, 0, -1.2], rotationY: E, label: "Lavabo da finire" }),
      slot({ id: "banco-attrezzi", type: "workbench", position: [4.5, 0, 1.4], rotationY: E, label: "Banco degli attrezzi" }),
      { id: "scaldabagno", type: "boiler", position: [3.2, 0, -3.7], label: "Scaldabagno" },
      door(8),
    ],
  },
  {
    id: "id-aiuto", level: 2, title: "Aiuto idraulico", layout: "idraulica-cucina", timeLimitSec: 480, pick: 3,
    pool: aiuto,
    props: [
      slot({ id: "parete-montaggio", type: "install-wall", position: [-3.7, 0, -4.85], label: "Parete di montaggio" }),
      slot({ id: "collettore", type: "manifold", position: [-5.85, 0, 0.6], rotationY: W, label: "Collettore della cucina" }),
      slot({ id: "lavello", type: "sink", position: [5.65, 0, -1.8], rotationY: E, label: "Lavello" }),
      slot({ id: "banco-lavoro", type: "workbench", position: [5.5, 0, 1.4], rotationY: E, label: "Banco da lavoro" }),
      { id: "rastrelliera", type: "pipe-rack", position: [3.4, 0, -4.65], label: "Rastrelliera dei tubi" },
      { id: "scaldabagno", type: "boiler", position: [-5.7, 0, -1.8], rotationY: W, label: "Scaldabagno" },
      door(10),
    ],
  },
  {
    id: "id-qualificato", level: 3, title: "Idraulico qualificato", layout: "idraulica-lavanderia", timeLimitSec: 600, pick: 4,
    pool: qualificato,
    props: [
      slot({ id: "parete-montaggio", type: "install-wall", position: [-4.85, 0, -0.8], rotationY: W, label: "Parete di montaggio" }),
      slot({ id: "collettore", type: "manifold", position: [-2.6, 0, -3.85], label: "Collettore della lavanderia" }),
      slot({ id: "caldaia", type: "boiler", position: [2.8, 0, -3.7], label: "Caldaia" }),
      slot({ id: "lavatoio", type: "sink", position: [4.65, 0, -1.4], rotationY: E, label: "Lavatoio" }),
      slot({ id: "banco-prove", type: "workbench", position: [4.5, 0, 1.2], rotationY: E, label: "Banco delle prove" }),
      { id: "rastrelliera", type: "pipe-rack", position: [-4.65, 0, 2.4], rotationY: W, label: "Rastrelliera dei tubi" },
      door(8),
    ],
  },
  {
    id: "id-specializzato", level: 4, title: "Idraulico specializzato", layout: "idraulica-centrale", timeLimitSec: 720, pick: 4,
    pool: specializzato,
    props: [
      slot({ id: "parete-montaggio", type: "install-wall", position: [3.7, 0, -4.85], label: "Parete di montaggio" }),
      slot({ id: "caldaia", type: "boiler", position: [-5.7, 0, -2.4], rotationY: W, label: "Caldaia" }),
      slot({ id: "collettore", type: "manifold", position: [-5.85, 0, 0.2], rotationY: W, label: "Collettore della centrale" }),
      slot({ id: "lavagna-schemi", type: "whiteboard", position: [-3.2, 0, -4.75], label: "Lavagna degli schemi" }),
      slot({ id: "banco-misure", type: "workbench", position: [5.5, 0, 1.2], rotationY: E, label: "Banco delle misure" }),
      { id: "accumulo", type: "boiler", position: [5.7, 0, -1.8], rotationY: E, label: "Accumulo" },
      { id: "rastrelliera", type: "pipe-rack", position: [-5.65, 0, 2.6], rotationY: W, label: "Rastrelliera dei tubi" },
      door(10),
    ],
  },
  {
    id: "id-responsabile", level: 5, title: "Responsabile tecnico", layout: "idraulica-direzione", timeLimitSec: 840, pick: 4,
    pool: responsabile,
    props: [
      slot({ id: "parete-montaggio", type: "install-wall", position: [-3.7, 0, -4.85], label: "Parete di montaggio" }),
      slot({ id: "lavagna-lavori", type: "whiteboard", position: [3.2, 0, -4.75], label: "Lavagna dei lavori" }),
      slot({ id: "schedario", type: "filing-cabinet", position: [-5.65, 0, -0.8], rotationY: W, label: "Schedario delle pratiche" }),
      slot({ id: "tavolo-progetti", type: "blueprint-table", position: [5.4, 0, -1.6], rotationY: E, label: "Tavolo dei progetti" }),
      slot({ id: "banco-collaudo", type: "workbench", position: [5.5, 0, 1.6], rotationY: E, label: "Banco del collaudo" }),
      { id: "rastrelliera", type: "pipe-rack", position: [-5.65, 0, 2], rotationY: W, label: "Rastrelliera dei tubi" },
      door(10),
    ],
  },
];

// Con gli impianti spenti restano fuori sia gli enigmi `network` sia la loro parete.
export const ROLE_IDRAULICO_ROOMS: Room[] = DEFS.map(({ layout, props, pool, ...d }) => {
  const puzzles = NETWORK_ENABLED ? pool : pool.filter((p) => p.type !== "network");
  return {
    ...d, role: "idraulico", skills: [...new Set(puzzles.map((p) => p.skill))], puzzles,
    scene: { layout, props: NETWORK_ENABLED ? props : props.filter((p) => p.type !== "install-wall") },
  };
});
