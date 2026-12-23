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
