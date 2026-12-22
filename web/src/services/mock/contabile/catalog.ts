// Catalogo di PROVA del gioco per CONTABILE. Solo sviluppo, solo server finto: enigmi inventati per provare scene e pannelli,
// diversi da quelli veri (che stanno solo in server/). Stanze e prop come in docs/room-schema.md.
import type { CatalogPuzzle, CatalogRoom } from "../mockCatalog";
import { choice, door, E, H, match, numeric, sequence, slot, W } from "../elettricista/catalog";

const addetto: CatalogPuzzle[] = [
  match(H("mc-1-1", 1, "precisione", "Le buste della mattina", "Collega ogni busta al vassoio giusto.", "Chi l'ha mandata?", "I preventivi non sono fatture."),
    [["Preventivo di un tipografo", "Offerte da valutare"], ["Bolletta della luce", "Fatture da pagare"], ["Bonifico ricevuto da un cliente", "Incassi da registrare"]], "ledger"),
  numeric(H("mc-1-2", 1, "calcolo", "La cancelleria", "Compri 50 risme di carta a 26 € l'una. Quanto spendi in tutto?", "È una moltiplicazione.", "50 per 26."), 1300, "€", "calculator"),
  choice(H("mc-1-3", 1, "controllo", "Lo scontrino giusto", "Il collega ha speso 18,40 € per il taxi il 3 giugno. Quale scontrino è il suo?", "Controlla importo e data.", "Attenzione alle cifre invertite."),
    ["Taxi, 3 giugno, 14,80 €", "Taxi, 3 giugno, 18,40 €", "Taxi, 13 giugno, 18,40 €", "Parcheggio, 3 giugno, 18,40 €"], 1, "documents"),
  choice(H("mc-1-4", 1, "normativa", "Che cos'è l'imponibile?", "In una fattura, l'imponibile è:", "È la base del calcolo.", "L'IVA si calcola su questo valore."),
    ["L'importo su cui si calcola l'IVA", "L'importo dell'IVA", "Il totale già pagato"], 0),
  choice(H("mc-1-5", 1, "logica", "I faldoni in fila", "Il faldone verde sta a sinistra del rosso, il blu a destra del rosso. Quale sta in mezzo?", "Disegna la fila.", "Verde, poi..."),
    ["Il verde", "Il rosso", "Il blu"], 1),
];

const junior: CatalogPuzzle[] = [
  match(H("mc-2-1", 2, "precisione", "Attivo o passivo?", "Collega ogni voce alla sua parte dello stato patrimoniale.", "Che cosa possiedi, che cosa devi?", "Il capitale è dei soci."),
    [["Furgone aziendale", "Attivo"], ["Debiti verso fornitori", "Passivo"], ["Capitale sociale", "Patrimonio netto"]], "ledger"),
  numeric(H("mc-2-2", 2, "calcolo", "Lo sconto", "Una fornitura da 2.400 € ha uno sconto del 15%. Quanto paghi?", "Calcola prima lo sconto.", "Lo sconto è 360 €."), 2040, "€", "calculator"),
  sequence(H("mc-2-3", 2, "precisione", "Archiviare una pratica", "Metti in ordine i passi.", "Prima si controlla.", "Il faldone si ripone alla fine."),
    ["Controlla che la pratica sia completa", "Scrivi numero e anno sull'etichetta", "Inserisci i fogli nel faldone", "Riponi il faldone sullo scaffale"], "procedure"),
  choice(H("mc-2-4", 2, "controllo", "Tre incassi", "In cassa entrano 40 €, 25 € e 35 €. Il foglio segna 110 €. Che cosa è successo?", "Somma i tre importi.", "La somma è 100 €."),
    ["Il foglio segna 10 € in più", "Il foglio segna 10 € in meno", "Il foglio è giusto"], 0),
  numeric(H("mc-2-5", 2, "logica", "I timbri", "Ogni pratica prende 3 timbri. Con 48 timbri, quante pratiche sono state chiuse?", "Serve una divisione.", "48 diviso 3."), 16, "pratiche"),
];

const contabile: CatalogPuzzle[] = [
  numeric(H("mc-3-1", 3, "calcolo", "La rata trimestrale", "Un canone annuo di 9.800 € si paga in quattro rate uguali. Quanto vale una rata?", "Quattro rate uguali.", "9.800 diviso 4."), 2450, "€", "calculator"),
  match(H("mc-3-2", 3, "normativa", "Chi riceve che cosa", "Collega ogni documento a chi lo riceve.", "Pensa a chi serve.", "La busta paga va alla persona."),
    [["Busta paga", "Dipendente"], ["Nota di credito", "Cliente"], ["Ordine di acquisto", "Fornitore"]], "ledger"),
  choice(H("mc-3-3", 3, "controllo", "La nota spese", "Regola della prova: si rimborsano al massimo 30 € a pasto. Quale nota spese va corretta?", "Guarda il prezzo del pasto.", "Una sola supera il limite."),
    ["Pranzo 22 €, treno 41 €", "Pranzo 30 €, treno 18 €", "Pranzo 34 €, treno 12 €", "Pranzo 19 €, treno 60 €"], 2, "documents"),
  choice(H("mc-3-4", 3, "priorita", "Prima della pausa", "Mancano 20 minuti alla chiusura della banca. Che cosa fai prima?", "Che cosa non si può rimandare a domani?", "La banca chiude."),
    ["Porto in banca il versamento di oggi", "Riordino gli scaffali", "Preparo la riunione di giovedì"], 0),
  numeric(H("mc-3-5", 3, "logica", "Le pagine del registro", "Un registro ha 200 pagine e se ne usano 8 al mese. Quanti mesi dura?", "È una divisione.", "200 diviso 8."), 25, "mesi"),
  sequence(H("mc-3-6", 3, "precisione", "Il sollecito", "Metti in ordine i passi per sollecitare un cliente.", "Prima si verifica.", "Alla fine si annota."),
    ["Verifica che il pagamento non sia arrivato", "Prepara la lettera con importo e scadenza", "Invia la lettera al cliente", "Annota la data del sollecito"], "procedure"),
];

const senior: CatalogPuzzle[] = [
  numeric(H("mc-4-1", 4, "calcolo", "Il cambio", "Paghi una fattura di 1.500 dollari quando un euro vale 1,20 dollari. Quanti euro servono?", "Dividi per il cambio.", "1.500 diviso 1,20."), 1250, "€", "calculator"),
  match(H("mc-4-2", 4, "controllo", "Dove trovo la prova?", "Collega ogni dato al documento che lo dimostra.", "Chi emette il documento?", "La consegna la dimostra il trasporto."),
    [["Merce consegnata", "Documento di trasporto"], ["Pagamento eseguito", "Estratto conto"], ["Prezzo concordato", "Contratto"]], "ledger"),
  choice(H("mc-4-3", 4, "controllo", "Le tre offerte", "Serve il costo totale più basso, trasporto compreso. Quale offerta scegli?", "Somma merce e trasporto.", "Una vale 1.040 €."),
    ["Merce 980 €, trasporto 90 €", "Merce 1.010 €, trasporto 30 €", "Merce 940 €, trasporto 120 €", "Merce 1.050 €, trasporto gratuito"], 1, "documents"),
  choice(H("mc-4-4", 4, "normativa", "La nota di credito", "A che cosa serve una nota di credito?", "Riguarda una fattura già emessa.", "Riduce l'importo."),
    ["A stornare in tutto o in parte una fattura", "A chiedere un prestito", "Ad aumentare il prezzo concordato"], 0),
  choice(H("mc-4-5", 4, "logica", "Il codice della pratica", "I codici seguono la serie 3, 6, 12, 24. Qual è il prossimo?", "Ogni numero dipende dal precedente.", "Raddoppia."),
    ["30", "36", "48"], 2),
  numeric(H("mc-4-6", 4, "priorita", "Le ore di chiusura", "Restano 3 attività da 4 ore e una da 2 ore. Quante ore servono in tutto?", "Somma le attività.", "12 più 2."), 14, "ore"),
];

const responsabile: CatalogPuzzle[] = [
  numeric(H("mc-5-1", 5, "calcolo", "Il budget", "Il budget è 64.000 €. Ne hai speso il 35%. Quanto resta?", "Resta il 65%.", "64.000 per 0,65."), 41600, "€", "calculator"),
  sequence(H("mc-5-2", 5, "controllo", "Aprire la cassaforte", "Metti in ordine i passi della procedura della prova.", "Si lavora sempre in due.", "Il registro si firma alla fine."),
    ["Chiama la seconda persona autorizzata", "Apri la cassaforte insieme", "Conta il contenuto", "Firmate entrambi il registro"], "procedure"),
  match(H("mc-5-3", 5, "priorita", "A chi lo assegno?", "Collega ogni attività alla persona adatta.", "Leggi i ruoli.", "I contratti li vede il legale."),
    [["Clausola di un contratto", "Consulente legale"], ["Computer bloccato", "Tecnico informatico"], ["Busta paga sbagliata", "Ufficio del personale"]], "ledger"),
  choice(H("mc-5-4", 5, "normativa", "Il segreto d'ufficio", "Un amico ti chiede quanto guadagna un collega. Che cosa rispondi?", "Sono dati personali.", "Non si comunicano a terzi."),
    ["Che non posso comunicarlo", "La cifra esatta", "Una cifra approssimata"], 0),
  numeric(H("mc-5-5", 5, "logica", "Le strette di mano", "Cinque persone si salutano: ognuna stringe la mano a tutte le altre una volta sola. Quante strette di mano?", "Conta ogni coppia una volta.", "5 per 4, diviso 2."), 10, "strette"),
  choice(H("mc-5-6", 5, "controllo", "Quale preventivo è completo?", "Per approvare servono data, importo e firma. Quale foglio va bene?", "Cerca ciò che manca.", "Solo uno ha tutti e tre i dati."),
    ["12 marzo, 3.200 €, senza firma", "Senza data, 3.200 €, firmato", "12 marzo, 3.200 €, firmato", "12 marzo, senza importo, firmato"], 2, "documents"),
];

const room = (r: Omit<CatalogRoom, "role" | "skills">): CatalogRoom => ({ ...r, role: "contabile", skills: [...new Set(r.pool.map((p) => p.skill))] });

export const contabileCatalog: CatalogRoom[] = [
  room({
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
  }),
  room({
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
  }),
  room({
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
  }),
  room({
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
  }),
  room({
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
  }),
];
