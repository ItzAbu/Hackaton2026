// Catalogo di PROVA del gioco ASSISTENZA CLIENTI. Solo sviluppo, solo server finto: enigmi inventati per provare scene e pannelli,
// diversi da quelli veri (che stanno solo in server/). Stanze e prop come in docs/room-schema.md.
import type { CatalogPuzzle, CatalogRoom } from "../mockCatalog";
import { choice, door, E, H, match, numeric, sequence, slot, W } from "../elettricista/catalog";

const operatore: CatalogPuzzle[] = [
  match(H("ma-1-1", 1, "comprensione", "Che cosa vuole il cliente?", "Collega ogni frase alla richiesta che contiene.", "Cerca il verbo.", "Chi chiede «quando» vuole una data."),
    [["«Quando aprite domani?»", "Vuole un orario"], ["«Quanto costa la spedizione?»", "Vuole un prezzo"], ["«Come si monta il tavolo?»", "Vuole le istruzioni"]], "ledger"),
  choice(H("ma-1-2", 1, "controllo", "Il numero di telefono", "Il cliente detta 02 5550 1347. Quale scheda riporta il numero giusto?", "Confronta le ultime quattro cifre.", "Attenzione alle cifre scambiate."),
    ["02 5550 1374", "02 5550 1347", "02 5505 1347", "02 5550 1437"], 1, "documents"),
  numeric(H("ma-1-3", 1, "calcolo", "Le chiamate della mattina", "Ricevi 9 chiamate all'ora per 4 ore. Quante chiamate sono in tutto?", "È una moltiplicazione.", "9 per 4."), 36, "chiamate"),
  choice(H("ma-1-4", 1, "logica", "La fila allo sportello", "Ada è arrivata prima di Bruno, Carla dopo Bruno. Chi viene servito per secondo?", "Disegna la fila.", "Ada, poi..."), ["Ada", "Bruno", "Carla"], 1),
];

const esperto: CatalogPuzzle[] = [
  numeric(H("ma-2-1", 2, "calcolo", "Il cambio di taglia", "Il cliente rende un maglione da 42,50 € e ne prende uno da 49 €. Quanto deve aggiungere?", "È una differenza.", "49 meno 42,50."), 6.5, "€", "calculator"),
  sequence(H("ma-2-2", 2, "precisione", "Preparare un pacco", "Metti in ordine i passi per spedire un ricambio.", "Prima si prende il pezzo.", "L'etichetta va sul pacco chiuso."),
    ["Prendi il ricambio dallo scaffale", "Mettilo nella scatola", "Chiudi la scatola con il nastro", "Attacca l'etichetta"], "procedure"),
  choice(H("ma-2-3", 2, "normativa", "La password del cliente", "Un cliente vuole dirti la sua password per fare prima. Che cosa rispondi?", "La password è personale.", "Non serve a chi assiste."),
    ["Che non deve comunicarla a nessuno", "Che può mandarla per email", "Che la annoti nella scheda"], 0),
  choice(H("ma-2-4", 2, "controllo", "L'etichetta giusta", "Il pacco va in via Roma 12, Lecco. Quale etichetta usi?", "Controlla via, numero e città.", "Una sola ha tutti i dati giusti."),
    ["Via Roma 21, Lecco", "Via Roma 12, Lecce", "Via Roma 12, Lecco", "Via Como 12, Lecco"], 2, "documents"),
];

const specialista: CatalogPuzzle[] = [
  numeric(H("ma-3-1", 3, "calcolo", "Lo sconto sul modello esposto", "Un monitor da 240 € è scontato del 15%. Quanto paga il cliente?", "Trova prima lo sconto.", "Lo sconto è 36 €."), 204, "€", "calculator"),
  match(H("ma-3-2", 3, "logica", "Da dove comincio?", "Collega ogni guasto alla prima verifica.", "Parti dalla cosa più semplice.", "Senza corrente non si accende nulla."),
    [["Lo schermo resta nero", "La spina è inserita?"], ["Non si sente l'audio", "Il volume è a zero?"], ["La stampa esce bianca", "La cartuccia è vuota?"]], "ledger"),
  choice(H("ma-3-3", 3, "comprensione", "Una frase ambigua", "Il cliente scrive: «Non funziona più dopo ieri». Qual è la domanda più utile?", "Serve un fatto preciso.", "Che cosa è cambiato?"),
    ["Che cosa è successo ieri?", "È sicuro?", "Vuole comprarne uno nuovo?"], 0),
  sequence(H("ma-3-4", 3, "precisione", "Passare la chiamata", "Metti in ordine i passi per trasferire una chiamata.", "Il cliente va avvisato.", "Si riaggancia solo alla fine."),
    ["Avvisa il cliente del trasferimento", "Chiama il collega e riassumi il caso", "Metti in contatto cliente e collega", "Lascia la chiamata"], "procedure"),
  numeric(H("ma-3-5", 3, "priorita", "I minuti rimasti", "La pausa comincia tra 45 minuti e ogni pratica ne richiede 15. Quante pratiche finisci prima?", "È una divisione.", "45 diviso 15."), 3, "pratiche"),
];

const referente: CatalogPuzzle[] = [
  numeric(H("ma-4-1", 4, "calcolo", "Le cuffie nuove", "Servono 12 cuffie da 27,50 € l'una. Quanto costa l'ordine?", "È una moltiplicazione.", "12 per 27,50."), 330, "€", "calculator"),
  choice(H("ma-4-2", 4, "controllo", "Il turno senza buchi", "Lo sportello è aperto dalle 9 alle 17. Quale coppia di turni lo copre tutto?", "Controlla inizio, fine e passaggio.", "Nessuna ora deve restare scoperta."),
    ["9-12 e 13-17", "9-13 e 13-17", "10-13 e 13-17", "9-13 e 13-16"], 1, "documents"),
  match(H("ma-4-3", 4, "priorita", "A chi passo il lavoro?", "Collega ogni attività a chi può farla adesso.", "Leggi chi è presente.", "La traduzione va a chi conosce la lingua."),
    [["Tradurre una lettera", "Chi parla francese"], ["Cambiare una lampadina", "Il manutentore"], ["Approvare una spesa", "Il responsabile"]], "ledger"),
  choice(H("ma-4-4", 4, "normativa", "L'elenco sul banco", "Trovi sul banco un foglio con nomi e telefoni dei clienti. Che cosa fai?", "Sono dati personali.", "Non devono restare in vista."),
    ["Lo metto in un cassetto chiuso", "Lo lascio dov'è", "Lo appendo in bacheca"], 0),
  numeric(H("ma-4-5", 4, "logica", "Le combinazioni del turno", "Ci sono 3 persone per la mattina e 2, diverse, per il pomeriggio. Quante coppie mattina-pomeriggio puoi formare?", "Ogni scelta si combina con l'altra.", "3 per 2."), 6, "coppie"),
];

const responsabile: CatalogPuzzle[] = [
  numeric(H("ma-5-1", 5, "calcolo", "Il costo per contatto", "Il servizio costa 9.600 € al mese e gestisce 3.200 contatti. Quanto costa un contatto?", "Dividi il costo per i contatti.", "9.600 diviso 3.200."), 3, "€", "calculator"),
  match(H("ma-5-2", 5, "controllo", "Dove trovo il dato?", "Collega ogni domanda al documento che risponde.", "Chi raccoglie il dato?", "I turni dicono chi c'era."),
    [["Chi lavorava martedì?", "Tabella dei turni"], ["Quanto dura la garanzia?", "Contratto di vendita"], ["Quanto abbiamo speso?", "Bilancio del reparto"]], "ledger"),
  sequence(H("ma-5-3", 5, "priorita", "Aprire un nuovo canale", "Metti in ordine i passi per aprire la chat con i clienti.", "Prima si decide lo scopo.", "Si apre a tutti solo dopo la prova."),
    ["Decidi a che cosa serve la chat", "Prepara le risposte di base", "Provala con pochi clienti", "Aprila a tutti"], "procedure"),
  choice(H("ma-5-4", 5, "comprensione", "Il commento del sondaggio", "Un cliente scrive: «Risposta gentile, ma ho dovuto spiegare tutto tre volte». Che cosa va migliorato?", "Che cosa si è ripetuto?", "Le informazioni non passano tra colleghi."),
    ["Il passaggio delle informazioni", "Il tono delle risposte", "Il prezzo dei prodotti"], 0),
  numeric(H("ma-5-5", 5, "logica", "Le caselle vocali", "I codici delle caselle seguono la serie 4, 8, 16, 32. Qual è il prossimo?", "Ogni numero dipende dal precedente.", "Raddoppia."), 64),
];

const room = (r: Omit<CatalogRoom, "role" | "skills">): CatalogRoom => ({ ...r, role: "assistenza", skills: [...new Set(r.pool.map((p) => p.skill))] });

export const assistenzaCatalog: CatalogRoom[] = [
  room({
    id: "as-operatore", level: 1, title: "Operatore", layout: "assistenza-accoglienza", timeLimitSec: 360, pick: 3, pool: operatore,
    props: [
      slot({ id: "postazione-chiamate", type: "terminal", position: [-4.5, 0, -1.2], rotationY: W, label: "Postazione delle chiamate" }),
      slot({ id: "schedario-ordini", type: "filing-cabinet", position: [4.65, 0, -1.8], rotationY: E, label: "Schedario degli ordini" }),
      slot({ id: "lavagna-ticket", type: "whiteboard", position: [4.75, 0, 1], rotationY: E, label: "Lavagna dei ticket" }),
      { id: "banco-accoglienza", type: "desk", position: [-4.5, 0, 1.6], rotationY: W, label: "Banco dell'accoglienza" },
      { id: "pianta-porta", type: "plant", position: [-2.2, 0, -3.6], label: "Pianta" },
      door(8),
    ],
  }),
  room({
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
  }),
  room({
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
  }),
  room({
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
  }),
  room({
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
  }),
];
