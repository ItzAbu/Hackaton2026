# Backlog

Aggiornato il 22/12/2026 alle 13:00 (cervello), sul commit 572b67e. Ultimi test completi: server 435 su 435 (prima del recupero password, poi 50 su 50 mirati), web 268 su 268.

Stati: APERTA, IN CORSO, BLOCCATA, FATTA. P0 base o sicurezza, P1 valore per l'azienda, P2 parti mancanti, P3 più avanti. Difficoltà A, M, B. Valore A, M, B.

Regola: BLOCCATA se serve cambiare docs/api-contract.md, docs/room-schema.md o docs/dati.md, salvare dati nuovi, spendere, scrivere testi legali o pubblicare. Le aggiunte v3 sono già nel contratto e in docs/dati.md con l'ok dell'utente: le voci che le applicano non sono bloccate.

Percorsi: `company/` = web/src/company/, `server/` = server/src/, `game/` e `candidate/` = web/src/.

## IN CORSO

Nulla: pausa di pianificazione fino alle 15:40 del 22/12.

## APERTE

| ID | P | Team | Val | Diff | Voce e prova che è aperta | File | Accettazione | Ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A09 | P1 | frontend | A | M | Client v3: eventi nuovi e questionario finale non inviati (grep su web/src) | game/telemetry/, candidate/ | solo con consenso v3 | dopo C01 e G01 |
| A10 | P1 | backend | M | M | Mostrare in azienda modalità, metrics.process, schermo intero, problemi tecnici | company/types.ts, ListPage.tsx, DetailPage.tsx, reports/ | campi v3, mai 0 al posto di "non disponibile" | dopo A07 e C04 |
| A15 | P2 | frontend | M | B | Errore di rete senza pulsante "Riprova" (candidate/CandidateFlow.tsx:27-35) | candidate/CandidateFlow.tsx | ricarica da pulsante | dopo C01 |
| A16 | P2 | frontend | M | M | Movimento ridotto non rispettato nel gioco (nessun prefers-reduced-motion in game/ e candidate/) | game/, candidate/ | animazioni ridotte | dopo C01 |
| A17 | P2 | frontend | M | B | Telefono: righe code-fix basse (nessuna regola coarse in game/puzzles/puzzles.css); musica sopra l'intestazione (stato-frontend, da riprovare a vista) | game/puzzles/puzzles.css, candidate/ | bersagli almeno 40 px | dopo C01 |
| A18 | P2 | frontend | M | M | Prova completa nel browser contro il server vero, per i due giochi; poi togliere il commento in web/src/services/httpApi.ts:1 | web/scripts/, services/httpApi.ts | 5 stanze e risultato nel dettaglio azienda | dopo C01 |
| A19 | P3 | frontend | B | B | Aloni dei faretti accesi a stanza spenta (stato-frontend, non riverificato a vista) | game/engine/cantiere/ | si spengono con la stanza | dopo C01 |
| A20 | P3 | frontend | B | B | Pulsante "Prova i comandi" assente (candidate/IntroScreen.tsx) | candidate/IntroScreen.tsx | prova senza far partire il tempo | dopo C01 |
| A21 | P3 | frontend | B | M | Lingua inglese per i candidati | candidate/, game/ | testi di interfaccia tradotti | enigmi in inglese sono un lavoro a parte |
| A22 | P3 | backend | B | B | docs/todo.md e docs/roadmap.md non spuntati per le voci fatte | docs/todo.md, docs/roadmap.md | spunte coerenti con questo file | ogni team le sue |

## BLOCCATE

| ID | P | Team | Val | Diff | Voce | File | Accettazione | Ok necessari |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G01 | P0 | backend | A | B | Informativa v3 e nuova CONSENT_VERSION (ora 2026-12-17-v2, server/services/consent.ts:2). Senza, i dati v3 non si raccolgono | server/services/consent.ts, candidate/ConsentScreen.tsx, company/PrivacyPage.tsx | testo fedele a docs/dati.md, versione 2026-12-22-v3 | testo legale: ok dell'utente sul testo |
| G02 | P1 | backend | A | M | Decisione umana registrata (esito, motivo, chi) | prisma, server, company | salvata e mostrata, punteggio solo supporto | dato nuovo e contratto |
| G03 | P1 | backend | A | M | Richiesta di revisione dal portale candidato | server, company/candidate | visibile all'azienda | dato nuovo e contratto |
| G04 | P1 | backend | M | M | Registro degli accessi | prisma, server | chi ha visto cosa | dato nuovo |
| G05 | P2 | backend | A | M | Posizioni (oggi "Presto", company/SoonPages.tsx) | prisma, server, company | CRUD, invito collegato, filtro | contratto, dati nuovi |
| G06 | P2 | backend | A | A | Team con ruoli owner, recruiter, viewer | prisma, server, company | viewer solo lettura | contratto, email dei colleghi in docs/dati.md |
| G07 | P2 | backend | M | B | Revoca dell'invito (il rinvio c'è già) | server/routes/candidates.ts, company | link revocato non apre la prova | contratto |
| G08 | P2 | backend | M | B | Email vere degli inviti: codice pronto (server/mail/mailer.ts), manca SMTP_URL | .env | email ricevuta | fornitore, eventuale spesa |
| G09 | P2 | insieme | M | B | Contratto indietro: POST /auth/login ancora documentato (docs/api-contract.md:45), mancano /login, inviteUrl, /demo, ruolo elettricista | docs/api-contract.md, room-schema.md | allineati al server | cambio contratto |
| G10 | P2 | insieme | M | B | "Dati del sito" e "gioco v2" in docs/dati.md ancora da confermare | docs/dati.md | confermati | accordo sui dati |
| G11 | P2 | insieme | A | M | Hosting pubblico fisso (Dockerfile, railway.json, netlify.toml pronti) | — | indirizzo stabile in https | pubblicazione, account, spesa |
| G12 | P2 | insieme | A | B | Contenuti elettrici da ricontrollare da un elettricista | server/rooms/role-elettricista/ | revisione firmata | persona esterna |
| G13 | P2 | insieme | M | B | Prova su telefoni veri e sul Quest 3 | — | gioco completo | visore e persona; tunnel https su richiesta |
| G14 | P3 | backend | M | M | Piani e limiti sul server (oggi solo listino, company/plans.ts) | prisma, server, company | limiti applicati | decisione commerciale, dato nuovo |
| G15 | P3 | backend | M | M | Guadagni admin (company/admin/RevenuePage.tsx è "Presto") | server/admin, company/admin | entrate dai piani | dopo G14; pagamenti: fornitore e chiavi |
| G16 | P3 | backend | M | B | Cookie Policy e Termini (company/landing/parts.tsx, voci "Presto") | company/landing | bozze riviste | testi legali |
| G17 | P3 | backend | B | B | Contatti e social reali | company/landing | dati forniti dall'azienda | dati dall'utente |
| G18 | P3 | insieme | M | A | Crea e modifica gioco | server, company | soluzioni solo sul server | contratto |
| G19 | P3 | backend | B | M | Informativa personalizzabile per azienda | server, company | con versione | contratto, testi legali |
| G20 | P3 | insieme | B | A | Terzo ruolo (Archivio, Contabile) | server/rooms, game/ | stanza giocabile | schema stanze, contenuti |
| G21 | P3 | frontend | B | M | Texture della Sala server e poster | docs/assets.json | generate dal Mac | serve il Mac |

## FATTE (tolte dalle fonti, con la prova)

| ID | Voce | Prova |
| --- | --- | --- |
| F01 | Unione origin/frontend | git d26b8c0 |
| F02 | Login unico, vecchi endpoint tolti | server/auth/login-routes.ts:19, login-old.test.ts |
| F03 | Rotte del login, ?next=, niente cicli | company/routes.tsx:61-69 e 93-99 |
| F04 | Link di accesso e favicon | web/src/pages/HomePage.tsx:24, web/index.html:7 |
| F05 | Passi 1-4 | candidate/CandidateFlow.tsx:153, Steps.tsx:7 |
| F06 | Ingresso con azienda e stanze, informativa con sintesi | candidate/ConsentScreen.tsx:36-68 |
| F07 | Istruzioni illustrate | candidate/IntroScreen.tsx:13 e 59 |
| F08 | HUD: timer colorato, enigmi risolti, conferma di uscita | candidate/GameScreen.tsx:497 e 627, PauseMenu.tsx:128 |
| F09 | Pannelli enigmi: livello, righe numerate, aiuti richiudibili | game/puzzles/PuzzlePanel.tsx:162 e 178-185 |
| F10 | Schermata finale senza punteggio | candidate/EndScreen.tsx:14-37 |
| F11 | Home pubblica ed errori distinti (scaduto, concluso, link errato) | company/landing/LandingPage.tsx, candidate/CandidateFlow.tsx:27-35 |
| F12 | Comandi touch (l'avviso "solo computer" non serve più) | candidate/TouchControls.tsx |
| F13 | Lint pulito, nome SkillEscape | docs/stato-backend.md (18/12, non rieseguito), company/brand.ts:2 |
| F14 | Pagine Giochi, Report, Impostazioni vere | company/routes.tsx:32-39 |
| F15 | GET giochi e report sul server | server/routes/company-games.ts:63-75 |
| F16 | Rinvio dell'invito via email e CSV dei report | server/routes/candidates.ts:204, company/reports/csv.ts |
| F17 | Percentile interno con campione minimo (manca il ruolo: A01) | company/benchmark.ts:23, DetailPage.tsx:312 |
| F18 | Domande per il colloquio, sintesi, stampa/PDF | company/DetailExtras.tsx, DetailPage.tsx:265 |
| F19 | rotationY e label nelle prop | server/rooms/role-dev/rooms.ts:279 |
| F20 | Gioco elettricista sul server | server/rooms/role-elettricista/rooms.ts |
| F21 | Contratto e dati v3 (annulla il relay VR del Piano 2) | git 724c677 |
| F22 | Voci A01-A08 e A11-A14: confronto per ruolo, panoramica, CSV, colloquio, dati v3, perché del punteggio, gioco caricato a parte, joystick tolto | web/src/company/, server/src/ |
| F23 | WebXR per Meta Quest 3, provato solo con visore simulato | web/src/game/engine/xr/ |
| F24 | Sicurezza: soluzioni non deducibili, verifica email, cambio password, limiti e IP, recupero password | server/src/auth/, server/src/middleware/ |
| F25 | Nuova grafica (R1) e pagina Developer | docs/design.md, web/src/company/ |
| F26 | Ruoli in un posto solo (R2); gioco Contabile giocabile in prova (R3), spento | server/src/rooms/registry.ts, web/src/game/engine/ufficio/ |

## Richieste dell'utente del 22/12 (dopo l'ondata in corso)

- **R1, R2:** fatte. **R3 Contabile:** resta l'accensione (P1 qui sotto). Poi **R4** Assistenza clienti e **R5** Project manager.
- **R9, P1, Opus (utente, 22/12):** grafica un po' più moderna in tutto il sito, partendo da quella nuova: più respiro, gerarchia più netta, superfici più leggere, movimenti brevi e curati. Senza tornare agli effetti che sembrano fatti con l'IA. Prima 2 proposte su home e dettaglio candidato, da mostrare all'utente; poi il resto. Aggiornare docs/design.md.
- **R10, P1, Opus (utente, 22/12):** stessa modernità nella pagina di gioco: istruzioni, comandi a schermo, pausa, pannello degli enigmi, passaggio tra stanze e schermata finale, anche su telefono e nel visore. Dopo R3, perché tocca gli stessi file.
- **R6:** sito acceso in rete privata; in pubblico solo dopo la conferma dell'utente.

- **R7, P2:** TRUST_PROXY su Railway: trovare un modo sicuro di riconoscere i visitatori, altrimenti i limiti per IP valgono per tutto il sito (serve la prova online).
- **R8, P2:** enigmi solo per la demo, separati da quelli delle selezioni vere (chi gioca la demo li vede in anticipo).

## Prossima ondata (dalle 15:40)

Regole: al massimo 2 o 3 agenti insieme, solo per lavori grandi e su file diversi; i lavori piccoli li fa il cervello. Ogni brief porta: niente commit, niente dipendenze nuove, niente npx @claude-flow, test su database temporaneo, build in cartella temporanea (web/dist serve il sito acceso), una porta diversa per ogni browser di prova. Nuovo piano dopo 4-5 voci.

### P1. Contabile con il server vero · cervello
- Obiettivo: provare il gioco con gli enigmi veri, non solo con quelli finti.
- Come: server di prova con database temporaneo e ruolo acceso solo lì; 5 stanze, risposte giuste inviate dai pannelli (registro, fogli, calcolatrice), report azienda letto alla fine.
- Accettazione: nessun errore, punteggio corretto, calcolatrice ricontrollata a 1280 e 390 px, web/scripts/prova-browser.mjs aggiornato al terzo gioco.
- Il ruolo si accende per le aziende solo dopo il controllo di un contabile.

### P2. Due proposte di grafica più moderna (R9) · un agente Opus
- Obiettivo: due direzioni diverse, partendo da docs/design.md, su due schermate sole: home e dettaglio candidato.
- Accettazione: schermate a 1280 e 390 px di tutte e due, fuori dal sito finché l'utente non sceglie; contrasto AA; niente effetti che sembrano fatti con l'IA.
- Poi: si chiede all'utente quale preferisce, e solo dopo si applica a tutto il sito.

### P3. Pagina di gioco più moderna (R10) · un agente Opus, dopo la scelta in P2
- File: web/src/candidate/, web/src/game/puzzles/ (stile), pannelli 3D del visore.
- Accettazione: istruzioni, comandi a schermo, pausa, enigmi, passaggio tra stanze e fine coerenti con il sito; tre giochi giocabili su computer e telefono; velocità non peggiore di oggi.

### P4. Enigmi solo per la demo (R8) · un agente Sonnet
- Obiettivo: chi gioca la demo non deve vedere in anticipo gli enigmi delle selezioni.
- File: server/src/rooms/, server/src/services/game.ts, server/src/routes/demo.ts e test.
- Accettazione: nessun enigma della demo compare in una partita vera; una prova più corta va bene, ma la pagina /demo deve dirlo.

### P4b. Le aziende creano i propri giochi (utente, 22/12) · DA DISCUTERE, non partire
- Proposta completa in docs/proposte/crea-giochi.md: stanze pronte, prove del nostro archivio o scritte dall'azienda, anteprima, versioni.
- Dopo P4 e solo quando l'utente ha risposto alle domande in fondo alla proposta.

### P5. Decisione umana registrata · un agente Sonnet per server e web
- Obiettivo: esito, motivo e chi ha deciso, nel dettaglio candidato.
- Prima: scrivere il dato in docs/dati.md e nel contratto e avere l'ok dell'utente, perché è un dato nuovo.

### P6. Lavori brevi · cervello
- Media dei questionari nell'admin, solo con almeno 5 risposte.
- Togliere AuthBackdrop.tsx e i font Outfit, non più usati.
- Prova da tastiera e menu su telefono nella nuova grafica.
- Sito in HTTPS nella rete di casa per il Quest 3, quando l'utente ha il visore.

### P7. Quarto gioco: Assistenza clienti (R4) · un agente Opus per il server, poi uno per le stanze
- Come il Contabile: pagina /admin/developer, "Aggiungere un gioco". Parte dopo P3, perché tocca gli stessi file.

## In attesa dell'utente
- Scelte sulla creazione dei giochi (docs/proposte/crea-giochi.md).
- Un contabile che controlli i contenuti (elenco delle voci dubbie: co-4-02, co-4-05, co-4-06, co-5-01, co-5-04, co-5-07).
- Prova sul Meta Quest 3 vero.
- Servizio per l'invio delle email.
- Ok al dato nuovo di P5.
- Conferma prima di mettere il sito in pubblico.
