# Impara giocando

Via dell'utente: 24/12/2026 (notte). Idea e fonti in [proposte/impara-giocando.md](proposte/impara-giocando.md). Questo file è il contratto: lo cambia solo il cervello.

## Regole
- Tutto nel browser: nessuna chiamata al server, nessun account. L'avanzamento sta solo in `localStorage` (`skillescape.learn`), con il pulsante per cancellarlo. L'esercizio aperto sta in `sessionStorage` (`skillescape.learn.work`): si riprende ricaricando, sparisce chiudendo la scheda.
- Lezioni ed esercizi sono **diversi** da quelli delle stanze di valutazione e della demo: mai copiarne testi, reti o soluzioni.
- Niente punteggio, tempo, classifiche, serie quotidiane o penalità. Ogni errore si spiega: che cosa succede, perché, che cosa controllare.
- Non si promettono attestati, abilitazioni o formazione obbligatoria sulla sicurezza. In pagina: è allenamento, il lavoro vero su impianti elettrici lo fa solo chi è abilitato.
- Contenuti non ancora riletti da un elettricista e da un sistemista: si scrive in pagina ("versione di prova").
- Italiano e inglese, come le altre pagine pubbliche.

## Pagine
- `/impara`: elenco delle lezioni, con avanzamento e ripassi da fare. `/impara/<id>`: la lezione.
- Passi: domande d'ingresso → esempio svolto → esercizio a metà → esercizio intero → variante senza indizi → riepilogo. Chi risponde giusto a tutte le domande può saltare l'esempio.
- Ripasso con una variante dopo 2 e dopo 7 giorni. Nessun avviso fuori dalla pagina.
- Ogni esercizio si fa nella stanza 3D o sullo schema 2D: è lo stesso lavoro, si passa dall'uno all'altro quando si vuole. Senza WebGL resta il 2D.

## Codice (`web/src/learn/`)
| File | Che cosa |
| --- | --- |
| `types.ts` | tipi comuni (cervello) |
| `electric.ts` | simulatore di un impianto elettrico e spiegazione degli errori |
| `lessons/luce.ts`, `lessons/rete.ts` | le due lezioni |
| `lan-explain.ts` | spiegazione degli errori di rete, sopra `game/puzzles/network/lan.ts` |
| `LearnPage.tsx`, `LessonPage.tsx`, `LessonRoom.tsx`, `progress.ts`, `learn.css` | pagine, stanza 3D, avanzamento |
