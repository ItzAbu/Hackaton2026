# Storico team frontend

## 2026-12-17 17:02 - capo-frontend
Creato web/ (Vite, React, TS, three, R3F, drei), tipi dal contratto MVP, GameApi con client HTTP e server finto solo in sviluppo (soluzioni di prova escluse dalla build), interfacce interne tra motore/enigmi/telemetria/schermate, stile base. Coda GPT: lint e test.
File: web/package.json, web/vite.config.ts, web/tsconfig.json, web/index.html, web/src/types/api.ts, web/src/services, web/src/game/contracts.ts, web/src/styles/global.css, docs/coda-gpt-frontend.md

## 2026-12-17 17:02 - fe-ui
Routing minimo (/play/:token, rotte aziende opzionali da company/routes.tsx), flusso candidato con stati e ripresa, schermata di consenso con riepilogo dati, istruzioni, segnaposto gioco, schermata finale senza punteggi.
File: web/src/main.tsx, web/src/App.tsx, web/src/candidate, web/src/pages

## 2026-12-17 17:03 - fe-3d
Motore 3D: stanza low-poly 12x12, prop primitive per tipo, camera a clic con interpolazione verso l'oggetto, indicatore enigmi, porta animata, texture opzionali, misura fps. Leggero per portatili senza GPU.
File: web/src/game/engine

## 2026-12-17 17:03 - fe-rooms
PuzzlePanel con componenti per tipo (choice, code-fix, sequence, numeric, match) e telemetria
File: web/src/game/puzzles/index.ts, web/src/game/puzzles/PuzzlePanel.tsx, web/src/game/puzzles/types-components.tsx, web/src/game/puzzles/types.ts

## 2026-12-17 17:04 - fe-telemetria
useTelemetry + TelemetryCore: eventi di docs/dati.md con id e t, coda in sessionStorage, invio ogni 5 s a gruppi di 100 con backoff, flush su pagehide, room_enter, focus, position_sample ogni 2 s, session_meta. Niente prima del consenso.
File: web/src/game/telemetry

## 2026-12-17 17:05 - fe-ui
GameScreen: scena + HUD (timer, enigmi risolti, elenco), apertura enigmi al clic, object_interact, porta che si apre a stanza risolta, fine partita con room_exit, flush e finish.
File: web/src/candidate/GameScreen.tsx

## 2026-12-17 17:05 - capo-frontend
Type-check e build verdi; verificato che il server finto non entri nella build. Aggiornato stato e proposta campi prop in decisioni.md.
File: docs/stato-frontend.md, docs/log/decisioni.md

## 2026-12-17 17:09 - gpt
Lint: ESLint flat config con typescript-eslint e react-hooks, script npm run lint. TypeScript 7 -> 6.0.3 perché typescript-eslint non supporta la 7. 8 errori react-hooks segnalati nella coda, non corretti.
File: web/package.json, web/package-lock.json, web/eslint.config.js, docs/coda-gpt-frontend.md

## 2026-12-17 17:10 - gpt
Test del server finto con vitest (consenso, versione, risposta ripetuta, aiuti finiti, eventi duplicati); script npm test.
File: web/package.json, web/package-lock.json, web/src/services/mock/mockApi.test.ts, docs/coda-gpt-frontend.md

## 2026-12-17 17:10 - gpt
Test del client HTTP con fetch finto: 204, 200, errori del contratto, Retry-After, errore di rete, corpo e percorso del consenso.
File: web/src/services/httpApi.test.ts, docs/coda-gpt-frontend.md

## 2026-12-17 17:11 - gpt
Test di TelemetryCore con timer finti e jsdom: gruppi da 100, nuovo invio con stessi id dopo errore, divisione su 413, position_sample solo dopo setPosition.
File: web/package.json, web/package-lock.json, web/src/game/telemetry/core.test.ts, docs/coda-gpt-frontend.md

## 2026-12-17 17:45 - capo-frontend
Cursore a mano pixel-art con indice puntato (scelta del team nel txt dei punti di interesse), si illumina sugli oggetti cliccabili; stile di docs/assets.json passato a ufficio anni '90 pixel art, texture rinominate in *-ufficio.
File: web/public/img/cursor-hand.svg, web/public/img/cursor-hand-active.svg, web/src/styles/global.css, docs/assets.json

## 2026-12-17 17:47 - fe-3d
Stile pixel (rendering a ~270 px di altezza, ingrandito senza smussare, texture Nearest) e ambientazione ufficio anni '90: pareti crema, moquette ocra, controsoffitto con neon, prop d'ufficio, camera d'insieme dentro la stanza, indicatore '!' giallo, classe hover-interactive per il cursore a mano. Corretti 2 errori di lint.
File: web/src/game/engine

## 2026-12-17 17:47 - capo-frontend
Server finto: spostati scrivania, armadio e pianta nell'inquadratura della nuova camera.
File: web/src/services/mock/mockRoom.ts

## 2026-12-17 17:50 - capo-frontend
Proposta al backend: 5 stanze con nomi di ruoli informatici, layout diversi, pool di enigmi estratti a caso dal server, modifiche al contratto candidato. In attesa di conferma.
File: docs/log/decisioni.md

## 2026-12-17 17:55 - fe-api
Tipi e server finto per il flusso a 5 stanze (proposta in decisioni.md): 36 enigmi in pool per livello, estrazione a caso per sessione, stanze bloccate/risolte/scadute, nextRoomId, finish complessivo. 23 test verdi. Rimosso mockRoom.ts.
File: web/src/types/api.ts, web/src/services

## 2026-12-17 17:57 - fe-3d
Motore in prima persona: WASD/frecce + mouse con pointer lock, collisioni, mano pixel come mirino con clic sugli oggetti entro 2.5 m, pausa durante gli enigmi, 5 layout con design diversi (reception, open-space, sala-riunioni, sala-server, ufficio-direzione) ed export LAYOUTS. Nessun tasto o movimento del mouse registrato.
File: web/src/game/engine

## 2026-12-17 17:58 - fe-rooms
Enigmi più chiari: istruzioni numerate per tipo, code-fix con selezione riga/inserimento e anteprima del codice risultante, drag & drop per sequence, coppie visibili per match, codice colorato, esito ✓/✗, aiuti richiudibili, stile pixel. Corretto errore di lint.
File: web/src/game/puzzles

## 2026-12-17 17:58 - capo-frontend
Test mockLayout: le prop del catalogo finto stanno nella stanza, fuori dai mobili dei layout e sono raggiungibili a piedi. Ricollocate le prop (posizioni calcolate) e tolte 2 decorative senza spazio.
File: web/src/services/mock/mockCatalog.ts, web/src/services/mock/mockLayout.test.ts

## 2026-12-17 18:01 - fe-ui
Schermate per 5 stanze e prima persona: barra dei passi, elenco stanze, comandi illustrati, HUD pixel per stanza, overlay per agganciare il mouse, fumetti su oggetti e porta, schermata tra le stanze, fine con stanze superate, home page. Corretti errori di lint.
File: web/src/candidate, web/src/pages

## 2026-12-17 18:01 - capo-frontend
Corretti gli ultimi errori (ref della telemetria in useEffect, costante inutilizzata). tsc, lint, 38 test e build verdi; testi degli enigmi finti non nel bundle.
File: web/src/game/telemetry/index.ts, web/src/services/mock/mockCatalog.ts

## 2026-12-17 18:18 - capo-frontend
Proposta al backend: scelta del linguaggio degli esercizi (15 linguaggi), varianti di codice per linguaggio nel catalogo, language in start. In attesa di conferma.
File: docs/log/decisioni.md

## 2026-12-17 18:21 - fe-3d
Grafica a risoluzione piena con pixel solo nelle texture (32x32 Nearest), aspetto più realistico (proporzioni, materiali, fog, ombre finte, aloni dei neon), mano più piccola; lockPointer() per riprendere il controllo alla chiusura dell'enigma. TODOLIST punti 1 e 5.
File: web/src/game/engine

## 2026-12-17 18:23 - fe-rooms
Pannello enigmi leggibile: foglio opaco con velo scuro, contrasto AA, codice su fondo scuro con sintassi per 15 linguaggi, etichetta del linguaggio, titolo 'Istruzioni', chiusura sincrona per riagganciare il mouse. TODOLIST punti 4 e 6.
File: web/src/game/puzzles

## 2026-12-17 18:24 - fe-3d
Palette calde e poco sature anche per reception, sala-riunioni (vetrata più realistica), sala-server, ufficio-direzione. Solo colori, ingombri invariati.
File: web/src/game/engine/layouts.ts, web/src/game/engine/Shell.tsx

## 2026-12-17 18:28 - fe-api
Scelta del linguaggio sul server finto: 15 linguaggi, 17 enigmi con varianti scritte a mano (255), start(token, language), almeno metà degli enigmi estratti con codice. 45 test verdi. Codice non compilato nei 15 linguaggi: riletto a mano.
File: web/src/types/api.ts, web/src/services

## 2026-12-17 18:32 - fe-ui
Scelta del linguaggio prima di Inizia, menu di pausa (Esc/Tab/P) con Riprendi, Comandi e Termina prova, legenda comandi sempre visibile, HUD e schermate su pannelli opachi ad alto contrasto, riaggancio del mouse alla chiusura dell'enigma. TODOLIST punti 2-5.
File: web/src/candidate, web/src/pages

## 2026-12-17 18:35 - fe-3d
Porta chiusa finché non la si clicca (led rosso bloccata / verde sbloccata), apertura animata che rivela un portale con shader e particelle; attraversarlo o cliccarlo porta alla stanza successiva con dissolvenza.
File: web/src/game/engine

## 2026-12-17 18:35 - capo-frontend
GameScreen: stati della porta (bloccata, sbloccata, aperta) e passaggio di stanza dal portale. Interfaccia RoomSceneProps: doorState e onPortalEnter.
File: web/src/candidate/GameScreen.tsx, web/src/game/contracts.ts

## 2026-12-17 18:45 - capo-frontend
Proposte al backend: pausa con tempo fermo (endpoint pause/resume, limite 5 minuti) e modifica libera del codice (answer { code } per code-fix). In attesa di conferma.
File: docs/log/decisioni.md

## 2026-12-17 18:49 - fe-3d
Due mani 3D low-poly sopra la scena (destra con indice che interagisce, sinistra semiaperta), con bob, respiro, tocco e dito illuminato; keybinds.ts con tasti personalizzabili salvati solo in localStorage. TODOLIST punti 2-3.
File: web/src/game/engine

## 2026-12-17 18:51 - fe-api
Server finto: pausa con cronometro fermo (budget 300 s, 409 su risposte in pausa), codice libero per i code-fix con soluzioni accettate e normalizzazione, limiti 200 righe/10 KB. 57 test verdi.
File: web/src/types/api.ts, web/src/services

## 2026-12-17 18:51 - fe-rooms
Editor di codice libero per i code-fix (expects code): evidenziazione, numeri di riga, Tab/Shift+Tab, indentazione, marcatori delle righe modificate, ripristino, Ctrl+Invio, limiti; telemetria a sessioni di modifica, mai tasti o contenuto. TODOLIST punto 4.
File: web/src/game/puzzles

## 2026-12-17 18:55 - fe-ui
Menu di pausa col tempo fermo (api.pause/resume, budget mostrato, velo sulla scena), sottopagina Tasti per cambiare i comandi, legenda aggiornata, Termina prova. TODOLIST punto 3.
File: web/src/candidate

## 2026-12-17 19:20 - fe-3d
Animazioni di interazione per ogni tipo di oggetto prima dell'apertura dell'enigma; portablocco nella mano sinistra (modello nostro) con foglio che vola dallo schedario, titolo dell'enigma sul foglio. TODOLIST punti 6-7.
File: web/src/game/engine

## 2026-12-17 19:20 - fe-ui
Bug della pausa corretto: apertura solo con Tab/P o Esc, coda seriale pause/resume (pauseController con test), Continua toglie sempre il velo; niente menu all'inizio, riquadro 'Premi Tab per mettere in pausa'; schermate prima del gioco ridisegnate (OfficeShell, card documento, linguaggi a tasti, stanze a cartellini). TODOLIST punti 1-3.
File: web/src/candidate

## 2026-12-17 19:23 - fe-api
16 enigmi di logica (successioni, sillogismi, tabelle di verità, vincoli, cavalieri e furfanti, pesate, scheduling, Monty Hall, log distribuiti) nei pool delle 5 stanze; ogni estrazione ha almeno 1 enigma di logica. Riletti dal capo team lg-3-2, lg-5-2, lg-5-4. TODOLIST punto 5.
File: web/src/services/mock

## 2026-12-17 19:24 - fe-rooms
Revisione editor di codice: 14 bug corretti (indentazione a riga 0, undo/redo con execCommand, selezione dopo Tab multi-riga, caret su righe lunghe, allineamento font, selezione visibile, tasti, Ripristina contato due volte, testo perso in CodeFixLineInput, answer_change a sessioni). Funzioni pure in editing.ts con test. TODOLIST punto 4.
File: web/src/game/puzzles

## 2026-12-17 21:00 - fe-3d (audio)
Musica di sottofondo generata con Web Audio: 5 brani originali stile lounge/ascensore con crossfade, volume e muto salvati in localStorage, duck durante gli enigmi. Nessun file audio esterno. TODOLIST punti 2-3.
File: web/src/game/audio

## 2026-12-17 21:08 - fe-3d
Portablocco sull'avambraccio tenuto da sopra; animazioni con le mani (pennarello in mano, foglio posato sul portablocco portato al centro, tasto premuto, maniglia, cassetto); sfarfallio dei fogli corretto (z-fighting e texture del testo); settings.ts con sensibilità del mouse; OfficeCorridorBackdrop 3D. TODOLIST punti 1, 3, 4, 7, 8.
File: web/src/game/engine

## 2026-12-17 21:11 - Claude Sonnet
Pausa: un solo menu senza velo blu, impostazioni (sensibilità, volume, muto, brano); musica collegata; sfondo 3D corridoio nelle schermate pre-gioco; HUD a targhetta
File: web/src/candidate/GameScreen.tsx, web/src/candidate/PauseMenu.tsx, web/src/candidate/MusicControls.tsx, web/src/candidate/OfficeShell.tsx, web/src/candidate/CandidateFlow.tsx, web/src/candidate/ConsentScreen.tsx, web/src/candidate/IntroScreen.tsx

## 2026-12-17 21:35 - fe-rooms
Pannelli a tema dell'oggetto: lavagna, foglio sul portablocco, monitor con finestra stile anni 2000 (nessun marchio), console del rack; contenuto, input e telemetria invariati. TODOLIST punto 4.
File: web/src/game/puzzles

## 2026-12-17 21:35 - capo-frontend
PanelTheme e themeForProp in contracts.ts; GameScreen passa il tema in base all'oggetto cliccato.
File: web/src/game/contracts.ts, web/src/candidate/GameScreen.tsx

## 2026-12-17 21:38 - fe-3d
Portablocco sopra l'avambraccio come nella foto di riferimento, mano dietro con le dita sul bordo; pennarello preso avvicinandosi alla lavagna e rimesso allontanandosi; animazioni circa due volte più veloci; tolte le etichette sugli oggetti puntati (mirino ad anello). TODOLIST punti 1, 2, 3, 5.
File: web/src/game/engine

## 2026-12-17 21:43 - capo-frontend
Il gioco non si apriva: il dev server serviva una versione vecchia di Clipboard.tsx (ARM_TOP non definito) rimasta in cache durante le modifiche; riavviato con cache pulita e verificato in Edge headless. Aggiunto SceneErrorBoundary: se la scena 3D si rompe compare un messaggio con Ricarica invece della pagina vuota.
File: web/src/candidate/SceneErrorBoundary.tsx, web/src/candidate/GameScreen.tsx

## 2026-12-17 21:57 - capo-frontend
Proposta al backend: ruolo Elettricista con 5 stanze in uffici in costruzione e campo role nel contratto; codice admin solo sul server finto in sviluppo.
File: docs/log/decisioni.md

## 2026-12-17 21:59 - capo-frontend
Correzione: la proposta sul ruolo Elettricista è stata ritirata (lista del team sbagliata). Al suo posto: Ctrl+Q per risolvere l'esercizio nelle prove (solo server finto) e proposta di schermo intero obbligatorio con 30 s per rientrare.
File: docs/log/decisioni.md

## 2026-12-17 22:01 - fe-api
devSolve facoltativo in GameApi, implementato solo dal server finto (per Ctrl+Q nelle prove); 104 test verdi; non presente nella build.
File: web/src/services

## 2026-12-17 22:06 - fe-3d
Mani rifatte con verifica a screenshot: portablocco piccolo sopra l'avambraccio con le dita collegate alla mano, mano destra con falangi e pollice; tolta l'illuminazione della punta del dito. TODOLIST punti 1-2.
File: web/src/game/engine/Hand.tsx, web/src/game/engine/Clipboard.tsx

## 2026-12-17 22:08 - fe-ui
Schermo intero all'avvio (dal clic su Inizia), overlay con 30 s per rientrare e chiusura della prova alla scadenza, messaggio nella schermata finale; Ctrl+Q risolve l'esercizio solo con il server finto. Verificato in Edge headless (2 prove, Ctrl+Q ok). TODOLIST punti 3-4.
File: web/src/candidate

## 2026-12-17 22:20 - capo-frontend
Livelli successivi rotti: il dev server serviva di nuovo un modulo vecchio (RoomResultScreen senza import di useFullscreenGuard) perché su Windows il watcher non vedeva alcune scritture; attivato il polling in vite.config.ts e riavviato. Aggiunto aggancio di prova solo sviluppo (window.__escapeTest) per provare porta e portale in Edge headless: percorso completo delle 5 stanze verificato.
File: web/vite.config.ts, web/src/candidate/GameScreen.tsx

## 2026-12-17 22:47 - fe-3d
Mani a blocchetti (un cubetto per falange), rack con console estraibile (cassetto, schermo che si alza con testo da terminale, tasto premuto), portablocco dritto in basso a sinistra tenuto da sopra come in armposexample.jpeg. Verificato con screenshot; aggancio di prova del motore solo in sviluppo. TODOLIST punti 1-3.
File: web/src/game/engine

## 2026-12-17 23:00 - fe-3d
Rack semplificato su richiesta del team: solo uno schermo incassato sulla facciata che si accende al tocco con il menu verde e si spegne alla chiusura; tolti cassetto, tastiera e gesto della maniglia.
File: web/src/game/engine/props.tsx, web/src/game/engine/Hand.tsx

## 2026-12-17 23:07 - capo-frontend
Proposta al backend: gioco per Elettricista (5 stanze in uffici in costruzione, prove pratiche con data.view facoltativo e teoriche), campo role nel contratto.
File: docs/log/decisioni.md

## 2026-12-17 23:16 - fe-api
Gioco Elettricista sul server finto (file separati in services/mock/elettricista): 5 stanze, 47 prove (pratiche con data.view e teoriche), almeno 1 pratica e 1 teorica per partita; role in PlayInfo, start senza linguaggio per l'elettricista. Sviluppatore invariato.
File: web/src/types/api.ts, web/src/services

## 2026-12-17 23:16 - capo-frontend
CandidateFlow: linguaggio facoltativo nella sessione (l'elettricista non lo usa); temi panel/workbench/blueprint in contracts.ts con cornici provvisorie.
File: web/src/candidate/CandidateFlow.tsx, web/src/game/contracts.ts, web/src/game/puzzles/frames/index.ts

## 2026-12-17 23:51 - capo-frontend
Gioco Elettricista (parziale): cantieri 3D e oggetti in engine/cantiere, catalogo in services/mock/elettricista, prop posizionate fuori dai mobili, schermata iniziale senza linguaggio per questo ruolo; provato nel browser. Passaggio di consegne in docs/stato-frontend.md e CLAUDE.md, script di prova in web/scripts/prova-browser.mjs. Interrotto dal limite: mani con forbici e nastro, prove pratiche 2D.
File: web/src, docs/stato-frontend.md, CLAUDE.md, web/scripts/prova-browser.mjs

## 2026-12-17 23:51 - capo-frontend
Stato del frontend aggiornato: tolte le righe superate, aggiunto il lavoro col server vero (contratto v2 confermato dal backend), richieste aperte su elettricista e schermo intero.
File: docs/stato-frontend.md

## 2026-12-18 00:07 - fe-3d
Mani dell'elettricista: forbici nella destra (scatto delle lame al clic) e nastro isolante nella sinistra al posto del portablocco, scelte da room.role; sviluppatore invariato. Richiesta TODOLIST.txt
File: web/src/game/engine/cantiere/ToolsInHand.tsx, web/src/game/engine/Hand.tsx, web/src/game/engine/RoomScene.tsx

## 2026-12-18 00:08 - fe-rooms
Prove pratiche dell'elettricista: viste wiring (fili ai morsetti), panel (interruttori), multimeter (display e tastierino), procedure (cartellini) scelte da data.view, e cornici panel/workbench/blueprint. Answer e telemetria invariati
File: web/src/game/puzzles/practical.tsx, web/src/game/puzzles/PuzzlePanel.tsx, web/src/game/puzzles/types-components.tsx, web/src/game/puzzles/frames/index.ts, web/src/game/puzzles/frames/PanelFrame.tsx, web/src/game/puzzles/frames/WorkbenchFrame.tsx, web/src/game/puzzles/frames/BlueprintFrame.tsx, web/src/game/puzzles/puzzles.css

## 2026-12-18 00:44 - fe-ui
Sfondo da cantiere (SiteCorridorBackdrop) per le schermate pre-gioco e tra le stanze del ruolo elettricista; sviluppatore invariato
File: web/src/game/engine/cantiere/SiteCorridorBackdrop.tsx, web/src/game/engine/index.ts, web/src/candidate/OfficeShell.tsx, web/src/candidate/ConsentScreen.tsx, web/src/candidate/IntroScreen.tsx, web/src/candidate/CandidateFlow.tsx

## 2026-12-18 00:44 - fe-3d
Forbici a due dita con anelli e posa dedicata; luci spente (RoomLights) che si accendono a stanza completata, solo elettricista; lampade che si spengono
File: web/src/game/engine/cantiere/ToolsInHand.tsx, web/src/game/engine/cantiere/RoomLights.tsx, web/src/game/engine/cantiere/SiteDecor.tsx, web/src/game/engine/cantiere/SiteShell.tsx, web/src/game/engine/Hand.tsx, web/src/game/engine/RoomScene.tsx

## 2026-12-18 01:02 - capo-team
Qualità grafica ridotta per entrambi i giochi (richiesta del team: troppo pesante): risoluzione 1x, niente antialiasing, sfondi pre-gioco a 0,75x, anisotropia al massimo 4
File: web/src/game/engine/RoomScene.tsx, web/src/game/engine/OfficeCorridorBackdrop.tsx, web/src/game/engine/cantiere/SiteCorridorBackdrop.tsx, web/src/game/engine/textures.ts

## 2026-12-18 01:12 - capo-team
Tolte le particelle (polvere nei cantieri, scintille del portale) e la luce puntuale del portale per alleggerire i giochi
File: web/src/game/engine/cantiere/SiteShell.tsx, web/src/game/engine/Portal.tsx

## 2026-12-18 01:33 - fe-3d
Comandi touch nel motore: joystick, sguardo col dito, tocco/Usa per interagire senza pointer lock; DPR 0.75 e nebbia corta su telefono
File: web/src/game/engine/Player.tsx, web/src/game/engine/RoomScene.tsx, web/src/game/engine/touchInput.ts, web/src/game/engine/touchInput.test.ts, web/src/game/input/device.ts

## 2026-12-18 01:33 - fe-ui
Interfaccia mobile: controlli sullo schermo (joystick, Usa, Pausa), testi touch, regola senza schermo intero basata sulla visibilità (iPhone), Ruota il telefono, viewport; HUD ridotto in touch
File: web/index.html, web/src/candidate/TouchControls.tsx, web/src/candidate/RotateHint.tsx, web/src/candidate/GameScreen.tsx, web/src/candidate/IntroScreen.tsx, web/src/candidate/PauseMenu.tsx, web/src/candidate/fullscreen.tsx, web/src/candidate/CandidateFlow.tsx

## 2026-12-18 01:33 - fe-rooms
Enigmi su schermi piccoli: pannello a tutta altezza con scroll interno e bottoni sempre visibili, input a 16px, bersagli da 44px, editor sopra la tastiera
File: web/src/game/puzzles/puzzles.css, web/src/game/puzzles/CodeEditor.tsx, web/src/game/puzzles/frames

## 2026-12-18 02:03 - fe-3d
Modalità VR: vista stereo (StereoCamera), giroscopio con permesso iOS, mirino 3D per occhio, giro a scatti di 30 gradi, mani nascoste in VR
File: web/src/game/engine/vr, web/src/game/engine/Player.tsx, web/src/game/engine/Hand.tsx, web/src/game/engine/RoomScene.tsx

## 2026-12-18 02:03 - fe-ui
Secondo telefono come joystick: pagina /pad/:codice, schermata Modalità VR con QR e codice di 4 cifre, collegamento al gioco, relay di sviluppo nel server Vite
File: web/vite.config.ts, web/package.json, web/src/App.tsx, web/src/candidate/pad, web/src/candidate/vr, web/src/candidate/Joystick.tsx, web/src/candidate/PauseMenu.tsx, web/src/candidate/GameScreen.tsx

## 2026-12-18 02:03 - fe-rooms
Pannello degli enigmi in 3D per la VR (canvas su un piano davanti agli occhi), navigazione col joystick, stesse risposte e telemetria del pannello 2D
File: web/src/game/puzzles/vr

## 2026-12-18 02:03 - capo-team
Interfacce VR (vrState, padProtocol, padLink), pannello 3D montato in RoomScene via overlay3d, ricentratura del giroscopio, mirino 2D nascosto in VR; prova con due telefoni emulati
File: web/src/game/engine/vr/vrState.ts, web/src/services/padProtocol.ts, web/src/services/padLink.ts, web/src/game/contracts.ts

## 2026-12-18 02:11 - capo-team
Modalità dev:lan: server di sviluppo in HTTPS autofirmato raggiungibile dalla rete dell'hotspot (porta 5180), serve a giroscopio e VR sui telefoni
File: web/vite.config.ts, web/package.json, web/package-lock.json

## 2026-12-18 02:50 - fe-rooms
Enigmi code-fix risolti dentro il pannello VR: scelta della riga col joystick, correzione scritta sul secondo telefono, testo mostrato nel pannello
File: web/src/game/puzzles/vr

## 2026-12-18 02:50 - fe-ui
Tastiera sul telefono-joystick per correggere una riga; schermata del QR in due colonne dentro i margini del telefono
File: web/src/candidate/pad/PadScreen.tsx, web/src/candidate/vr/VrSetup.tsx, web/src/candidate/vr/usePadGame.ts

## 2026-12-18 02:50 - capo-team
Messaggi edit/text nel protocollo del joystick, collegamento pannello-joystick in GameScreen (righe 1-based nel pannello, 0-based nel protocollo); provato con due telefoni emulati
File: web/src/services/padProtocol.ts, web/src/services/padProtocol.test.ts, web/src/candidate/GameScreen.tsx

## 2026-12-18 03:12 - fe-rooms
Pannello VR leggibile: canvas 2048x1366 con mipmap e anisotropia, testi più grandi e contrastati, pannello più vicino e grande con sfondo scuro, voce Leggi tutto per i testi lunghi
File: web/src/game/puzzles/vr

## 2026-12-18 03:12 - capo-team
Risoluzione in VR alzata (fino a 2x con pannello aperto, 1,25x in giro) tramite vrState.panelOpen; pannello ordinato dopo lo sfondo scuro (materiale trasparente); provato a risoluzione 3x
File: web/src/game/engine/RoomScene.tsx, web/src/game/engine/vr/vrState.ts, web/src/game/puzzles/vr/VrPuzzlePanel.tsx

## 2026-12-18 03:36 - fe-ui
Pulsante Esci dalla VR sul telefono-joystick (tenuto 1 s) e uscita unica: il gioco torna ai comandi touch, il joystick riceve bye e si scollega, il codice si rigenera
File: web/src/candidate/vr/usePadGame.ts, web/src/candidate/GameScreen.tsx, web/src/candidate/pad/PadScreen.tsx

## 2026-12-18 03:36 - capo-team
All'uscita dalla VR il motore non segnala più il mouse perso (apriva la pausa); provato con due telefoni emulati
File: web/src/game/engine/Player.tsx

## 2026-12-18 03:56 - capo-team
Joystick remoto separato da quello a schermo (padStick), touchInput gestito solo da TouchControls, pulizia all'uscita dalla VR; aggancio pose() per le prove. Bug segnalato non riprodotto in emulazione (anche col codice vecchio)
File: web/src/game/engine/Player.tsx, web/src/game/engine/vr/vrState.ts, web/src/candidate/vr/usePadGame.ts

## 2026-12-18 04:20 - capo-team
Tolto il pulsante Esci dalla VR dal telefono-joystick (resta nella pausa); niente pointer lock sui dispositivi a tocco (sospetto del joystick bloccato dopo Modalità VR); Torna alla pausa chiude il collegamento; riquadro di diagnosi ?mock&debug. Bug non riprodotto in emulazione
File: web/src/candidate/pad/PadScreen.tsx, web/src/game/engine/pointerLock.ts, web/src/candidate/TouchControls.tsx, web/src/candidate/GameScreen.tsx, web/src/candidate/TouchDebug.tsx

## 2026-12-18 05:40 - capo-team + fe-3d
Nona prova: forbici a pugno con lame in alto, soffitto cantiere senza pannelli bianchi, timer che scorre in pausa, marchio SkillEscape (azienda che invita invariata); tolti pauseController e site.slab
File: web/src/game/engine/cantiere/ToolsInHand.tsx, web/src/game/engine/Hand.tsx, web/src/game/engine/cantiere/SiteShell.tsx, web/src/game/engine/cantiere/siteTextures.ts, web/src/game/engine/cantiere/layouts.ts, web/src/candidate/GameScreen.tsx, web/src/candidate/PauseMenu.tsx, web/src/candidate/IntroScreen.tsx, web/src/candidate/OfficeShell.tsx, web/index.html

## 2026-12-22 11:43 - capo-frontend
F-Q1: gioco in WebXR per Meta Quest 3 (controller, pannello enigmi col raggio, tastiera, regola dei 30 s) e prova con visore simulato
File: web/src/game/engine/xr, web/src/game/engine/Player.tsx, web/src/game/engine/RoomScene.tsx, web/src/game/puzzles/vr, web/src/candidate, web/scripts/prova-xr.mjs

## 2026-12-22 11:43 - capo-frontend
Tolta la VR con due telefoni (stereo, giroscopio, /pad, relay, qrcode e ws): era temporanea; aggiunta playMode()
File: web/src/App.tsx, web/src/candidate, web/src/services, web/vite.config.ts, web/package.json, web/src/game/input/playMode.ts

## 2026-12-22 12:20 - Claude (R1)
Nuova direzione visiva 'Il quadro' (docs/design.md) applicata al sito pubblico: home, demo, roadmap, accesso e pagine informative. Il sito sembrava generico; testi della home riportati a ciò che esiste oggi.
File: docs/design.md, web/src/styles/design-tokens.css, web/src/company/landing/

## 2026-12-23 06:00 - sito-prova
secondo sito di prova per le prove di conformità
File: tools/sito-prova, tools/sito-prova.mjs

## 2026-12-23 06:02 - motore-agenti
validazione e motore del runtime agentico
File: web/src/agentic/validate.ts, web/src/agentic/engine.ts

## 2026-12-23 06:04 - fe-api
moduli di rete del runtime agentico
File: web/src/agentic/consent.ts, web/src/agentic/consent.test.ts, web/src/agentic/peers.ts, web/src/agentic/peers.test.ts, web/src/agentic/mcp.ts, web/src/agentic/mcp.test.ts, web/src/agentic/llm.ts, web/src/agentic/llm.test.ts, web/src/agentic/byok.ts, web/src/agentic/byok.test.ts, web/src/agentic/actions.ts, web/src/agentic/actions.test.ts

## 2026-12-23 06:06 - fe-ui
pagina Chiedi alla guida
File: web/src/guide, web/src/company/routes.tsx, web/src/company/landing/parts.tsx, web/vite.config.ts

## 2026-12-23 06:12 - prova-agentic
prova completa delle 7 prove di conformità
File: web/scripts/prova-agentic.mjs, docs/agentic-web/prove.md

## 2026-12-23 06:14 - correzioni-revisione
correzioni dalla revisione di sicurezza del runtime agentico
File: web/src/agentic/engine.ts, web/src/agentic/mcp.ts, web/src/agentic/peers.ts, web/src/agentic/actions.ts, web/src/agentic/engine.test.ts, web/src/agentic/mcp.test.ts, web/src/agentic/actions.test.ts, web/src/guide/GuidePage.tsx, web/src/guide/Dialogs.tsx, web/src/guide/guide.css, web/src/guide/trace.ts, web/src/guide/trace.test.ts

## 2026-12-23 09:37 - fe-a
guida in inglese e italiano, chat incorporabile, pulsante Chat con la guida sulle pagine pubbliche
File: web/src/guide, web/src/company/routes.tsx, web/scripts/prova-agentic.mjs

## 2026-12-23 09:46 - fe-a
revisione guida: la finestra resta montata e alla chiusura ferma la risposta, avviso di esito sconosciuto dopo Ferma, lingua non salvabile, dettaglio errori e titolo in inglese
File: web/src/guide, web/src/company/landing/PublicPage.tsx

## 2026-12-23 18:48 - cervello con Ruflo
Percorso candidato: 11 punti della revisione (ripresa, rotazione, WebGL, scadenza richieste, pausa).
File: web/src/candidate, web/src/services/httpApi.ts

## 2026-12-23 19:01 - cervello
Riprendi la prova: dopo una ricarica valgono i 30 secondi per rientrare, come durante la partita.
File: web/src/candidate/CandidateFlow.tsx, web/src/candidate/CandidateFlow.test.tsx, web/src/candidate/RoomResultScreen.tsx, web/src/candidate/RoomResultScreen.test.tsx, web/src/candidate/fullscreen.tsx

## 2026-12-23 19:03 - cervello
Pagine pubbliche: testi piu' chiari per aiuto, privacy (tabella), roadmap, demo e accesso; tolte due immagini con enigmi veri.
File: web/src/company/publicTexts.ts, web/src/company/PrivacyPage.tsx, web/src/company/HelpPage.tsx

## 2026-12-23 19:12 - cervello
Corridoio 3D a luci spente dietro a tutte le pagine pubbliche: si ferma da fermo, foto al posto del 3D se manca WebGL.
File: docs/design.md, web/src/company/landing/landing.css, web/src/company/routes.tsx, web/src/game/engine/OfficeCorridorBackdrop.tsx, web/src/company/SiteBackdrop.tsx, web/src/company/SiteBackdrop.test.tsx, web/src/company/siteBackdrop.css

## 2026-12-23 19:27 - cervello
Home nuova: sette sezioni lungo il corridoio, due strade chiare all'inizio, menu con Inizia e Ho un invito.
File: web/src/company/landing, web/src/company/brand/logo.css

## 2026-12-23 19:41 - cervello
Area aziende: menu da 5 voci con schede, Inizio con le cose da fare, corridoio fermo ai bordi di tutte le aree.
File: web/src/company/nav.ts, web/src/company/Shell.tsx, web/src/company/OverviewPage.tsx

## 2026-12-23 23:36 - cervello
Guida: più fatti veri, memoria delle ultime 3 domande, avviso che risponde un'IA, conferma in parole. Menu leggibile nel sito compilato.
File: web/src/guide, web/src/agentic, server/src/agentic, web/src/company/landing/landing.css

## 2026-12-23 23:50 - cervello
Crea con l'IA: bozze di stanze scritte con la chiave dell'azienda, controllate prima di salvare; aiuti dell'IA sulla singola attività.
File: web/src/company/ai, web/src/company/room-editor, server/src/agentic/byok.ts

## 2026-12-24 00:00 - cervello
Impianti: schema 2D con mouse, tocco e tastiera, unito alla parete; enigmi apribili dall'elenco e porta apribile senza mouse.
File: web/src/game/puzzles, web/src/candidate/GameScreen.tsx

## 2026-12-24 10:53 - cervello
Correzioni dopo la revisione: in ripresa il conto dei 30 secondi parte solo nella scheda in cui si gioca; uscendo dall'account si cancella anche la chiave IA; risposte del modello troppo annidate o lunghe si scartano.
File: web/src/candidate/CandidateFlow.tsx, web/src/candidate/CandidateFlow.test.tsx, web/src/company/access.ts, web/src/company/ai/parse.ts, web/src/company/ai/parse.test.ts

## 2026-12-24 11:02 - cervello
Parete di montaggio in 3D: bobine, filo in mano che segue chi cammina, cavi e tubi posati, lampada accesa e acqua a impianto finito. Ancora spenta sul server. Prova VR riallineata alla scelta del linguaggio.
File: web/src/game/engine/impianti, web/src/game/engine, web/scripts/prova-xr.mjs

## 2026-12-24 11:37 - cervello
Impianto in tutta la stanza (componenti su pareti e soffitto, cavi lungo la stanza, leva del quadro che invia la risposta); gioco di rete: schema, configurazione, ping e consegna. Disegno 3D della rete in corso. Impianti accesi solo con NETWORK_ENABLED=1.
File: web/src/game, web/src/candidate, web/src/services/mock/sistemista, server/src/rooms/network/enabled.ts

## 2026-12-24 12:48 - cervello
Il primo minuto del candidato: istruzioni che si aprono in cima, regole in quattro punti, prova dei comandi con la porta da attraversare, sintesi prima dell'informativa.
File: web/src/candidate

## 2026-12-24 13:52 - cervello
Demo pubblica tutta in inglese quando la pagina è in inglese: gioco, istruzioni, impianti, rete, pausa, questionario. Nella demo niente regola dei 30 secondi.
File: web/src/game/text.ts, web/src/game/en.ts, web/src/candidate

## 2026-12-24 14:04 - cervello
Guida più robusta con modelli piccoli: un nuovo tentativo se il fornitore cade, ultimo turno senza strumenti, argomenti corretti, valutazione con 20 domande pronta.
File: web/src/agentic

## 2026-12-24 17:10 - cervello
Guida: il consenso mostra il testo esatto che andrà all'altro sito, sotto la risposta si legge che cosa è uscito dalla pagina, email e telefoni si tolgono prima dell'invio.
File: web/src/agentic/redact.ts, web/src/guide

## 2026-12-24 17:17 - cervello
Elettricista: il candidato prende i pezzi dal banco, li monta ai punti giusti su pareti e soffitto, tira i cavi e alza la leva. Anche nel pannello, da tastiera, sul telefono e in VR.
File: web/src/game/engine/impianti, web/src/game/puzzles/network

## 2026-12-24 17:35 - cervello
Esc non chiude più la prova, frecce per girare la vista, E o Invio per usare; si può giocare senza 3D con stesso tempo e stesse prove, e dal report non si riconosce.
File: web/src/candidate, web/src/game, web/src/company/detail-facts.ts

## 2026-12-24 23:36 - fe-ui
Anteprima del link, llms.txt e messaggi di errore in due lingue
File: web/index.html, web/public/og.jpg, web/src/App.tsx, web/src/pages/MessagePage.tsx, server/src/app.ts

## 2026-12-24 23:37 - fe-rooms
Impara giocando: lezione di rete e spiegazione degli errori
File: web/src/learn/lan-explain.ts, web/src/learn/lan-parts.ts, web/src/learn/lessons/rete.ts

## 2026-12-24 23:41 - fe-ui
Annuncio di lavoro nella home, piano da copiare e stampare, traccia da scaricare
File: web/src/guide/jobAd.ts, web/src/guide/Plan.tsx, web/src/guide/Trace.tsx, web/src/company/landing/LandingPage.tsx

## 2026-12-24 23:46 - fe-rooms
Impara giocando: simulatore elettrico, spiegazione degli errori e lezione della luce
File: web/src/learn/electric.ts, web/src/learn/lessons/luce.ts

## 2026-12-24 23:47 - fe-ui
Impara giocando: pagine /impara, esercizio sullo schema e nella stanza 3D, avanzamento solo nel browser
File: web/src/learn/LearnPage.tsx, web/src/learn/LessonPage.tsx, web/src/learn/LessonRoom.tsx, web/src/learn/progress.ts, web/src/company/routes.tsx

## 2026-12-24 23:53 - cervello
Impara: il riquadro dei comandi sparisce al primo pezzo mirato (copriva l'armadio); stanza provata con tastiera e tocco veri
File: web/src/learn/LessonRoom.tsx

## 2026-12-24 23:57 - fe-ui
A fine demo si vede il report dell'azienda; nomi inglesi degli stati nel percorso
File: web/src/candidate/DemoReport.tsx, web/src/candidate/EndScreen.tsx, web/src/company/DetailExtras.tsx

## 2026-12-25 00:02 - fe-rooms
Stanza dei resi con i pacchi; pannelli degli enigmi che non scorrono più sui telefoni bassi (a 740x360 da 124 a 5)
File: web/src/game/engine/ufficio/props.tsx, web/src/game/puzzles/puzzles.css

## 2026-12-25 00:05 - fe-ui
Guida, roadmap e demo aggiornate alle novità; link per l'annuncio; bozze di Cookie e Termini
File: server/src/agentic/public.ts, web/src/company/publicTexts.ts, web/src/company/LegalPage.tsx, web/src/company/legalTexts.ts

## 2026-12-25 11:47 - cervello
Telefono in orizzontale: nessun enigma scorre più a 740x360 (T04); cancellazione dei dati chiedibile dalle istruzioni (T05); Impara riprende l'esercizio aperto dopo una ricarica (T06)
File: web/src/game/puzzles/puzzles.css, web/src/candidate/IntroScreen.tsx, web/src/learn/progress.ts, web/src/learn/ExerciseStep.tsx
