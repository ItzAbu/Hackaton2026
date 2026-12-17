# Schema di una stanza

Il server conserva la stanza completa (con soluzioni). Al client arriva la stessa struttura **senza** i campi marcati `solo server`.

```json
{
  "id": "dev-3",
  "role": "sviluppatore",
  "level": 3,
  "title": "La sala dei log",
  "timeLimitSec": 480,
  "skills": ["debug", "logica"],
  "scene": {
    "layout": "sala-server",
    "props": [
      { "id": "terminale-1", "type": "terminal", "position": [2, 0, -3], "puzzleId": "p1" },
      { "id": "porta", "type": "door", "position": [0, 0, -6], "locked": true }
    ]
  },
  "puzzles": [
    {
      "id": "p1",
      "type": "code-fix",
      "skill": "debug",
      "prompt": "Il ciclo non si ferma mai. Quale riga va corretta?",
      "data": { "code": ["let i = 0", "while (i < 10) {", "  console.log(i)", "}"] },
      "hints": ["Guarda cosa cambia a ogni giro."],
      "solution": { "line": 3, "answer": "i++" },
      "points": 100
    }
  ]
}
```

- `solution` è `solo server`. `hints` si possono usare ma riducono il punteggio.
- La porta si apre quando tutti i puzzle della stanza sono risolti, o il tempo finisce.

## Tipi di puzzle
| Tipo | Il candidato deve |
| --- | --- |
| `code-fix` | indicare la riga o il testo che corregge il codice |
| `sequence` | mettere in ordine dei passi |
| `choice` | scegliere una risposta tra quelle date |
| `numeric` | inserire un numero calcolato |
| `match` | collegare elementi a coppie |
| `priority` | ordinare per priorità, con risorse limitate |

Per aggiungere un tipo: lo scrivono insieme i due team su main, con questa tabella aggiornata.
