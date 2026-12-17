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
- Stanza 3D `dev-1` in stile pixel, ambientata in un ufficio anni '90 (scelte del team in "Hackaton Punti di interesse.txt"), camera a clic (vista d'insieme / zoom sull'oggetto), oggetti cliccabili, indicatori degli enigmi, porta che si apre a stanza risolta.
- Cursore: mano pixel-art con l'indice puntato, si illumina sugli oggetti cliccabili.
- Enigmi 2D sopra la scena per choice, code-fix, sequence, numeric, match.
- Telemetria: tutti e solo gli eventi di docs/dati.md, invio a gruppi ogni 5 s con nuovi tentativi, coda salvata in sessionStorage, nulla prima del consenso.

## In corso
**Gioco dell'ELETTRICISTA** (TODOLIST.txt; proposta in docs/log/decisioni.md, da confermare dal backend). Separato da quello dello sviluppatore: stesso motore, link diverso (`/play/demo-elettricista?mock`), codice in cartelle proprie.
- Fatto: 5 stanze e 47 prove (pratiche con `data.view` e teoriche) in web/src/services/mock/elettricista/; 5 cantieri 3D e 7 oggetti nuovi in web/src/game/engine/cantiere/; nessuna scelta del linguaggio per questo ruolo; prop posizionate fuori dai mobili (test mockLayout verde). Provato nel browser: si entra nella prima stanza senza errori.
- Da fare (interrotto dal limite di utilizzo):
  1. Mani dell'elettricista: forbici nella destra, nastro isolante nella sinistra, niente portablocco quando room.role è "elettricista" (codice nuovo in engine/cantiere/, scelto da Hand.tsx; sviluppatore invariato).
  2. Presentazione delle prove pratiche in web/src/game/puzzles/: `wiring` (fili ai morsetti), `panel` (interruttori), `multimeter` (display e tastierino), `procedure` (cartellini) e le cornici `panel`, `workbench`, `blueprint` (oggi provvisorie = DefaultFrame in frames/index.ts). Answer e telemetria invariati.
  3. Screenshot dei 5 cantieri e prova completa delle 5 stanze con web/scripts/prova-browser.mjs.
- I contenuti elettrici vanno ricontrollati da un elettricista prima dell'uso con candidati veri.

**Come verificare** (i controlli statici non bastano):
- `cd web && npx tsc -p tsconfig.json && npm run lint && npm test`, poi `npx vite build` e grep in dist/ di `__escapeTest`, `__escapeEngineTest`, `devSolve`: devono essere 0.
- Dev server: `npx vite --host 127.0.0.1 --port 5173 --force` (il polling in vite.config.ts evita moduli vecchi su Windows).
- `node web/scripts/prova-browser.mjs <cartella-profilo> [url]` (Edge headless); chiudere poi i processi msedge di quel profilo.
- Solo sviluppo: Ctrl+Q risolve l'esercizio, window.__escapeTest / __escapeEngineTest per le prove automatiche.

## Richieste all'altro team
- **NUOVO, da confermare: schermo intero obbligatorio.** Proposta in docs/log/decisioni.md: eventi `fullscreen_exit`/`fullscreen_enter` da aggiungere a docs/dati.md insieme, motivo di chiusura dedicato `"fullscreen"` visibile all'azienda. Ora il client non invia tipi nuovi e chiude con `reason: "exit"`.
- **NUOVO, da confermare: pausa con tempo fermo e modifica libera del codice.** Proposte in docs/log/decisioni.md: endpoint pause/resume con limite di 5 minuti; answer `{ code: string[] }` per i code-fix con soluzioni accettate. Numero e durata delle pause sono un dato nuovo da aggiungere a docs/dati.md insieme. Nota: la normalizzazione proposta toglie l'indentazione, che in Python conta: sul server va gestita meglio.
- **NUOVO, da confermare: scelta del linguaggio degli esercizi (15 linguaggi).** Proposta in docs/log/decisioni.md: `languages` in GET /play, `{ language }` in start, varianti di codice per linguaggio nel catalogo. Il linguaggio scelto è un dato nuovo: va aggiunto a docs/dati.md con l'accordo di tutti e due. Le varianti scritte dal frontend (web/src/services/mock/mockCode.ts) possono servire come base per il catalogo, ma non sono state compilate.
- **Layout delle stanze:** dimensioni in web/src/game/engine/layouts.ts (`LAYOUTS`; porta sempre a nord, z = -depth/2). Le prop del catalogo devono stare fuori dai mobili decorativi: web/src/services/mock/mockLayout.test.ts lo controlla e si può riusare sul catalogo del server.
- **NUOVO, da confermare: 5 stanze per ruolo (Stagista → Tech Lead), layout diversi, enigmi estratti a caso dal server.** Proposta completa con le modifiche al contratto in docs/log/decisioni.md (2026-12-17). Il frontend la implementa intanto con il server finto; serve il vostro ok per scriverla su main e il catalogo con i pool di enigmi sul server.
- **Campi facoltativi delle prop** (proposta in docs/log/decisioni.md): `rotationY` (radianti) e `label` (nome mostrato al passaggio del mouse). Il motore funziona anche senza.
- **Tipi di prop** (ora disegnati come mobili d'ufficio) riconosciuti dal motore: `terminal`, `door`, `whiteboard`, `server-rack`, `log-monitor`, `desk`, `cabinet`, `plant` (altri tipi diventano un cubo). Stanza 12x12, x e z tra -6 e 6, porta sulla parete z = -6. Esempio completo di disposizione: web/src/services/mock/mockRoom.ts.
- **Dashboard aziende:** App.tsx carica `web/src/company/routes.tsx` se esiste; deve esportare un componente React (`default` o `CompanyRoutes`) che gestisce le rotte diverse da `/play/...`.
- Il server in sviluppo sulla porta 3000; `inviteUrl` su `http://localhost:5173/play/<token>`.
