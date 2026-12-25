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

## 2026-12-17 - proposta frontend: pausa con tempo fermo (DA CONFERMARE dal backend)
Richiesta del team (TODOLIST.txt): con Tab il gioco va in pausa e il tempo si ferma; menu con Continua, Comandi (tasti personalizzabili), Termina prova.
- Il tempo lo misura il server, quindi servono due endpoint: `POST /play/:token/rooms/:roomId/pause` → `{ remainingSec, pauseLeftSec }` e `POST /play/:token/rooms/:roomId/resume` → `{ remainingSec, pauseLeftSec }`.
- Durante la pausa il cronometro della stanza è fermo; `answers` e `hint` rispondono `409 conflict` ("partita in pausa"). Il client nasconde la scena e gli enigmi durante la pausa (non si può pensare all'enigma a tempo fermo).
- Limite anti-abuso proposto: al massimo 5 minuti di pausa in tutta la partita (`pauseLeftSec`); finiti quelli, il server riprende da solo e `pause` risponde `409`.
- Dato nuovo: numero e durata delle pause (calcolati dal server dagli endpoint). Scopo: calcolare il tempo effettivo e verificare la correttezza della prova. Va aggiunto a docs/dati.md con l'accordo dei due team. I tasti scelti dal candidato restano solo nel suo browser (localStorage) e non vengono inviati.

## 2026-12-17 - proposta frontend: modifica libera del codice negli enigmi code-fix (DA CONFERMARE dal backend)
Richiesta del team (TODOLIST.txt): negli esercizi col codice il candidato modifica liberamente il codice in un editor, invece di scegliere una riga e scriverne una sola.
- Nuovo formato di `answer` per `code-fix` (docs/room-schema.md): `{ "code": ["riga 1", "riga 2", ...] }` (tutto il codice modificato, max 200 righe / 10 KB). Il vecchio `{ line, text }` resta accettato per compatibilità.
- `data.expects` diventa `"code"` per gli enigmi a modifica libera.
- Valutazione sul server: si normalizza (spazi a inizio/fine riga, righe vuote, `;` finale, virgolette) e si confronta con una o più soluzioni accettate (`solution.accepted: string[][]`). Niente esecuzione di codice sul server (sicurezza). In seguito si potrà passare a test eseguiti in una sandbox.
- Nessun dato nuovo: il codice inviato è già una risposta (oggi il server salva le risposte senza contenuto; per la revisione umana potrebbe servire salvarlo: da decidere insieme e scrivere in docs/dati.md).

## 2026-12-17 - gioco versione 2 integrato nel server (team backend, con richiesta dell'utente)
- Accettate tutte le proposte frontend del 17/12: 5 stanze per ruolo con enigmi a caso, scelta del linguaggio (15), pausa con 5 minuti totali, codice a modifica libera, prop con rotationY e label.
- Contratto aggiornato alla versione 2 (docs/api-contract.md), schema in docs/room-schema.md, dati nuovi (linguaggio, pause, enigmi estratti) in docs/dati.md.
- Il codice libero non si esegue sul server e non si salva; per Python l'indentazione conta nel confronto.
- La stanza dev-1 resta nel catalogo solo per mostrare le partite vecchie.
- Il catalogo di prova del frontend (web/src/services/mock) è stato portato sul server come base; i testi definitivi ora stanno in server/src/rooms/. Il server finto resta per lo sviluppo.

## 2026-12-17 - identità SkillEscape (richiesta dell'utente)
- Nome del servizio: SkillEscape (SkillEscape S.r.l.), logo ufficiale fornito dall'azienda (visore VR), dati in Hackaton-2027/dati_aziendali_e_contenuti_sito_web_skillescape.md.
- Il logo è un'immagine fornita dall'azienda (non generata né presa dal web): ritagliata e ridotta in web/src/company/brand/. Eccezione voluta alla regola "loghi in SVG".
- Palette del sito dai colori del logo (blu navy, blu, azzurro). Piani annuali Starter, Pro, Enterprise mostrati nel sito; i pagamenti non ci sono ancora.
- Puntatore del mouse normale in tutto il sito (/, /company, /candidate, /admin). La mano disegnata resta solo nel gioco (/play, frontend): se la volete togliere anche lì, va cambiato web/src/styles/global.css.
## 2026-12-17 - frontend: scorciatoia Ctrl+Q per provare le stanze (solo sviluppo)
- Richiesta del team (TODOLIST.txt): Ctrl+Q risolve subito l'esercizio aperto, per provare le stanze in fretta.
- Esiste SOLO con il server finto in sviluppo (`?mock`): il server finto conosce le soluzioni e risolve l'enigma. Non è nella build di produzione e il server vero non lo offre: le soluzioni restano solo sul server e nessun candidato può usarlo.

## 2026-12-17 - proposta frontend: schermo intero obbligatorio (DA CONFERMARE dal backend)
- Richiesta del team (TODOLIST.txt): la prova si gioca a schermo intero; se il candidato esce dallo schermo intero parte un conto alla rovescia di 30 secondi e, se non rientra, la prova termina (contro le copiature).
- Nuovi eventi proposti per docs/dati.md: `fullscreen_exit` e `fullscreen_enter` con `{ msAway }`. Scopo: correttezza della prova, come `focus_lost`. Fino all'accordo il client usa i soli `focus_lost`/`focus_gained` già previsti e non invia tipi nuovi.
- La chiusura per uscita dallo schermo intero usa `room_exit` con `reason: "exit"`; proposta di un motivo dedicato `"fullscreen"` così l'azienda lo distingue da un abbandono volontario.
- Equità: avviso chiaro prima di iniziare, 30 secondi per rientrare con un bottone ben visibile, e l'azienda vede il motivo della chiusura: decide una persona, non l'automatismo (docs/dati.md).

## 2026-12-17 - proposta frontend: gioco per ELETTRICISTA e più ruoli (DA CONFERMARE dal backend)
Richiesta del team (TODOLIST.txt): un gioco con lo stesso stile per il ruolo di elettricista, con prove pratiche e teoriche, ambientato in un ufficio in costruzione dove l'elettricista esegue i lavori; in mano tiene forbici da elettricista e nastro isolante. Va nella direzione del bando (premia i settori non informatici).

**Contratto (candidato):**
- `GET /play/:token` aggiunge `role: { id, title, usesLanguages }`. Per `elettricista` `usesLanguages` è false e `languages` è vuoto: `start` non richiede `language`.
- `Room.role` (già nello schema) vale `elettricista`: il client sceglie mani, oggetti e aspetto in base al ruolo.
- Nuovo campo FACOLTATIVO `data.view` negli enigmi: solo un suggerimento di presentazione per il client, il formato di `answer` NON cambia:
  - `"wiring"` su un `match`: collegare i fili ai morsetti trascinando (es. fase/neutro/terra);
  - `"panel"` su un `choice`: scegliere l'interruttore giusto su un quadro disegnato;
  - `"multimeter"` su un `numeric`: leggere/calcolare il valore su un multimetro disegnato;
  - `"procedure"` su un `sequence`: mettere in ordine le fasi di lavoro con cartellini da cantiere.
  Senza `view` l'enigma si mostra come oggi.

**Stanze del ruolo `elettricista` (uffici in costruzione):**
| Livello | id | Titolo | `scene.layout` | Dimensioni | Tempo | Enigmi per partita | Pool minimo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `el-apprendista` | Apprendista | `cantiere-ingresso` | 10x8 | 6 min | 3 | 6 |
| 2 | `el-aiuto` | Aiuto elettricista | `cantiere-openspace` | 14x10 | 8 min | 3 | 6 |
| 3 | `el-qualificato` | Elettricista qualificato | `cantiere-riunioni` | 10x8 | 10 min | 4 | 8 |
| 4 | `el-specializzato` | Elettricista specializzato | `cantiere-locale-tecnico` | 12x10 | 12 min | 4 | 8 |
| 5 | `el-responsabile` | Responsabile tecnico | `cantiere-direzione` | 10x10 | 14 min | 4 | 8 |
- Ogni partita estrae almeno 1 prova pratica (con `view`) e almeno 1 teorica per stanza.
- Competenze: `sicurezza`, `circuiti`, `normativa`, `diagnosi`, `calcolo`, `logica`. Riferimento: norma CEI 64-8 e DM 37/08. I contenuti vanno fatti ricontrollare da un elettricista prima dell'uso con candidati veri.
- Nuovi tipi di prop (solo aspetto): `electrical-panel` (quadro), `junction-box` (scatola di derivazione), `cable-reel` (bobina), `workbench` (banco con multimetro), `blueprint-table` (tavolo con i progetti), `ladder` (scala), `work-light` (faro da cantiere).
- Aziende: alla creazione del candidato si sceglie il ruolo (`POST /candidates` con `role`), da definire dal backend.
- Frontend nel frattempo: tutto sul server finto (`/play/demo-elettricista?mock`).

## 2026-12-18 - proposta frontend: modalità VR con secondo telefono come joystick (DA CONFERMARE dal backend)
- Scopo: bonus "Immersive Tech" del bando. Il candidato mette il telefono in un visore tipo Cardboard (vista stereo + giroscopio, funziona anche su iPhone perché non usa WebXR) e usa un SECONDO telefono come joystick, abbinato con QR + codice di 4 cifre. Modalità facoltativa.
- Canale richiesto al server (nessun servizio esterno):
  - `POST /api/play/:token/pad` → `{ code, expiresAt }`: codice di 4 cifre, uno per sessione, scade a fine sessione.
  - WebSocket `/api/pad?code=XXXX&role=game|pad`: il server inoltra i messaggi testo (≤256 byte) tra i due lati, al massimo un `game` e un `pad` per codice, avvisa con `{"t":"peer","connected":bool}`, limita a 60 messaggi/s, NON salva nulla. Formato dei messaggi: web/src/services/padProtocol.ts.
- Dati: nessun dato nuovo in docs/dati.md: gli ingressi del joystick non si conservano.
- Frontend nel frattempo: relay solo di sviluppo nel server Vite (web/vite.config.ts) con le stesse rotte; codice generato nel browser.

## 2026-12-22 - un cervello e due team
- Richiesta dell'utente: la sessione principale di Claude è il cervello e coordina `capo-frontend` e `capo-backend`, ognuno con i suoi operatori e il suo swarm ruflo.
- Branch unico `hack_iisve` (contiene già `frontend` e `backend`). Commit e push solo dal cervello. `/cervello` sostituisce `/team-frontend` e `/team-backend`.
- Il processo in background di ruflo è spento (claude-flow.config.json).

## 2026-12-22 - si lavora su main, solo GitHub
- Decisione dell'utente: branch unico `main` su GitHub (ItzAbu/Hackaton2026, ora privata), non `hack_iisve`. Sostituisce la scelta del branch nella voce precedente.
- Ogni passo si registra con una voce nello storico e un commit; push automatici su `main`, mai forzati.

## 2026-12-22 - ok a contratto, dati nuovi e VR solo da visore
- L'utente approva il cambio del contratto API e la raccolta di più informazioni dall'esperienza di gioco, compresa la modalità della partita (desktop, mobile, vr).
- La VR con telefono e secondo telefono come joystick era temporanea: la sostituisce il visore (WebXR, Meta Quest 3). Il relay `/api/pad` non serve più.
- Restano esclusi: movimenti grezzi di testa e mani (identificano la persona) ed emozioni.

## 2026-12-22 - nuova grafica: proposta A, "La linea"
- Scelta dell'utente tra due proposte. Vale per sito, area aziende, area utente, admin e pagina di gioco.
- Carattere Barlow (licenza OFL) ospitato in locale; tolto Outfit. Sui telefoni in orizzontale il pannello degli enigmi sta al centro.

## 22/12/2026: giochi composti dalle aziende
L'utente ha scelto di partire dalle stanze già pronte; la creazione di stanze con attività interattive è il passo dopo. Il gioco composto usa stanze di un solo ruolo e l'invito ne salva una copia. Dati nuovi: nome del gioco ed elenco delle stanze, nessun dato personale.

## 23/12/2026 (notte): SkillEscape come "agent site" per la Open Agentic Web Challenge
Piano dell'utente (SkillEscape_piano_completo.md), via libera a fare tutto durante la notte su un branch a parte.
- Contratto in docs/agentic-web.md: manifest, rete `skillescape_guide` (agenti `guide` e `room_catalog`), `links.json`, MCP pubblico in sola lettura, router predefinito e proxy BYOK, runtime nel browser, pagina /guida.
- Runtime nostro in TypeScript, file pubblici nel formato di nsDeploy (implementazione di riferimento) per l'interoperabilità.
- Router predefinito neutrale (formato OpenAI chat completions, quello della specifica): fornitore, modello e chiave li sceglie l'utente con le variabili d'ambiente. Senza chiave il sito lo dice; il modello finto serve solo ai test.
- Dati nuovi in docs/dati.md ("Guida agentica"): domande non salvate, chiave BYOK solo nel browser, nessun dato dei candidati agli agenti.
- Plugin ponytail (minimalismo) per tutti gli agenti.

## 23/12/2026 (mattina): guida per la giuria in inglese, chat da ogni pagina
- Site URL su Devpost: `https://<sito>/guida`. Il controllo ufficiale della giuria passa anche con la home e con l'URL della rete, grazie al pulsante "Chat con la guida" delle pagine pubbliche. Il pulsante apre la guida nella stessa pagina e il runtime si scarica solo al clic.
- Guida in italiano e inglese: vince `?lang`, poi la scelta salvata, poi la lingua del browser. La preferenza resta solo nel browser (riga in docs/dati.md); il resto del sito resta in italiano.
- Avviso P4 del controllo accettato: il controllo conta ogni chiamata MCP come scrittura, anche le letture.
- Sito di prova documentato in inglese come strumento per chi scrive altri runtime; Otari con il modello `alibaba/qwen3.8-flash`, come consiglia la documentazione della gara.

## 2026-12-23 - nuovo aspetto del sito (via libera dell'utente, "pieno controllo")
- Obiettivo: il sito non deve sembrare fatto con l'IA. Riferimento micro1.ai per l'apertura a tutto schermo; la scena è una stanza vera del gioco. Restano linea, blu e Barlow.
- Logo nuovo in SVG al posto dell'immagine; meno sezioni nella home, ognuna diversa; roadmap e FAQ fuori dalla home.
- Pagine pubbliche in italiano e inglese con una scelta sola (web/src/lang.ts); gioco e aree con accesso restano in italiano.
- Per adesso partecipa solo l'utente: la home non elenca più il team.
- Il sito resta in rete privata: nessun tunnel e nessun hosting. La voce del 17/12 sulla pubblicazione automatica con Railway non vale: nessun hosting risulta collegato al repository.

## 2026-12-23 - VR in tutti i piani, roadmap aggiornata (ok dell'utente)
- La VR non è più una differenza tra i piani: il gioco la offre già a chiunque abbia un visore. Tolta da listino, pagina Guadagni e domande frequenti; sul sito si dice "in prova", perché finora è stata provata solo con un visore simulato.
- La roadmap pubblica parte da "Già disponibile" (due giochi, computer e telefono, VR in prova). Le date delle altre tappe non cambiano.
- La pagina Privacy pubblica elenca tutti i dati di docs/dati.md, versioni 2 e 3 comprese, come l'informativa del gioco.

## 2026-12-24 (notte) - via dell'utente a tutta la lista
L'utente dà carta bianca ("fai tutto quello che è nella lista", "anche impara giocando") e va a dormire. Per ora partecipa solo l'utente, quindi il suo ok vale come accordo. Decide il cervello, seguendo i consigli già scritti nel backlog:
- **Impara giocando**: due lezioni (elettricista e rete), tutto nel browser. Contratto in docs/impara.md.
- **Decisione umana, richieste del candidato, registro degli accessi, tempo in più**: contratto "Versione 4", dati in docs/dati.md, informativa nuova.
- Restano fuori: sito in rete pubblica, consegna su Devpost, spese, email a persone vere, testi legali dati per definitivi.
- **Posizioni e team** (seconda ondata): contratti in docs/api-contract.md, 25/12. Tre ruoli soli; cancellare un candidato resta al proprietario; al ruolo in sola lettura non si danno i link d'invito.
- **Report a fine demo**: solo per la demo. Chi gioca con un invito vero non vede mai il risultato, come prima.

## 2026-12-25 - email spente, messaggi all'amministratore (richiesta dell'utente)
Per ora niente servizio email: quello che il sito avrebbe spedito si salva tra le richieste dell'amministratore, che lo manda a mano. Testo cifrato, al massimo 7 giorni (docs/dati.md). Il link per la password in questo caso vale 48 ore. Il sito andrà su un PC di casa con Docker e tunnel Cloudflare: docs/pc-casa.md.
