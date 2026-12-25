# Schema di una stanza

Il server conserva la stanza completa. Al client arriva la stessa struttura **senza** i campi `solo server` (`solution`, `hints`, `expectedSec`), con in più lo stato di ogni enigma (`hintsAvailable`, `hintsUsed`, `solved`, `attempts`).

```json
{
  "id": "dev-1",
  "role": "sviluppatore",
  "title": "Sala server",
  "timeLimitSec": 1200,
  "skills": ["lettura-codice", "debug", "logica"],
  "scene": {
    "layout": "sala-server",
    "props": [
      { "id": "terminale-1", "type": "terminal", "position": [2, 0, -3], "puzzleId": "p1" },
      { "id": "porta", "type": "door", "position": [0, 0, -6], "locked": true }
    ]
  },
  "puzzles": [
    {
      "id": "p2",
      "level": 2,
      "type": "code-fix",
      "skill": "debug",
      "title": "Il ciclo infinito",
      "prompt": "Il ciclo non si ferma mai. Quale riga manca e cosa ci va scritto?",
      "data": { "code": ["let i = 0", "while (i < 10) {", "  console.log(i)", "}"], "expects": "line+text" },
      "hints": ["Guarda cosa cambia a ogni giro.", "Serve una riga nuova dentro il ciclo, dopo la 3."],
      "solution": { "line": 4, "text": "i++" },
      "expectedSec": 120,
      "points": 100
    }
  ]
}
```

- Righe del codice numerate **da 1**. Per `code-fix`, `line` è la riga da correggere o, se manca una riga, la posizione in cui inserirla.
- `level` va da 1 a 5: gli enigmi sono tutti apribili, la difficoltà cresce con il livello.
- Tentativi illimitati. Ogni errore e ogni aiuto riducono i punti dell'enigma (formula solo sul server).
- La porta si apre quando tutti gli enigmi sono risolti; allo scadere del tempo la partita si chiude.

## Tipi di enigma e formato della risposta
| Tipo | Il candidato deve | `data` al client | `answer` inviato |
| --- | --- | --- | --- |
| `choice` | scegliere una risposta | `{ code?, options: [{ id, text }] }` | `{ "optionId": "b" }` |
| `code-fix` | indicare la riga (e il testo) che corregge il codice | `{ code: string[], expects: "line" \| "line+text" }` | `{ "line": 4, "text": "i++" }` (`text` solo se `line+text`) |
| `sequence` | mettere in ordine dei passi | `{ items: [{ id, text }] }` (mescolati) | `{ "order": ["s3", "s1", "s2"] }` |
| `numeric` | inserire un numero calcolato | `{ code?, unit? }` | `{ "value": 42 }` |
| `match` | collegare elementi a coppie | `{ left: [{ id, text }], right: [{ id, text }] }` | `{ "pairs": [["l1", "r2"], ["l2", "r1"]] }` |
| `priority` | ordinare per priorità, con risorse limitate | (non usato nell'MVP) | - |

Confronto delle risposte sul server: `text` senza spazi e senza `;` finale; `value` con tolleranza indicata nella soluzione (`{ "value": 42, "tolerance": 0 }`); `pairs` e `order` esatti.

## Stanza MVP `dev-1`: i 5 enigmi
| ID | Livello | Tipo | Competenza | Contenuto |
| --- | --- | --- | --- | --- |
| p1 | 1 | `choice` | lettura-codice | cosa stampa un breve snippet |
| p2 | 2 | `code-fix` | debug | ciclo infinito: riga mancante |
| p3 | 3 | `sequence` | logica | ordinare i passi della ricerca binaria |
| p4 | 4 | `numeric` | lettura-codice | risultato di due cicli annidati |
| p5 | 5 | `match` | debug | collegare righe di log del crash alla loro causa |

Ogni enigma vale 100 punti e ha 2 aiuti. Testi e soluzioni definitivi solo in `server/` (catalogo stanze).

Per aggiungere un tipo: lo scrivono insieme i due team su main, con questa tabella aggiornata.

## Versione 2 (17/12/2026): stanze del ruolo, pool di enigmi, linguaggi

Accettate le proposte del frontend (docs/log/decisioni.md). Catalogo in server/src/rooms/.
- Ogni stanza ha `level`, `scene.layout` (uno dei layout di web/src/game/engine/layouts.ts), `pick` (enigmi per partita) e un `pool` di enigmi del suo livello. Gli id degli enigmi sono unici in tutto il catalogo.
- Prop: campi facoltativi `rotationY` (radianti) e `label` (testo al passaggio del mouse). Nel catalogo le prop con `slot` ricevono i `puzzleId` degli enigmi estratti; `slot` non arriva al client.
- Gli enigmi con codice hanno una variante per linguaggio (15 linguaggi); il client riceve solo quella scelta, con `data.language`.
- Nuovo tipo `priority` (formato come nel client, web/src/types/api.ts).
- `code-fix` con `data.expects: "code"`: risposta `{ "code": ["riga", ...] }` (max 200 righe / 10 KB), confrontata con `solution.accepted` dopo normalizzazione; il vecchio `{ line, text }` resta valido per gli enigmi con `expects` `line` o `line+text`.

## Ruolo `contabile` (22/12/2026): ufficio amministrativo con archivio

Catalogo in server/src/rooms/role-contabile/rooms.ts. Nel registro (server/src/rooms/registry.ts) è `available: false`: niente inviti, demo e catalogo aziende finché il frontend non ha disegnato le scene e un contabile non ha controllato i contenuti.

**Viste pratiche** (`data.view`). Il formato di `data` e di `answer` è quello del tipo; senza una vista dedicata va bene il componente base.
| `view` | Tipo | Da mostrare come |
| --- | --- | --- |
| `ledger` | `match` | pagina di registro: conti o documenti a sinistra, movimento o registro a destra |
| `documents` | `choice` | fogli affiancati (fatture, estratti conto, email), se ne sceglie uno |
| `calculator` | `numeric` | calcolatrice da tavolo con rotolo di carta; valori in euro, anche con i centesimi. Deve accettare `1.300` come milletrecento: oggi NumericInput lo legge 1,3 |
| `procedure` | `sequence` | già esistente (elettricista) |

**Stanze.** Altezza 3 m, porta al centro della parete nord (`z = -profondità/2 + 0.1`), partenza a `x = 0, z = profondità/2 - 1.2`. Coordinate del centro dell'oggetto in metri, `y = 0`; rotazione O = `π/2` (parete ovest, guarda verso +x), E = `-π/2` (parete est, guarda verso -x), N = `0` (parete nord, guarda verso +z), S = `π`. Il corridoio `x` tra -0.9 e 0.9 resta libero. Gli unici ingombri sono le prop: altri arredi solo a parete, a soffitto o tappeti.

| Livello | id | `scene.layout` | Largh. × prof. | Aspetto | Tempo | Enigmi |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `co-addetto` | `contabile-ingresso` | 10 × 8 | accettazione: luce calda, posta in arrivo, orologio a parete | 6 min | 3 |
| 2 | `co-junior` | `contabile-archivio` | 12 × 10 | archivio: scaffali e faldoni, luce al neon fredda | 8 min | 3 |
| 3 | `co-contabile` | `contabile-ufficio` | 12 × 10 | ufficio operativo: finestre a sud, calendario delle scadenze | 10 min | 4 |
| 4 | `co-senior` | `contabile-riunioni` | 10 × 8 | sala riunioni usata per la chiusura annuale, grafici alle pareti | 12 min | 4 |
| 5 | `co-responsabile` | `contabile-direzione` | 12 × 10 | direzione: legno scuro, tappeto, quadri | 14 min | 4 |

**Oggetti nuovi** (larghezza × profondità × altezza; il retro sta contro il muro). Gli altri tipi sono quelli esistenti.
| `type` | Misure | Significato e aspetto |
| --- | --- | --- |
| `filing-cabinet` | 1.0 × 0.6 × 1.4 | schedario metallico a cassetti con etichette: documenti da controllare |
| `ledger-shelf` | 1.6 × 0.4 × 2.1 | scaffale con registri e faldoni: scritture e libri contabili |
| `calculator-desk` | 1.8 × 0.8 × 0.9 | scrivania con calcolatrice a rotolo, fogli e lampada: conti |
| `safe` | 0.8 × 0.7 × 1.1 | cassaforte a combinazione: valori e documenti riservati |

**Posizione degli oggetti** (`x, z, rotazione`; * = riceve un enigma)
| Layout | Oggetti |
| --- | --- |
| `contabile-ingresso` | *`calculator-desk` -4.55, -1.2, O; *`filing-cabinet` -4.65, 1.6, O; *`ledger-shelf` 4.75, 0.5, E; `desk` 4.45, -2.2, E; `plant` -4.5, 3.5, N; `plant` 2.2, -3.6, N |
| `contabile-archivio` | *`filing-cabinet` -5.65, -2, O; *`ledger-shelf` -5.75, 1.5, O; *`calculator-desk` 5.55, -1, E; `filing-cabinet` -5.65, -3.4, O; `ledger-shelf` 5.75, 2, E; `ledger-shelf` -3, -4.75, N; `cabinet` 3, -4.65, N |
| `contabile-ufficio` | *`calculator-desk` -5.55, -2, O; *`filing-cabinet` -5.65, 1, O; *`ledger-shelf` 5.75, -2, E; *`whiteboard` 5.75, 1.5, E; `desk` -3, -4.5, N; `plant` 3, -4.6, N; `cabinet` 3.2, 4.6, S |
| `contabile-riunioni` | *`whiteboard` -4.75, -0.8, O; *`calculator-desk` 4.55, -1.5, E; *`filing-cabinet` 4.65, 1.2, E; *`ledger-shelf` -4.75, 1.8, O; `desk` -2.9, -3.45, N; `plant` 2.3, -3.6, N |
| `contabile-direzione` | *`safe` -5.6, -2.5, O; *`calculator-desk` 5.55, -2, E; *`ledger-shelf` -5.75, 1, O; *`whiteboard` 5.75, 1.5, E; `desk` -3, -4.5, N; `filing-cabinet` 3.2, -4.65, N; `plant` -5.5, 4.5, N |

server/src/rooms/layout.test.ts controlla ingombri e raggiungibilità con queste misure e, quando i layout arrivano nel web, con quelle del motore.

**Stanze demo** (`server/src/rooms/demo/`): riusano layout, oggetti e tempo dei livelli 1 e 2 di ogni ruolo; hanno `game: "demo-<ruolo>"` (solo server), id `demo-<stanza>` ed enigmi propri senza `pick`.

## Ruolo `assistenza` (22/12/2026): assistenza clienti
Catalogo in server/src/rooms/role-assistenza/rooms.ts. Spento (`available: false`) finché una persona del mestiere non ha controllato i contenuti; le scene sono in web/src/game/engine/ufficio/assistenza.ts. Solo tipi di oggetto e viste già esistenti.

| Livello | id | layout | Misure | Tempo | Enigmi |
| --- | --- | --- | --- | --- | --- |
| 1 | `as-operatore` | `assistenza-accoglienza` | 10 × 8 | 6 min | 3 |
| 2 | `as-esperto` | `assistenza-resi` | 12 × 10 | 8 min | 3 |
| 3 | `as-specialista` | `assistenza-centralino` | 12 × 10 | 10 min | 4 |
| 4 | `as-referente` | `assistenza-turni` | 10 × 8 | 12 min | 4 |
| 5 | `as-responsabile` | `assistenza-direzione` | 12 × 10 | 14 min | 4 |

Posizione degli oggetti (* = ospita un enigma):

| layout | oggetti: x, z, parete |
| --- | --- |
| `assistenza-accoglienza` | *`terminal` -4.5, -1.2, O; *`filing-cabinet` 4.65, -1.8, E; *`whiteboard` 4.75, 1, E; `desk` -4.5, 1.6, O; `plant` -2.2, -3.6, N |
| `assistenza-resi` | *`calculator-desk` -5.55, -1.5, O; *`ledger-shelf` 5.75, -2, E; *`filing-cabinet` 5.65, 1.2, E; `cabinet` -5.65, 1.5, O; `ledger-shelf` 3, -4.75, N; `plant` -3, -4.6, N |
| `assistenza-centralino` | *`terminal` -5.5, -2.2, O; *`filing-cabinet` -5.65, 0.8, O; *`log-monitor` 5.5, -2, E; *`calculator-desk` 5.55, 1.5, E; `desk` 3, -4.5, N; `cabinet` -3, -4.65, N; `plant` -5.5, 4.5, N |
| `assistenza-turni` | *`whiteboard` -4.75, -1, O; *`filing-cabinet` -4.65, 1.7, O; *`log-monitor` 4.5, -1.5, E; *`calculator-desk` 4.55, 1.4, E; `desk` 2.9, -3.45, N; `plant` -2.4, -3.6, N |
| `assistenza-direzione` | *`log-monitor` -5.5, -2, O; *`whiteboard` -5.75, 1.4, O; *`calculator-desk` 5.55, -2, E; *`ledger-shelf` 5.75, 1.2, E; `desk` -3, -4.5, N; `filing-cabinet` 3.2, -4.65, N; `plant` 5.5, 4.5, N |

## Ruolo `project-manager` (25/12/2026)
Cinque stanze di livello crescente, 36 enigmi, competenza in più `pianificazione`. Catalogo in server/src/rooms/role-project-manager/rooms.ts, stesse regole degli altri ruoli. Nel registro è `available: false` finché un project manager non lo ha riletto ([riletture.md](riletture.md)).
