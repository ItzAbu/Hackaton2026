// Modelli di stanza per "Crea stanza". Contengono le risposte: li riceve solo un'azienda collegata, mai il codice del web.
// Contenuti nuovi (non presi dalle stanze del gioco) e verificabili da chiunque; templates.test.ts li controlla.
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

const at = (point: string, prop: string, activity?: Activity) => ({ point, prop, ...(activity && { activity }) });

const template = (id: string, trade: string, name: string, description: string, environment: string, items: RoomDraft["items"]): RoomTemplate =>
  ({ id, name, description, trade, draft: { title: name, environment, timeLimitMin: 10, items } });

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
];
