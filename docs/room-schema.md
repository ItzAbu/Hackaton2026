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
