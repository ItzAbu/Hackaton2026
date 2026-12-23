## Percorso del candidato (23/12)
- Fatto: "Riprendi la prova" dopo una ricarica, avviso di rotazione solo dove si gioca in 3D, controllo di WebGL prima che parta il tempo, richieste con scadenza, fuoco nel menu di pausa, testi su durata, Esc e dati raccolti.
- Da provare: telefoni e iPhone veri, visore, Esc in Chrome a finestra vera.

## Nuovo aspetto del sito (23/12)
- Fatto: home (web/src/company/landing/, testi it/en in texts.ts, enigma dei fili in WirePuzzle.tsx, partita di esempio in example.ts), logo SVG (company/brand/Logo.tsx, web/public/favicon.svg), pagine pubbliche in due lingue (company/publicTexts.ts, BiPage.tsx), guida rifatta (guide/Markdown.tsx, Rooms.tsx). Regole in docs/design.md, bozze scartate in docs/proposte/apertura/.
- Lingua: una scelta sola per tutto il sito in web/src/lang.ts. Gioco e aree con accesso restano in italiano.
- Foto delle stanze dal gioco vero: `node web/scripts/foto-stanze.mjs elettricista|sviluppatore`.
- Da provare: guida con un modello vero, telefoni veri, Chrome, Safari e Firefox (finora solo Edge senza finestra, più Chrome nel controllo ufficiale).

## Agentic Web (23/12, Open Agentic Web Challenge, branch claude/zealous-goldberg-hkkkcb)
- Fatto: runtime nel browser in web/src/agentic/ (types.ts comune, validate, engine, consent, peers, mcp, llm, byok, actions; 86 test) e pagina /guida in web/src/guide/ (chat, traccia, rete attiva, reti collegate, consenso, conferma delle scritture, BYOK). Voce "Chiedi alla guida" nel menu del sito; proxy Vite per /agent-manifest.json, /links.json, /agents.
- Secondo sito di prova: `node tools/sito-prova.mjs` (4180 reti di prova, 4181 origine negata, 4182 router finto, registro in GET /__log).
- Come verificare: `cd web && npx vitest run src/agentic src/guide`; prova completa nel browser `node web/scripts/prova-agentic.mjs` dopo `npm run build` (risultati in docs/agentic-web/prove.md).
- Fatto (23/12 mattina): guida in italiano e inglese (web/src/guide/i18n.ts: vince ?lang, poi la scelta salvata in skillescape.lang, poi la lingua del browser); `GuideApp` incorporabile; pulsante "Chat con la guida" (GuideLauncher.tsx) su /, /privacy, /help, /roadmap, /demo e pagina non trovata, che apre la guida in una <dialog>. Dopo la prima apertura la guida resta montata; chiudendo si ferma la risposta in corso. Con il pulsante il controllo ufficiale passa anche dalla home: non toglierlo. Il limite di tempo si ferma durante consenso e conferma (RunClock).
- Aperto: la guida non ricorda le domande precedenti (ogni domanda è a sé, scritto nella pagina); col modello finto le domande in inglese sul ruolo danno il primo ruolo dell'enum.

#- **NUOVO, informativo: la pausa non ferma più il tempo.** Richiesta del team: aprendo il menu di pausa il timer della stanza continua a scendere. Il client non chiama più gli endpoint di pausa/ripresa del contratto v2 (restano nel contratto, solo non usati); nessun dato nuovo, anzi meno dati (niente pause registrate). Se il server calcola il tempo togliendo le pause, il risultato non cambia perché non ne arrivano.
**VR con il visore (WebXR, Meta Quest 3), entrambi i giochi.** Sostituisce la vecchia VR con due telefoni, tolta il 22/12 (stereo, giroscopio, /pad, relay in vite.config.ts, qrcode e ws): il relay `/api/pad` sul server NON serve più.
- Fatto: "Entra in VR con il visore" nelle istruzioni, in pausa, tra le stanze e nel conto dei 30 s, solo se il browser supporta `immersive-vr`. Levetta sinistra cammina verso lo sguardo, destra gira a scatti di 30 gradi, grilletto usa, B o Y chiude o mette in pausa. Pannello enigmi e pausa in 3D col raggio; codice con la tastiera di sistema del visore, altrimenti tastiera 3D. A fine stanza la sessione si chiude, si legge il risultato e si rientra con un clic.
- Regola dei 30 s: ferma in sessione, parte quando il candidato esce dalla VR; non parte se è il gioco a chiudere a fine stanza. Nessun evento nuovo.
- Privacy: testa, mani e controller restano nel browser. position_sample cambia solo con la levetta, mai con i passi fisici.
- Codice: engine/xr/ (xrState sessione, xrInput controller, xrMotion collisioni, XrBinder, XrHands, XrBoard), engine/vr/vrState.ts (coda delle pressioni), puzzles/vr/ (pannello e vrKeyboard). `playMode()` in game/input/playMode.ts dice "desktop" | "mobile" | "vr": non è ancora inviato, aspetta il contratto.
- Verifica: `node web/scripts/prova-xr.mjs <cartella-temporanea> [url]` (visore SIMULATO in Edge, immagini nella cartella).
- **Da provare a mano sul Quest 3** (serve HTTPS: `npm run dev:lan` in web/, poi https://<ip-del-pc>:5180/play/demo?mock dal browser del visore, accettando il certificato):
  1. ingresso dalle istruzioni e dalla pausa; pavimento e altezza giusti, in piedi e da seduti; ricentratura dal menu Meta;
  2. levette, scatti, grilletto e B/Y su entrambi i controller; comfort della camminata a 3 m/s;
  3. enigmi di codice: la tastiera di sistema si apre? Se non compare, il grilletto passa alla tastiera 3D;
  4. leggibilità del pannello e bordi seghettati (il canvas non ha antialias); stanze buie dell'elettricista;
  5. fluidità (72 Hz) nelle 5 stanze;
  6. uscita col tasto Meta, visore tolto e rimesso, conto dei 30 s, rientro; passaggio tra le stanze;
  7. passi fisici contro muri e mobili.
- Limiti: nel visore non ci sono le mani 3D (portablocco, forbici) ma due impugnature; la dissolvenza bianca del portale non si vede; il bottone può comparire anche su telefoni Android con WebXR, dove senza controller non si cammina.

 Stato team frontend

## Fatto
- Nona prova della demo (TODOLIST.txt): forbici dell'elettricista strette nel pugno con le lame in alto (come nella foto del team); soffitto del cantiere senza pannelli bianchi (solaio di cemento scuro, orditura metallica vuota, canaline coi cavi); in pausa il timer continua a scendere (tolti pauseController e chiamate pause/resume); marchio "SkillEscape" in testa alle schermate pre-gioco dei due giochi e nel titolo della pagina, il nome dell'azienda che invita resta quello del server. tsc, lint e 175 test verdi; screenshot di mano e soffitto.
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
- **NUOVO: nome del prodotto.** La piattaforma si chiama "SkillEscape": in web/src/company/brand.ts (cartella vostra) `PRODUCT_NAME` vale ancora "Escape Hiring".
- **NUOVO, da confermare: gioco per l'ELETTRICISTA e campo `role`.** Proposta in docs/log/decisioni.md: `role: { id, title, usesLanguages }` in GET /play, `start` senza linguaggio per l'elettricista, 5 stanze in uffici in costruzione, campo facoltativo `data.view` (wiring, panel, multimeter, procedure) solo per la presentazione, nuovi tipi di prop, ruolo scelto alla creazione del candidato. Il catalogo di prova (web/src/services/mock/elettricista/catalog.ts) può fare da base per quello del server, ma va ricontrollato da un elettricista.
- **Da confermare: schermo intero obbligatorio.** Proposta in docs/log/decisioni.md: eventi `fullscreen_exit`/`fullscreen_enter` da aggiungere a docs/dati.md insieme, motivo di chiusura dedicato `"fullscreen"` visibile all'azienda. Ora il client non invia tipi nuovi e chiude con `reason: "exit"`.
- **Layout delle stanze:** dimensioni in web/src/game/engine/layouts.ts e engine/cantiere/layouts.ts (`LAYOUTS`; porta sempre a nord, z = -depth/2). Le prop del catalogo devono stare fuori dai mobili decorativi e restare raggiungibili: web/src/services/mock/mockLayout.test.ts lo controlla e si può riusare sul catalogo del server.
- **Tipi di prop** disegnati dal motore: sviluppatore `terminal`, `door`, `whiteboard`, `server-rack`, `log-monitor`, `desk`, `cabinet`, `plant`; elettricista anche `electrical-panel`, `junction-box`, `cable-reel`, `workbench`, `blueprint-table`, `ladder`, `work-light` (altri tipi diventano un cubo).
- Solo sviluppo: Ctrl+Q (devSolve) esiste solo nel server finto; il server vero non deve offrirlo.
