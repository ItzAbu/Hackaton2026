# Decisioni e storia del progetto

Si aggiunge in fondo, non si riscrive.

## 2026-12-17 - impostazione del team
- Partenza: piano a 10 agenti con Qwen in locale su Mac e PC (RPC). Scartato: il fisso non ha scheda video.
- Due team, uno per abbonamento Claude Pro, su due PC e due branch. GPT-4.1 e GPT-5-mini fanno i task ripetitivi in un secondo terminale.
- Installazione con installa-pc-frontend.ps1 e installa-pc-backend.ps1; strumenti in Node.

## 2026-12-17 - cambio di progetto
- Nuovo obiettivo: piattaforma con cui le aziende assumono tramite escape room 3D, una per ruolo, con stanze di difficoltà crescente.
- Frontend: gioco 3D, candidato, grafiche. Backend: server, punteggio, catalogo stanze e dashboard aziende (web/src/company).
- Le soluzioni stanno solo sul server; il punteggio lo calcola solo il server.
- Il Mac genera le grafiche 2D con Draw Things, da codice, con tools/genera_asset.mjs e un manifest con stile comune.
- Primo traguardo: un ruolo (sviluppatore) con 3 stanze.
- Se un agente si blocca, il capo team passa il task a un modello più potente: GPT o Haiku, Sonnet, `esperto` (Opus), poi le persone.

## 2026-12-17 - raccolta dati dal gioco
- Obiettivo: raccogliere più dati possibili sul comportamento di gioco, per valutare le competenze.
- Si raccolgono eventi legati ai puzzle (tempi, tentativi, aiuti, percorso tra gli oggetti, perdita di focus), elencati in docs/dati.md.
- Esclusi: webcam, microfono, movimenti grezzi del mouse, tasti premuti, inferenza di emozioni o personalità, indirizzi IP. Motivi in docs/dati.md.
- Consenso prima di giocare, dati pseudonimi, cancellazione automatica; l'azienda vede punteggi e metriche e decide una persona.

## 2026-12-17 - contratto MVP (team backend, confermato)
- MVP ridotto: una stanza `dev-1` (Sala server) con 5 enigmi di livello 1-5, al posto di 3 stanze.
- Aziende con registrazione; i candidati appartengono all'azienda, senza posizioni né `/roles` per ora.
- Tentativi illimitati, errori e aiuti riducono i punti; tempo limite 20 minuti misurato dal server.
- Il candidato a fine partita vede solo gli enigmi risolti, non il punteggio.
- L'admin vede punteggi, metriche e una timeline aggregata per enigma, mai eventi grezzi né `position_sample`.
- Formato delle risposte per tipo di enigma e campi `data` degli eventi fissati in docs/room-schema.md e docs/api-contract.md.

## 2026-12-17 - proposta frontend: campi facoltativi delle prop (da confermare dal backend)
- Aggiungere a `scene.props[]` in docs/room-schema.md due campi facoltativi: `rotationY` (numero, radianti, rotazione attorno all'asse verticale) e `label` (testo breve mostrato al passaggio del mouse).
- Motivo: orientare gli oggetti verso il centro della stanza e far capire al candidato cosa può cliccare. Il client funziona anche se mancano.
- Stato: in attesa dell'ok del team backend; nessuna modifica a docs/room-schema.md finché non c'è accordo.

## 2026-12-17 - sito online (team backend)
- Il sito si pubblica su Railway dal branch `main`: a ogni push su main si aggiorna da solo. Istruzioni in docs/deploy.md.
- Un solo servizio: il server Fastify serve anche il sito compilato (variabile WEB_DIST), così sito e `/api` stanno allo stesso indirizzo.
- File comuni aggiunti alla radice: Dockerfile, .dockerignore, railway.json; in .gitattributes gli script .sh restano con a-capo LF.
- Dati demo inventati online solo con SEED_DEMO=1 e una password scelta (SEED_PASSWORD).

## 2026-12-17 - proposta frontend: 5 stanze per ruolo, enigmi a caso (DA CONFERMARE dal backend)
Richiesta del team (prova della demo): più stanze di difficoltà crescente, ognuna con un aspetto diverso, enigmi estratti a caso a ogni partita, nomi delle stanze presi dai ruoli informatici. Cambia docs/api-contract.md e docs/room-schema.md: va scritto su main solo con l'ok dei due team.

**Stanze** (una per livello; la successiva si sblocca quando la precedente è risolta o scade il suo tempo):
| Livello | id | Titolo | `scene.layout` | Tempo | Enigmi per partita | Pool minimo |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `stagista` | Stagista | `reception` | 6 min | 3 | 6 |
| 2 | `junior-dev` | Junior Developer | `open-space` | 8 min | 3 | 6 |
| 3 | `mid-dev` | Mid Developer | `sala-riunioni` | 10 min | 4 | 8 |
| 4 | `senior-dev` | Senior Developer | `sala-server` | 12 min | 4 | 8 |
| 5 | `tech-lead` | Tech Lead | `ufficio-direzione` | 14 min | 4 | 8 |

**Enigmi a caso:** nel catalogo ogni stanza ha un `pool` di enigmi tutti del suo livello e un numero `pick`. Alla prima `GET` della stanza il server ne sceglie `pick` a caso, li salva nella sessione (stessi enigmi dopo un ricaricamento) e assegna i loro id alle prop con `puzzleId`. Gli id degli enigmi sono unici in tutto il catalogo (es. `jd-07`). Il client non vede mai il pool.

**Modifiche proposte al contratto candidato:**
- `GET /play/:token`: al posto di `room` → `rooms: [{ id, level, title, layout, timeLimitSec, puzzleCount, status }]` con `status` = `locked` | `available` | `playing` | `solved` | `timeout`; `session` diventa `{ sessionId, currentRoomId }`.
- `POST /start`: avvia la partita (non il cronometro di una stanza) → `{ sessionId, startedAt, currentRoomId }`.
- `GET /rooms/:roomId`: solo se `available` o `playing`; la prima richiesta avvia il cronometro della stanza (regola del contratto originale) e sceglie gli enigmi. Risposta come oggi più `level` e `layout`. `423`/`409 conflict` se `locked`.
- `answers` e `hint`: invariati; con `roomSolved: true` la stanza diventa `solved` e la successiva `available`. Nuovo campo `nextRoomId` (o `null` all'ultima).
- Allo scadere del tempo di una stanza: `status: "timeout"` e si sblocca la successiva (410 `session_closed` solo per quella stanza → proposta di un codice `room_closed`).
- `POST /finish`: chiude tutta la partita → `{ roomsSolved, roomsTotal, solvedCount, totalPuzzles, durationSec, message }`.
- Eventi: invariati (hanno già `roomId`); `room_enter`/`room_exit` una volta per stanza.
- Pagina aziende: risultati per stanza (livello raggiunto, tempi, enigmi) — da definire dal backend.

**Frontend nel frattempo:** implementa questo flusso dietro GameApi con il server finto (`?mock`), così si adatta in fretta se il backend cambia qualcosa.

## 2026-12-17 - proposta frontend: scelta del linguaggio degli esercizi (DA CONFERMARE dal backend)
Richiesta del team dopo la seconda prova della demo (TODOLIST.txt): all'inizio il candidato sceglie il linguaggio degli esercizi tra i 15 più usati.
- Linguaggi (id): python, javascript, typescript, java, csharp, cpp, c, go, rust, php, kotlin, swift, ruby, dart, scala.
- `GET /play/:token` aggiunge `languages: [{ id, name }]`.
- `POST /play/:token/start` riceve `{ language }` (obbligatorio, uno di `languages`); la scelta resta per tutta la partita ed è visibile all'azienda nel dettaglio del candidato.
- Catalogo: gli enigmi con codice hanno una variante per linguaggio (`variants: { python: { code, solution }, ... }`): stesso concetto e stessa difficoltà, codice e soluzione diversi (le righe di `code-fix` cambiano per linguaggio). Gli enigmi senza codice (sequenze, abbinamenti, git, HTTP, log) valgono per tutti i linguaggi.
- Il client riceve solo la variante del linguaggio scelto, sempre senza soluzione.
- Dato raccolto in più: il linguaggio scelto. Scopo: mostrare gli esercizi nel linguaggio del candidato e confrontare candidati a parità di linguaggio. Va aggiunto a docs/dati.md con l'accordo dei due team.
- Frontend nel frattempo: implementa la scelta e le varianti sul server finto.
