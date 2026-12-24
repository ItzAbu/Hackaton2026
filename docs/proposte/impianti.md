# Impianti da costruire (cavi e tubi) e gioco per idraulici

Richiesta dell'utente (23/12/2026): nella stanza dell'elettricista il candidato deve poter costruire fisicamente una rete (cavi per una luce, quadro ecc.); lo stesso meccanismo serve per un gioco per idraulici. Formato deciso dal cervello: lo cambia solo il cervello.

## Come si gioca
Su una parete della stanza c'è una **parete di montaggio** (prop `install-wall`) con componenti veri (quadro, interruttore, lampada; oppure arrivo acqua, collettore, lavabo) e, in basso, una bobina o un fascio di tubi per ogni materiale.
1. Clic su una bobina: prendi quel cavo (o tubo).
2. Clic su un morsetto: il cavo è fissato lì e segue la mano mentre cammini.
3. Clic su un altro morsetto: il cavo resta posato sulla parete. Il materiale resta in mano per il prossimo.
4. Clic su un cavo posato: lo togli.
5. Clic sul resto della parete: si apre il pannello dell'enigma con il testo, lo schema in 2D, gli aiuti e "Prova l'impianto". Lo schema mostra gli stessi collegamenti e si può usare al posto della parete (tastiera, lettori di schermo, telefono).
6. Se è giusto la lampada si accende davvero, o l'acqua scorre. Se è sbagliato non succede nulla: si dice solo "Non è corretto", mai che cosa.

## Formato
Nuovo tipo di enigma `network`. Tutto quello che serve a disegnare arriva dal server; il client non sa quale rete è giusta.
```ts
type NetworkSystem = "electric" | "water";
interface NetworkTerminal { id: string; label: string; x: number; y: number }      // metri dal centro del componente
interface NetworkNode { id: string; type: string; label: string; x: number; y: number; w: number; h: number; terminals: NetworkTerminal[] }
interface NetworkMaterial { id: string; label: string; color: string; color2?: string; size: number } // size = diametro in metri disegnato
interface NetworkData { system: NetworkSystem; nodes: NetworkNode[]; materials: NetworkMaterial[] }  // puzzle.data
interface NetworkLink { from: string; to: string; material: string }                // from e to: "<nodo>.<morsetto>"
// risposta: { links: NetworkLink[] }   (al massimo 24)
```
Coordinate dei nodi: `x` da sinistra (-) a destra (+) guardando la parete, `y` altezza dal pavimento. Le posizioni sono 8 celle fisse, uguali per tutti: colonne `x = -1.15, -0.38, 0.38, 1.15`, righe `y = 1.75` (celle 0-3) e `y = 0.95` (celle 4-7). Un componente sta in 0,60 × 0,60 m; due morsetti dello stesso componente distano almeno 0,13 m. Le bobine stanno a `y = 0.35`, le disegna il motore dai `materials`.

## Quando è giusto (solo server)
Soluzione: `{ nets: { materials: string[]; terminals: string[] }[]; groups: string[][] }`.
- I collegamenti formano dei gruppi di morsetti uniti. La risposta è giusta se i gruppi sono **gli stessi** della soluzione, non se i cavi sono gli stessi: a stella o in cascata va bene uguale.
- Ogni collegamento di un gruppo usa uno dei `materials` ammessi per quel gruppo.
- `groups`: morsetti intercambiabili dello stesso componente (i due di un interruttore, le uscite di un collettore). Vale qualsiasi scambio dentro il gruppo.
- I morsetti di una giunzione (`scatola`, `raccordo`) sono facoltativi: si tolgono prima del confronto. Un cavo che finisce solo in una giunzione è un errore.
- Morsetto inesistente, collegamento di un morsetto con sé stesso, oltre 24 collegamenti o formato sbagliato: risposta non valida (400). Due volte lo stesso collegamento conta una volta.

Chi scrive un enigma dà solo componenti e collegamenti giusti: `network(head, system, nodes, links)` in `server/src/rooms/build.ts` calcola `nets` e `groups`.
```ts
network(H("el-1-20", 1, "circuiti", "Il punto luce", "...", "aiuto 1", "aiuto 2"), "electric",
  { q: ["quadro", 0], i: ["interruttore", 5], l: ["lampada", 2] },               // id: [tipo, cella, etichetta facoltativa]
  [["q.L", "i.1", "marrone"], ["i.2", "l.L", "marrone|nero"], ["q.N", "l.N", "blu"], ["q.PE", "l.PE", "giallo-verde"]],
  ["marrone", "nero", "blu", "giallo-verde"]);                                     // materiali offerti
```

## Componenti (`server/src/rooms/network/parts.ts`)
| Sistema | Tipo | Morsetti |
| --- | --- | --- |
| electric | `quadro` | L, N, PE |
| electric | `magnetotermico`, `differenziale` | in-L, in-N, out-L, out-N |
| electric | `interruttore`, `pulsante` | 1, 2 (scambiabili) |
| electric | `deviatore` | C, 1, 2 (1 e 2 scambiabili) |
| electric | `invertitore` | 1, 2, 3, 4 (scambiabili 1-2 e 3-4) |
| electric | `rele` | A1, A2 (scambiabili), 1, 2 (scambiabili) |
| electric | `lampada`, `presa` | L, N, PE |
| electric | `scatola` | L, N, PE (giunzione) |
| water | `arrivo` | out |
| water | `contatore`, `filtro`, `riduttore`, `sifone` | in, out |
| water | `valvola` | 1, 2 (scambiabili) |
| water | `collettore` | in, 1, 2, 3 (scambiabili 1-2-3) |
| water | `scaldabagno`, `miscelatore` | fredda, calda |
| water | `lavabo`, `doccia` | fredda, calda, scarico |
| water | `wc`, `lavatrice` | fredda, scarico |
| water | `raccordo` | g (giunzione) |
| water | `colonna` | in |

Materiali electric: `marrone`, `nero`, `grigio`, `blu`, `giallo-verde` (1,5 mm²) e gli stessi con `-2.5` (2,5 mm², più grossi). Materiali water: `fredda`, `calda`, `scarico-40`, `scarico-110`. L'etichetta dice colore o misura, non a che cosa serve.

## Impianto in tutta la stanza (M-B, 24/12/2026)
Alcuni componenti stanno sulle pareti e sul soffitto della stanza, non sulla parete di montaggio. Il candidato fissa il cavo a un morsetto, cammina e lo fissa all'altro. Prima solo in `el-apprendista`, poi nelle altre.
```ts
// campo facoltativo di NetworkNode; assente = sulla parete di montaggio, come prima
place?: { surface: "north" | "south" | "east" | "west" | "ceiling"; x: number; y: number }
```
- Pareti: `x` in metri dal centro della parete, da sinistra a destra **guardandola da dentro la stanza**; `y` altezza dal pavimento. Soffitto: `x` e `y` sono la x e la z della stanza.
- `x`, `y`, `w`, `h` e i morsetti del nodo restano quelli di sempre: servono allo schema 2D, che non cambia. Anche la risposta e il controllo non cambiano.
- I posti li dà la stanza, non l'enigma: nel catalogo `places: Record<tipo, place[]>`, assegnati in ordine ai nodi di quel tipo. I nodi in più, e i tipi senza posto (quadro, protezioni, scatole), restano sulla parete di montaggio con le bobine.
- Un posto non copre porta, finestre, arredi o altre prop, e si raggiunge a piedi. Interruttori a 1,1 m, prese a 0,45 m, lampade a soffitto.
- **Cavi posati:** dal morsetto in verticale fino a una fascia sotto il soffitto, lungo le pareti dalla parte più corta, poi giù (o sul soffitto, ad angoli retti) fino all'altro morsetto. Una corsia per cavo. Tra due componenti della parete di montaggio resta il tracciato di sempre.
- **Prova:** clic sulla leva del quadro, bersaglio `{ puzzleId, breaker: true }`. Invia la stessa risposta di "Prova l'impianto" e conta come un tentativo. Se è giusta la luce si accende e l'interruttore la spegne e la riaccende (solo effetto, non si registra). Se è sbagliata la leva scatta giù e si legge solo "Non è corretto". Il pulsante nel pannello resta, per chi non usa il 3D.
- Il tempo previsto dell'enigma cresce in base ai metri da percorrere.

## Scegliere e montare i pezzi (M-C, 24/12/2026)
Prima di collegare, il candidato monta: prende il quadro, l'interruttore, la lampada dal banco dei pezzi e li fissa ai punti giusti. Ci sono anche pezzi che non servono.
```ts
// NetworkData, campi facoltativi; assenti = i componenti sono già montati, come prima
mounts?: { id: string; label: string; x: number; y: number; place?: NetworkPlace }[]   // punti di fissaggio vuoti; x e y servono allo schema 2D
stock?: { type: string; label: string; w: number; h: number; terminals: NetworkTerminal[] }[] // pezzi offerti, ognuno quante volte si vuole
// risposta: { links, mounted: Record<string, string> }   punto di fissaggio -> tipo
```
- Un pezzo montato diventa un nodo che ha per id quello del punto: i suoi morsetti sono `"<punto>.<morsetto>"`. `nodes` contiene solo ciò che è già montato.
- `label` del punto dice dove si trova ("Accanto alla porta, a 1,1 m"), mai che cosa ci va. Che cosa serve lo dice il testo della prova.
- Soluzione, solo sul server: `mounted: Record<string, string[]>` (tipi ammessi per punto, elenco vuoto = deve restare libero) più `nets` e `groups` di sempre. Prima si controllano i pezzi, poi i collegamenti.
- In mano si tiene una cosa sola: un pezzo o un cavo. Clic sul pezzo nel banco: in mano. Clic su un punto libero: montato. Clic su un pezzo montato con le mani vuote: si smonta e i suoi cavi si tolgono, dopo una conferma se ne ha.
- Bersagli in più: `{ puzzleId, stock: string }` e `{ puzzleId, mount: string }`.
- Il banco dei pezzi sta accanto alla parete di montaggio, con ogni pezzo riconoscibile dalla forma e dal nome.

## Parti del web
- `web/src/types/api.ts`: tipi qui sopra. `web/src/game/contracts.ts`: `NetworkWork`, passato a `<RoomScene network={...}>`. Il motore disegna e avvisa; i collegamenti li tiene chi usa la scena.
- `web/src/game/puzzles/network/`: `NetworkBoard` (schema 2D, `{ data, links, onChange, disabled }`), `useNetwork` (collegamenti e materiale in mano, uniti alla bozza del pannello).
- `web/src/game/engine/impianti/`: parete, componenti, cavi e tubi in 3D.
- Prop `install-wall`: ingombro `[3.2, 0.3]`, alta 2,3 m, retro contro il muro. Riceve solo enigmi `network` e un enigma `network` va solo lì. Una stanza che la contiene estrae sempre un enigma `network`.

## Crea stanza
Attività nuova `kind: "network"`, adatta solo a `install-wall`:
```ts
{ kind: "network"; system: NetworkSystem; nodes: { id: string; type: string; cell: number; label?: string }[]; links: NetworkLink[]; materials: string[] }
```
L'azienda sceglie i componenti e posa lei stessa la rete giusta sullo stesso `NetworkBoard`: quei collegamenti sono la soluzione. Da 2 a 8 componenti, una cella ciascuno, almeno 1 collegamento, materiali offerti da 1 a 6 e che comprendano quelli usati.
`GET /company/room-environments` → `{ environments, network: { parts: (NetworkNode senza id, x, y + { system })[], materials: (NetworkMaterial + { system })[], cells: { x, y }[] } }`.
`GET /company/room-templates` → `{ templates: { id, name, description, trade, draft: RoomDraft }[] }`, solo con accesso azienda: contiene risposte, quindi non può stare nel codice del web.

## Gioco per idraulici
Ruolo `idraulico` ("Idraulico"), 5 stanze `id-apprendista`, `id-aiuto`, `id-qualificato`, `id-specializzato`, `id-responsabile`; enigmi `id-1-01`...; demo `demo-idraulico`. Competenza nuova `impianti` ("Impianti idraulici"). Layout `idraulica-bagno` (10×8), `idraulica-cucina` (12×10), `idraulica-lavanderia` (10×8), `idraulica-centrale` (12×10), `idraulica-direzione` (12×10). Prop nuove: `boiler` caldaia [0.8, 0.5], `sink` lavabo [0.9, 0.6], `manifold` collettore a parete [0.9, 0.3], `pipe-rack` rastrelliera dei tubi [1.6, 0.6].
I contenuti li deve controllare un idraulico prima di usarli con candidati veri, come per gli altri mestieri.

## Dati
Nessun dato nuovo: si salva solo l'esito, come per gli altri enigmi. I collegamenti posati non si registrano.
