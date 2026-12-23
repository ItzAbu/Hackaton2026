// Modelli di stanza per "Crea stanza". Contengono le risposte: li riceve solo un'azienda collegata, mai il codice del web.
// Contenuti nuovi (non presi dalle stanze del gioco) e verificabili da chiunque; templates.test.ts li controlla.
import { NETWORK_ENABLED } from "../network/enabled.js";
import type { Activity, RoomDraft } from "./draft.js";

export interface RoomTemplate { id: string; name: string; description: string; trade: string; draft: RoomDraft }

type Head = [title: string, level: number, skill: string, prompt: string, hint: string];
const head = ([title, level, skill, prompt, hint]: Head) => ({ title, level, skill, prompt, hints: [hint] });

const match = (kind: "wiring" | "ledger", h: Head, pairs: [string, string][]): Activity =>
  ({ ...head(h), kind, pairs: pairs.map(([left, right]) => ({ left, right })) });
const pick = (kind: "panel" | "documents" | "choice", h: Head, options: string[], correct: number): Activity =>
  ({ ...head(h), kind, options, correct });
const num = (kind: "multimeter" | "calculator", h: Head, value: number, unit: string): Activity =>
  ({ ...head(h), kind, value, tolerance: 0, unit });
const order = (h: Head, steps: string[]): Activity => ({ ...head(h), kind: "procedure", steps });
const network = (h: Head, system: "electric" | "water", nodes: [id: string, type: string, cell: number, label?: string][], links: [string, string, string][], materials: string[]): Activity =>
  ({ ...head(h), kind: "network", system, nodes: nodes.map(([id, type, cell, label]) => ({ id, type, cell, ...(label && { label }) })), links: links.map(([from, to, material]) => ({ from, to, material })), materials });

const at = (point: string, prop: string, activity?: Activity) => ({ point, prop, ...(activity && { activity }) });

const template = (id: string, trade: string, name: string, description: string, environment: string, items: RoomDraft["items"]): RoomTemplate =>
  ({ id, name, description, trade, draft: { title: name, environment, timeLimitMin: 10, items } });

/** Usano la parete per impianti: si propongono solo quando è accesa. */
const NETWORK_TEMPLATES: RoomTemplate[] = [
  template("impianto-elettrico", "Elettricista", "La luce del garage", "Collegare lampada e interruttore, preparare il lavoro e contare il materiale.", "cantiere", [
    // fase dal quadro all'interruttore e da qui alla lampada; neutro e terra diretti
    at("sinistra-fondo", "install-wall", network(
      ["Lampada e interruttore", 2, "circuiti", "Collega la lampada del garage al quadro. L'interruttore la accende e la spegne interrompendo la fase. Fase in marrone, neutro in blu, terra in giallo-verde.", "Neutro e terra non passano dall'interruttore."],
      "electric", [["q", "quadro", 0], ["i", "interruttore", 5], ["l", "lampada", 2, "Lampada del garage"]],
      [["q.L", "i.1", "marrone"], ["i.2", "l.L", "marrone"], ["q.N", "l.N", "blu"], ["q.PE", "l.PE", "giallo-verde"]], ["marrone", "blu", "giallo-verde"])),
    at("destra-fondo", "workbench", order(
      ["Lavorare senza tensione", 1, "sicurezza", "Metti in ordine i passaggi per cambiare un interruttore in sicurezza.", "Prima di toccare i fili si controlla che non ci sia tensione."],
      ["Spegni la linea dal quadro", "Impedisci che qualcuno la riaccenda", "Controlla con lo strumento che non ci sia tensione", "Cambia l'interruttore", "Riaccendi la linea e prova la luce"])),
    at("fondo-destra", "desk", num("calculator",
      ["I metri di filo", 2, "calcolo", "Dal quadro alla lampada ci sono 12 metri. Su tutto il percorso passano 3 fili. Aggiungi 2 metri di scorta per ogni filo. Quanti metri di filo servono in tutto?", "Calcola prima un filo solo, con la sua scorta."],
      42, "m")),
    at("destra-vicino", "ladder"),
  ]),
  template("impianto-idraulico", "Idraulico", "Il lavabo del bagno di servizio", "Portare l'acqua a un lavabo, cambiare una guarnizione e fare un preventivo.", "cantiere", [
    // acqua: arrivo → valvola → lavabo; scarico: lavabo → sifone → attacco a parete
    at("sinistra-fondo", "install-wall", network(
      ["Acqua e scarico del lavabo", 2, "precisione", "Il lavabo ha solo l'acqua fredda. Falla passare dalla valvola, che serve a chiuderla. Lo scarico passa dal sifone e arriva all'attacco a parete. Tubo blu per l'acqua, tubo grigio da 40 mm per lo scarico.", "Sono due strade separate: l'acqua che arriva e quella che va via."],
      "water", [["a", "arrivo", 4], ["v", "valvola", 5], ["l", "lavabo", 2], ["s", "sifone", 6], ["p", "colonna", 7, "Attacco a parete"]],
      [["a.out", "v.1", "fredda"], ["v.2", "l.fredda", "fredda"], ["l.scarico", "s.in", "scarico-40"], ["s.out", "p.in", "scarico-40"]], ["fredda", "calda", "scarico-40"])),
    at("destra-fondo", "workbench", order(
      ["Cambiare la guarnizione", 1, "controllo", "Un rubinetto gocciola. Metti in ordine i passaggi per cambiare la guarnizione.", "Non si smonta nulla finché l'acqua è aperta."],
      ["Chiudi l'acqua", "Apri il rubinetto per svuotare il tubo", "Smonta il rubinetto e togli la guarnizione vecchia", "Metti la guarnizione nuova e rimonta", "Riapri l'acqua e controlla che non goccioli"])),
    at("fondo-destra", "desk", num("calculator",
      ["Il costo dei tubi", 2, "calcolo", "Servono 6 metri di tubo per l'acqua a 3 euro al metro e 2 metri di tubo di scarico a 5 euro al metro. Quanto costano i tubi?", "Calcola i due tubi separatamente, poi somma."],
      28, "€")),
  ]),
];

export const ROOM_TEMPLATES: RoomTemplate[] = [
  template("magazzino", "Magazziniere", "Spedizione del mattino", "Controllare una consegna, contare i colli e preparare un ordine.", "magazzino", [
    at("sinistra-fondo", "pallet", pick("documents",
      ["Bolla e merce arrivata", 1, "precisione", "La bolla dice 24 scatole di viti, 10 rotoli di nastro e 6 paia di guanti. Quale foglio di controllo coincide con la bolla?", "Confronta una riga alla volta."],
      ["Viti 24, nastro 12, guanti 6", "Viti 24, nastro 10, guanti 6", "Viti 42, nastro 10, guanti 6"], 1)),
    at("fondo-sinistra", "shipping-desk", num("calculator",
      ["Colli sul bancale", 2, "calcolo", "Un bancale ha 5 strati. Ogni strato ha 12 colli. Dall'ultimo strato ne mancano 3. Quanti colli ci sono sul bancale?", "Calcola prima il bancale pieno."],
      57, "colli")),
    at("destra-fondo", "desk", order(
      ["Preparare un ordine", 2, "priorita", "Metti in ordine i passaggi per preparare un pacco da spedire.", "L'etichetta va messa su un pacco già chiuso."],
      ["Leggi l'ordine del cliente", "Prendi gli articoli dagli scaffali", "Controlla articoli e quantità con l'ordine", "Chiudi il pacco", "Applica l'etichetta di spedizione"])),
    at("destra-vicino", "filing-cabinet"),
  ]),
  template("negozio", "Addetto vendite", "Un turno in negozio", "Fare il conto, dare il resto e rispondere a un cliente.", "negozio", [
    at("sinistra-fondo", "checkout", num("calculator",
      ["Il resto", 2, "calcolo", "Una maglia costa 18 euro e un paio di calze 4,50 euro. Il cliente paga con 50 euro. Quanto resto devi dare?", "Somma prima i due prezzi."],
      27.5, "€")),
    at("fondo-sinistra", "display-stand", match("ledger",
      ["Richieste dei clienti", 1, "comprensione", "Abbina ogni richiesta del cliente alla prima cosa da fare.", "Parti da quella di cui sei più sicuro."],
      [["\"Avete questa maglia in taglia M?\"", "Controllo la disponibilità"], ["\"Vorrei cambiare questo regalo\"", "Chiedo lo scontrino"], ["\"Sto solo guardando\"", "Dico che resto a disposizione"], ["\"Quanto costa questa borsa?\"", "Leggo il prezzo sul cartellino"]])),
    at("destra-fondo", "calculator-desk", num("calculator",
      ["Prezzo scontato", 3, "calcolo", "Una giacca costa 80 euro. Oggi è scontata del 25%. Quanto paga il cliente?", "Il 25% è un quarto del prezzo."],
      60, "€")),
    at("destra-vicino", "terminal", pick("choice",
      ["La coda alla cassa", 2, "priorita", "Stai sistemando uno scaffale, sei il solo addetto e alla cassa si formano tre persone in attesa. Che cosa fai?", "Pensa a chi sta aspettando."],
      ["Finisco lo scaffale e poi vado in cassa", "Lascio lo scaffale e vado subito in cassa", "Chiedo ai clienti di tornare più tardi"], 1)),
  ]),
  template("segreteria", "Segreteria", "La scrivania della segreteria", "Ordinare i documenti, fissare una riunione e controllare una lettera.", "archivio", [
    at("sinistra-fondo", "desk", order(
      ["Archivio per data", 1, "precisione", "Metti le lettere in ordine di data, dalla più vecchia alla più recente.", "Guarda prima l'anno, poi il mese, poi il giorno."],
      ["Lettera del 28 novembre 2025", "Lettera del 3 febbraio 2026", "Lettera del 19 febbraio 2026", "Lettera del 2 marzo 2026"])),
    at("fondo-destra", "terminal", pick("choice",
      ["L'orario della riunione", 2, "logica", "Serve un'ora libera per tutti. Anna è libera dalle 9 alle 11, Bruno dalle 10 alle 12, Carla dalle 10 alle 13. Quale orario scegli?", "Cerca l'ora che compare in tutti e tre gli intervalli."],
      ["Dalle 9 alle 10", "Dalle 10 alle 11", "Dalle 11 alle 12", "Dalle 12 alle 13"], 1)),
    at("destra-fondo", "filing-cabinet", pick("documents",
      ["La lettera senza errori", 2, "comprensione", "L'appuntamento è giovedì 14 alle 15:30 in sala B. Quale promemoria è corretto?", "Controlla giorno, ora e sala."],
      ["Ci vediamo giovedì 14 alle 15:30 in sala B", "Ci vediamo giovedì 14 alle 13:30 in sala B", "Ci vediamo martedì 14 alle 15:30 in sala B", "Ci vediamo giovedì 14 alle 15:30 in sala D"], 0)),
    at("sinistra-vicino", "whiteboard"),
  ]),
  template("assistenza", "Assistenza clienti", "Le chiamate di oggi", "Scegliere l'ufficio giusto, decidere che cosa è urgente e chiudere una richiesta.", "assistenza", [
    at("sinistra-fondo", "terminal", match("ledger",
      ["A chi passo la chiamata", 1, "comprensione", "Abbina ogni richiesta all'ufficio che la segue.", "Leggi bene che cosa chiede il cliente, non solo la prima parola."],
      [["\"Ho ricevuto due volte lo stesso addebito\"", "Amministrazione"], ["\"Il pacco non è ancora arrivato\"", "Spedizioni"], ["\"L'app si chiude quando la apro\"", "Supporto tecnico"], ["\"Vorrei un preventivo per 20 licenze\"", "Ufficio vendite"]])),
    at("fondo-sinistra", "desk", pick("choice",
      ["Chi richiami per primo", 2, "priorita", "Hai un'ora di tempo. Quale richiesta segui per prima?", "Chiediti chi è fermo in questo momento."],
      ["Un cliente chiede se esiste un altro colore", "Un negozio non riesce a incassare da stamattina", "Un cliente vuole cambiare l'email per la newsletter"], 1)),
    at("fondo-destra", "calculator-desk", num("calculator",
      ["Il rimborso", 2, "calcolo", "Un cliente ha pagato 3 mesi di servizio a 12 euro al mese. Ha diritto al rimborso di un mese e di 5 euro di spese. Quanto gli rimborsi?", "Il rimborso non comprende tutti i tre mesi."],
      17, "€")),
    at("destra-vicino", "desk", order(
      ["Una lamentela al telefono", 2, "controllo", "Metti in ordine i passaggi di una chiamata con un cliente scontento.", "Prima si ascolta, alla fine si saluta."],
      ["Ascolta il cliente senza interrompere", "Ripeti il problema per controllare di aver capito", "Proponi una soluzione", "Conferma che cosa succederà e quando", "Saluta e annota la chiamata"])),
  ]),
  template("elettricista", "Elettricista", "Intervento dal cliente", "Fare un conto, leggere le etichette del quadro e collegare i fili secondo i colori.", "cantiere", [
    at("sinistra-fondo", "electrical-panel", pick("panel",
      ["Le etichette del quadro", 1, "comprensione", "Il cliente dice che non va la luce del corridoio. Quale interruttore controlli per primo, leggendo le etichette?", "Cerca la parola che ha usato il cliente."],
      ["Q1 Prese cucina", "Q2 Luce corridoio", "Q3 Caldaia", "Q4 Prese studio"], 1)),
    at("sinistra-vicino", "junction-box", match("wiring",
      ["I colori dei fili", 2, "circuiti", "Collega ogni filo al suo morsetto, secondo i colori usati negli impianti di casa.", "La terra ha due colori."],
      [["Marrone", "L, fase"], ["Blu", "N, neutro"], ["Giallo-verde", "PE, terra"]])),
    at("fondo-destra", "workbench", num("multimeter",
      ["La corrente sul banco", 3, "calcolo", "Una resistenza da 24 Ω è collegata a un alimentatore da 12 V. Che corrente deve segnare lo strumento, in ampere?", "Legge di Ohm: corrente uguale tensione diviso resistenza."],
      0.5, "A")),
    at("destra-fondo", "desk", num("calculator",
      ["Il conto del materiale", 2, "calcolo", "Servono 35 metri di cavo a 2 euro al metro e 4 scatole a 3 euro l'una. Quanto costa il materiale?", "Calcola cavo e scatole separatamente."],
      82, "€")),
  ]),
  template("sviluppatore", "Sviluppatore", "Una segnalazione da chiudere", "Seguire un ciclo, scegliere il codice HTTP e ordinare il lavoro su un errore.", "ufficio", [
    at("sinistra-fondo", "calculator-desk", num("calculator",
      ["Il risultato del ciclo", 2, "lettura-codice", "Che valore ha totale alla fine? totale = 0; per ogni n in [3, 8, 2, 5]: se n è maggiore di 2, aggiungi n a totale.", "Il 2 non è maggiore di 2."],
      16, "")),
    at("fondo-sinistra", "desk", match("ledger",
      ["Codici di risposta HTTP", 2, "http", "Abbina ogni situazione al codice di risposta HTTP adatto.", "I codici che iniziano per 4 indicano un problema nella richiesta."],
      [["Risorsa creata", "201"], ["Utente non autenticato", "401"], ["Risorsa inesistente", "404"], ["Errore imprevisto del server", "500"]])),
    at("fondo-destra", "terminal", order(
      ["Correggere un errore", 2, "debug", "Metti in ordine i passaggi per correggere un errore segnalato da un utente.", "Non si corregge ciò che non si è ancora visto succedere."],
      ["Riproduci l'errore", "Trova la causa", "Correggi il codice", "Controlla che l'errore non si ripeta", "Pubblica la correzione"])),
    at("destra-fondo", "whiteboard"),
  ]),
  ...(NETWORK_ENABLED ? NETWORK_TEMPLATES : []),
];
