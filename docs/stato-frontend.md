# Stato team frontend

## Fatto
- Settima prova della demo (TODOLIST.txt): mani rifatte con verifica a screenshot, niente luce sulla punta del dito, schermo intero obbligatorio con 30 s per rientrare, Ctrl+Q per risolvere gli esercizi nelle prove (solo server finto). Prova automatica nel browser (Edge headless) fino alla stanza.
- Sesta prova della demo (TODOLIST.txt): posa del portablocco sopra l'avambraccio, pennarello preso avvicinandosi alla lavagna, mani più veloci, niente etichette sugli oggetti, pannelli degli enigmi a tema dell'oggetto (lavagna, foglio, monitor, console).
- Quinta prova della demo (TODOLIST.txt): animazioni con le mani, portablocco sull'avambraccio, sfarfallio dei fogli corretto, musica di sottofondo generata da codice (5 brani originali), impostazioni di sensibilità e volume nel menu di pausa, pausa senza velo blu, corridoio 3D dietro le schermate pre-gioco, HUD a targhetta.
- Quarta prova della demo (TODOLIST.txt): schermate prima del gioco ridisegnate; bug della pausa corretto (coda seriale con test, niente menu all'avvio, "Premi Tab" in basso a sinistra); editor di codice rivisto (14 bug, test); 16 enigmi di logica (almeno 1 per partita in ogni stanza); animazioni di tutti gli oggetti; portablocco nella mano sinistra con i fogli presi dagli schedari.
- Terza prova della demo (TODOLIST.txt): porta che si apre al clic con portale verso la stanza successiva; due mani 3D; pausa col tempo fermo e tasti personalizzabili; editor di codice libero negli esercizi di correzione (sul server finto).
- Seconda prova della demo (TODOLIST.txt): grafica a risoluzione piena con texture appena pixelate e colori caldi nei 5 layout; scelta del linguaggio tra 15 (17 enigmi con varianti, sul server finto); menu di pausa con comandi e Termina prova; testi su pannelli opachi ad alto contrasto; mouse riagganciato alla chiusura dell'enigma; titolo "Istruzioni" negli enigmi.
- Punti 1-5 di TODOLIST.txt (sul server finto): movimento libero in prima persona con la mano come mirino; enigmi più chiari (istruzioni per tipo, code-fix con selezione riga e anteprima); 5 stanze Stagista → Tech Lead con 5 layout diversi; pool di 36 enigmi con estrazione a caso; schermata tra le stanze. Test che controlla che le prop stiano nei layout e siano raggiungibili.
- Lint pulito.
- web/ creato: Vite + React 19 + TypeScript + three.js con @react-three/fiber e drei. `npm run dev` (porta 5173, proxy `/api` → localhost:3000), `npm run build`.
- Tipi dal contratto MVP (web/src/types/api.ts) e GameApi con client HTTP (web/src/services/). Server finto solo in sviluppo: `/play/demo?mock`. Le soluzioni di prova non entrano nella build (verificato).
- Flusso candidato: link `/play/:token` → informativa e consenso → istruzioni → gioco → schermata finale (enigmi risolti e durata, nessun punteggio). Ripresa dopo ricaricamento.
- Gioco dello sviluppatore completo sul server finto: 5 stanze in prima persona (ufficio anni '90, texture appena pixelate), mani a blocchetti, porta con portale, enigmi 2D a tema dell'oggetto (lavagna, foglio, monitor, console), editor di codice, 15 linguaggi, pausa, musica, schermo intero. Percorso completo delle 5 stanze provato nel browser.
- Telemetria: tutti e solo gli eventi di docs/dati.md, invio a gruppi ogni 5 s con nuovi tentativi, coda salvata in sessionStorage, nulla prima del consenso.

## In corso
**Gioco su mobile (telefoni e tablet, in orizzontale), entrambi i giochi.**
- Fatto: comandi touch (joystick in basso a sinistra, trascinare per guardare, tocco su un oggetto o bottone Usa, bottone Pausa) in candidate/TouchControls.tsx ↔ engine/touchInput.ts ↔ Player.tsx; rilevamento in game/input/device.ts (pointer: coarse). Dove lo schermo intero non esiste (iPhone) la regola dei 30 s scatta quando si esce dall'app o si cambia scheda (visibilità), senza eventi nuovi. Schermo "Ruota il telefono" in verticale. Enigmi a tutta altezza con bottoni sempre visibili, input a 16 px. DPR 0,75 e nebbia corta su telefono. Provato in emulazione 844×390 (Edge headless): entrambi i giochi, joystick, sguardo, enigma aperto, nessun errore. tsc, lint e 153 test verdi.
- Da fare: prova su telefoni veri (Android e iPhone) con `npx vite --host` e l'indirizzo del PC; il bottone della musica copre il testo dell'intestazione nelle schermate pre-gioco su telefono; le righe cliccabili degli esercizi code-fix sono basse (~24 px) per il dito.

**Gioco dello sviluppatore col server vero.** Il backend ha portato su main il contratto versione 2 con le nostre proposte (5 stanze, enigmi a caso, linguaggi, pausa, codice libero, rotationY/label).
- Da fare: fare merge di main, provare il gioco SENZA `?mock` (server su :3000) e togliere da web/src/services/httpApi.ts il commento "da allineare quando il backend conferma".
- Da fare: confermare con il backend le aggiunte a docs/dati.md ("Dati del sito" e "Aggiunte del gioco versione 2": linguaggio, pause, enigmi estratti).

**Gioco dell'ELETTRICISTA** (TODOLIST.txt; proposta in docs/log/decisioni.md, da confermare dal backend). Separato da quello dello sviluppatore: stesso motore, link diverso (`/play/demo-elettricista?mock`), codice in cartelle proprie.
- Fatto: 5 stanze e 47 prove (pratiche con `data.view` e teoriche) in web/src/services/mock/elettricista/; 5 cantieri 3D e 7 oggetti nuovi in web/src/game/engine/cantiere/; nessuna scelta del linguaggio per questo ruolo; prop posizionate fuori dai mobili (test mockLayout verde). Provato nel browser: si entra nella prima stanza senza errori.
- Fatto: mani dell'elettricista (forbici nella destra con scatto delle lame al clic, nastro isolante nella sinistra, niente portablocco; codice in engine/cantiere/ToolsInHand.tsx, scelto da Hand.tsx con room.role). Prove pratiche in web/src/game/puzzles/practical.tsx scelte da `data.view`: `wiring`, `panel`, `multimeter`, `procedure`; cornici `panel`, `workbench`, `blueprint`. Answer e telemetria invariati. tsc, lint e 148 test verdi; screenshot di mani, panel, multimeter, procedure e cornice workbench.
- Fatto (ottava prova, TODOLIST.txt, solo ruolo elettricista): sfondo da cantiere nelle schermate pre-gioco e tra le stanze (engine/cantiere/SiteCorridorBackdrop.tsx, scelto da OfficeBackdrop con info.role); forbici a due dita con anelli (ToolsInHand.tsx, posa in Hand.tsx); stanze a luci spente, accese quando tutti gli enigmi sono risolti (engine/cantiere/RoomLights.tsx, montato da RoomScene.tsx), faretti e plafoniere si spengono con la stanza. tsc, lint e 148 test verdi; screenshot di consenso (elettricista e sviluppatore), stanza spenta e accesa.
- Da fare:
  1. Provare A MANO: collegamento dei fili (`wiring`) fino a Invia, riordino dei cartellini, scatto delle forbici, schermata tra le stanze con lo sfondo da cantiere, accensione delle luci all'ultimo enigma.
  2. Aloni (Glow/Pool) dei faretti non si spengono; un clic su una prop sostituisce per ~0,8 s la presa delle forbici con l'indice teso; il fallback senza WebGL è ancora il corridoio d'ufficio SVG.
  3. Prova completa delle 5 stanze con web/scripts/prova-browser.mjs; merge di main.
- I contenuti elettrici vanno ricontrollati da un elettricista prima dell'uso con candidati veri.

**Come verificare** (i controlli statici non bastano):
- `cd web && npx tsc -p tsconfig.json && npm run lint && npm test`, poi `npx vite build` e grep in dist/ di `__escapeTest`, `__escapeEngineTest`, `devSolve`: devono essere 0.
- Dev server: `npx vite --host 127.0.0.1 --port 5173 --force` (il polling in vite.config.ts evita moduli vecchi su Windows).
- `node web/scripts/prova-browser.mjs <cartella-profilo> [url]` (Edge headless); chiudere poi i processi msedge di quel profilo.
- Solo sviluppo: Ctrl+Q risolve l'esercizio, window.__escapeTest / __escapeEngineTest per le prove automatiche.

## Richieste all'altro team
- **NUOVO, da confermare: gioco per l'ELETTRICISTA e campo `role`.** Proposta in docs/log/decisioni.md: `role: { id, title, usesLanguages }` in GET /play, `start` senza linguaggio per l'elettricista, 5 stanze in uffici in costruzione, campo facoltativo `data.view` (wiring, panel, multimeter, procedure) solo per la presentazione, nuovi tipi di prop, ruolo scelto alla creazione del candidato. Il catalogo di prova (web/src/services/mock/elettricista/catalog.ts) può fare da base per quello del server, ma va ricontrollato da un elettricista.
- **Da confermare: schermo intero obbligatorio.** Proposta in docs/log/decisioni.md: eventi `fullscreen_exit`/`fullscreen_enter` da aggiungere a docs/dati.md insieme, motivo di chiusura dedicato `"fullscreen"` visibile all'azienda. Ora il client non invia tipi nuovi e chiude con `reason: "exit"`.
- **Layout delle stanze:** dimensioni in web/src/game/engine/layouts.ts e engine/cantiere/layouts.ts (`LAYOUTS`; porta sempre a nord, z = -depth/2). Le prop del catalogo devono stare fuori dai mobili decorativi e restare raggiungibili: web/src/services/mock/mockLayout.test.ts lo controlla e si può riusare sul catalogo del server.
- **Tipi di prop** disegnati dal motore: sviluppatore `terminal`, `door`, `whiteboard`, `server-rack`, `log-monitor`, `desk`, `cabinet`, `plant`; elettricista anche `electrical-panel`, `junction-box`, `cable-reel`, `workbench`, `blueprint-table`, `ladder`, `work-light` (altri tipi diventano un cubo).
- Solo sviluppo: Ctrl+Q (devSolve) esiste solo nel server finto; il server vero non deve offrirlo.
