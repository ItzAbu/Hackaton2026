# Backlog

Aggiornato il 22/12/2026 (team update), su HEAD 724c677 (contratto e dati v3) più le modifiche non ancora in commit. Verifica in sola lettura: nessun test eseguito.

Stati: APERTA, IN CORSO, BLOCCATA, FATTA. P0 base o sicurezza, P1 valore per l'azienda, P2 parti mancanti, P3 più avanti. Difficoltà A, M, B. Valore A, M, B.

Regola: BLOCCATA se serve cambiare docs/api-contract.md, docs/room-schema.md o docs/dati.md, salvare dati nuovi, spendere, scrivere testi legali o pubblicare. Le aggiunte v3 sono già nel contratto e in docs/dati.md con l'ok dell'utente: le voci che le applicano non sono bloccate.

Percorsi: `company/` = web/src/company/, `server/` = server/src/, `game/` e `candidate/` = web/src/.

## IN CORSO

| ID | P | Team | Val | Diff | Voce | File | Accettazione | Ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | P1 | frontend | A | A | WebXR per Meta Quest 3 | game/, candidate/ | stanze ed enigmi giocabili nel visore | — |
| C02 | P1 | ricerca | M | M | Ricerca e business plan (primo giro in commit 5e612d9) | docs/ricerca/ | fonti e scenari | — |
| C03 | P1 | backend | M | M | Pagine admin mercato, business plan, update | server/admin/, company/admin/ | pagine alimentate dai file, solo admin | — |
| C04 | P1 | backend | A | M | Dati già raccolti nel dettaglio (pause, uscite, incolla, dispositivo) | company/DetailPage.tsx, DetailExtras.tsx, detail-facts.ts | tutto visibile, "non disponibile" se manca | — |
| C05 | P2 | backend | M | M | Accessibilità del sito pubblico | company/landing/ | tastiera, focus, contrasto, moto ridotto | — |
| C06 | P0 | backend | A | M | Revisione di sicurezza del server | server/ | rilievi corretti, test verdi | — |

## APERTE

| ID | P | Team | Val | Diff | Voce e prova che è aperta | File | Accettazione | Ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A01 | P1 | backend | A | B | Posizione e percentile mescolano sviluppatori ed elettricisti (company/benchmark.ts:23-32) | company/benchmark.ts | confronto solo a parità di ruolo | — |
| A02 | P1 | backend | A | M | Panoramica: punteggio medio, distribuzione e durata mescolano i ruoli (company/OverviewPage.tsx, `stats`) | company/OverviewPage.tsx | filtro per gioco, numeri coerenti | — |
| A03 | P1 | backend | A | M | Confronto affianca ruoli diversi senza avviso (company/ComparePage.tsx:122-147) | company/ComparePage.tsx | avviso e nessun "migliore" tra ruoli diversi | — |
| A04 | P1 | backend | A | M | Elettricista descritto con titoli dello sviluppatore e competenze senza etichetta o domande (company/insights.ts:52, interview.ts:28-37 e 64, format.ts:61-70) | company/rooms.ts, format.ts, insights.ts, interview.ts | titoli, etichette e domande giusti per ruolo | — |
| A05 | P1 | backend | A | B | L'elenco candidati non ha export CSV (nessun download in company/ListPage.tsx) | company/ListPage.tsx | CSV delle righe filtrate | — |
| A06 | P1 | backend | M | B | CSV dei report povero: solo ruolo, nome, stato, punteggio, stanze (company/reports/csv.ts:47-64) | company/reports/ | email, date, durata, stanze superate | — |
| A07 | P1 | backend | A | A | Server v3: nessuna traccia di mode_change, first_action, fullscreen, tech_issue, feedback, mode, metrics.process (grep su server/) | server/telemetry/, routes/play.ts, routes/candidates.ts, server/prisma/schema.prisma | contratto, "Aggiunte della versione 3" | già dato; dopo C06 |
| A08 | P1 | backend | A | M | "Perché questo punteggio" per competenza assente | company/ScoreExplanation.tsx (nuovo), poi DetailPage.tsx | spiegazione in parole semplici da dati già nel dettaglio | montaggio dopo C04 |
| A09 | P1 | frontend | A | M | Client v3: eventi nuovi e questionario finale non inviati (grep su web/src) | game/telemetry/, candidate/ | solo con consenso v3 | dopo C01 e G01 |
| A10 | P1 | backend | M | M | Mostrare in azienda modalità, metrics.process, schermo intero, problemi tecnici | company/types.ts, ListPage.tsx, DetailPage.tsx, reports/ | campi v3, mai 0 al posto di "non disponibile" | dopo A07 e C04 |
| A11 | P2 | frontend | A | B | three.js caricato anche nelle pagine azienda: import statico (web/src/App.tsx:2) | web/src/App.tsx | gioco in un chunk separato | — |
| A12 | P2 | backend | M | B | Aiuto dice che c'è una pausa di 5 minuti (company/HelpPage.tsx:9) ma il tempo continua (candidate/IntroScreen.tsx:164); parla solo dello sviluppatore. Stesso testo "pausa breve" in company/invite.ts:3-4 | company/HelpPage.tsx, invite.ts | testi veri per i due giochi | — |
| A13 | P2 | backend | M | B | "Il link è disponibile solo ora" è falso (company/InvitePanel.tsx; server/routes/candidates.ts:19-21 lo ridà fino all'inizio) | company/InvitePanel.tsx | testo corretto | — |
| A14 | P2 | frontend | M | M | Joystick su telefono annullato dal contratto v3 ma il codice c'è ancora (web/src/App.tsx, web/vite.config.ts, candidate/pad/) | candidate/pad/, candidate/vr/, services/pad*.ts, vite.config.ts | rimosso, restano i comandi WebXR | dopo C01 e A11 |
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

## Richieste dell'utente del 22/12 (dopo l'ondata in corso)

- **R1, P1, Opus:** direzione visiva unica in docs/design.md e rifacimento del frontend a blocchi (home e demo, accessi, azienda, candidato, admin), perché non sembri fatto con l'IA.
- **R2, P1, Sonnet:** togliere dal codice le parti che danno per scontati solo due ruoli (server, dashboard, gioco).
- **R3, P1, Opus:** gioco Contabile. Poi R4 Assistenza clienti e R5 Project manager.
- **R9, P1, Opus (utente, 22/12):** grafica un po' più moderna in tutto il sito, partendo da quella nuova: più respiro, gerarchia più netta, superfici più leggere, movimenti brevi e curati. Senza tornare agli effetti che sembrano fatti con l'IA. Prima 2 proposte su home e dettaglio candidato, da mostrare all'utente; poi il resto. Aggiornare docs/design.md.
- **R10, P1, Opus (utente, 22/12):** stessa modernità nella pagina di gioco: istruzioni, comandi a schermo, pausa, pannello degli enigmi, passaggio tra stanze e schermata finale, anche su telefono e nel visore. Dopo R3, perché tocca gli stessi file.
- **R6:** sito acceso in rete privata; in pubblico solo dopo la conferma dell'utente.

- **R7, P2:** TRUST_PROXY su Railway: trovare un modo sicuro di riconoscere i visitatori, altrimenti i limiti per IP valgono per tutto il sito (serve la prova online).
- **R8, P2:** enigmi solo per la demo, separati da quelli delle selezioni vere (chi gioca la demo li vede in anticipo).

## Prossima ondata

Dieci task, file tutti diversi. Regole comuni a ogni brief: repository C:\Users\compu\Desktop\Hackaton-2027\Progetto-GitHub, branch main; italiano per commenti e testi, inglese per i nomi; niente commit, niente ruflo/npx per orchestrare, niente dipendenze nuove; non toccare file fuori da quelli elencati; il punteggio è solo un supporto, niente giudizi sulla persona; registrare la modifica con `node tools/log.mjs`. Le verifiche web si fanno con `cd web && npm run typecheck && npm run lint && npm test`; test pesanti uno alla volta.

N09 parte solo quando la revisione di sicurezza (C06) ha chiuso. N03 dipende dalla firma definita in N05.

### N01. Confronto solo tra candidati dello stesso ruolo (A01) · Sonnet
- Obiettivo: posizione e percentile oggi contano insieme sviluppatori ed elettricisti.
- File: web/src/company/benchmark.ts, web/src/company/benchmark.test.ts (nuovo).
- Accettazione: `percentileOf` e `rankMap` confrontano solo conclusi con lo stesso `role` (assente = "sviluppatore"); `n` e MIN_BENCHMARK valgono dentro il ruolo; firme invariate, così DetailPage e ListPage non cambiano. `funnel` e `puzzleStats` invariati.
- Verifica: test con due ruoli misti, parità di punteggio e meno di 3 candidati nel ruolo; typecheck, lint, test.

### N02. Panoramica per gioco (A02) · Sonnet
- Obiettivo: media, distribuzione, durata e completamento leggibili per un gioco alla volta.
- File: web/src/company/OverviewPage.tsx.
- Accettazione: selettore "Gioco" (Tutti, Sviluppatore, Elettricista) con etichette da `ROLE_LABEL` in ./format; indicatori e grafici rispettano la scelta; con "Tutti" i punteggi medi e la distribuzione sono per ruolo, non mescolati; il selettore compare solo se ci sono candidati di almeno due ruoli; etichetta accessibile.
- Verifica: typecheck, lint, test; prova a vista nel browser con dati demo se il server è già acceso.

### N03. CSV dell'elenco candidati (A05) · Sonnet
- Obiettivo: l'azienda scarica l'elenco che sta vedendo.
- File: web/src/company/ListPage.tsx, web/src/company/listCsv.ts e listCsv.test.ts (nuovi).
- Accettazione: pulsante "Scarica CSV" che esporta le righe filtrate e ordinate: nome, email, gioco, stato, invitato il, concluso il, durata, enigmi risolti, punteggio %, livello raggiunto. Usare `toCsv` e `downloadCsv` di ./reports/csv senza modificarli (protegge dalle formule). Mai il link d'invito né eventi grezzi. Il livello si scrive con `levelLabel(level, role)` di ./rooms, anche nella tabella (firma introdotta da N05).
- Verifica: test sulla costruzione della tabella, con un nome che inizia per "="; typecheck, lint, test.

### N04. Confronto onesto tra ruoli e linguaggi diversi (A03) · Sonnet
- Obiettivo: non far sembrare confrontabili prove diverse.
- File: web/src/company/ComparePage.tsx.
- Accettazione: se i candidati scelti hanno `candidate.role` diversi, avviso chiaro in alto (`role="note"`) e nessuna evidenza del "migliore" su punteggio, livello, competenze e tempi; riga "Gioco" nella tabella; stesso ruolo ma linguaggi diversi: solo un avviso informativo.
- Verifica: typecheck, lint, test.

### N05. Sintesi e colloquio corretti per i due giochi (A04) · Sonnet
- Obiettivo: l'elettricista oggi riceve titoli dello sviluppatore e nessuna domanda per le sue competenze.
- File: web/src/company/rooms.ts, format.ts, insights.ts, interview.ts, interview.test.ts (nuovo).
- Accettazione: `roomTitle(level, role?)` e `levelLabel(level, role?)` (role assente = sviluppatore, chiamate esistenti invariate); titoli elettricista presi da server/src/rooms/role-elettricista/rooms.ts righe 202-255; in `insights` e `interview` si usano prima i titoli di `d.rooms`, poi quelli per ruolo; `SKILL_LABEL` copre tutte le competenze dei due cataloghi (aggiungere complessita, git, asincrono, sql, http, concorrenza, architettura, incidenti); domande "difficoltà" e "approfondimento" per tutte le competenze, solo sul lavoro, nessuna domanda sulla vita privata; nessuna soluzione di enigmi nei testi. Non toccare DetailExtras.tsx e detail-facts.ts (in lavorazione).
- Verifica: test con un dettaglio elettricista (titolo giusto, almeno una domanda per competenza); typecheck, lint, test.

### N06. CSV dei report più utile (A06) · Haiku
- Obiettivo: un file che il selezionatore usa senza incrociare altri dati.
- File: web/src/company/reports/csv.ts, csv.test.ts, ReportsPage.tsx.
- Accettazione: nuove colonne Email, Invitato il, Concluso il, Durata, Stanze superate, unite per `candidateId` con `api.listCandidates()` (già in ../api), senza cambiare il server; valori mancanti vuoti; `toCsv` e `downloadCsv` mantengono firma e protezione dalle formule (le usa anche N03).
- Verifica: aggiornare csv.test.ts; typecheck, lint, test.

### N07. Testi veri nell'area azienda (A12, A13) · Haiku
- Obiettivo: togliere due informazioni false.
- File: web/src/company/HelpPage.tsx, invite.ts, InvitePanel.tsx.
- Accettazione: nessun testo promette una pausa che ferma il tempo (in pausa il tempo continua); l'aiuto descrive anche il gioco Elettricista (5 stanze, al massimo 50 minuti, nessun linguaggio); InvitePanel dice che il link resta nell'elenco e nel dettaglio finché il candidato non inizia. Niente testi legali nuovi.
- Verifica: typecheck, lint, test.

### N08. Area azienda senza il peso del gioco 3D (A11) · Sonnet
- Obiettivo: le pagine azienda non devono scaricare three.js.
- File: web/src/App.tsx.
- Accettazione: `CandidateFlow` (e `PadScreen`) caricati con `React.lazy` e `Suspense` con il `Loader` esistente; rotte invariate; in `vite build` il blocco iniziale non contiene three. Non rimuovere il joystick (A14, dopo).
- Verifica: typecheck, lint, test, `npx vite build` in web/ e confronto dei chunk. Il lavoro WebXR è aperto su candidate/: se la build fallisce per quei file, riportarlo e non toccarli.

### N09. Server v3: eventi, questionario, modalità e processo (A07) · Opus
- Obiettivo: applicare docs/api-contract.md "Eventi della versione 3", "feedback" e "Aggiunte della versione 3 al dettaglio".
- File: server/src/telemetry/ (schema.ts, ingest.ts, stats.ts e test), server/src/routes/play.ts e candidates.ts con i test, server/prisma/schema.prisma. Non toccare server/src/admin/ (in lavorazione) né services/consent.ts (G01).
- Accettazione: eventi nuovi accettati solo con `consentVersion >= 2026-12-22-v3`, altrimenti `discarded` senza errore; `POST /api/play/:token/feedback` con 204/400/403/404/409/410 come da contratto, tre interi, cancellato a cascata con la sessione, mai nelle risposte all'azienda; `mode` e `modesUsed`; `metrics.process`, `anomalies.fullscreen*`, `techIssues` con `null` quando il dato manca; punteggio invariato; nessun dato oltre docs/dati.md.
- Verifica: test del server su database temporaneo (purgeExpired cancella dati), mai su public.db; `npx prisma db push` solo sul database temporaneo, e segnalare che va fatto su quello locale.

### N10. "Perché questo punteggio" (A08) · Sonnet
- Obiettivo: spiegare il punteggio per competenza in parole semplici (serve anche a rispondere al candidato).
- File: web/src/company/ScoreExplanation.tsx, scoreExplanation.ts, scoreExplanation.test.ts (nuovi). Il montaggio in DetailPage.tsx è un passo di una riga dopo C04.
- Accettazione: componente `ScoreExplanation({ data }: { data: CandidateDetail })`; per competenza mostra punti ottenuti e massimi e gli enigmi che li compongono (risolto, risposte errate, aiuti, `points`/`maxPoints`); le regole descritte si ricavano da server/src/scoring/score.ts senza duplicare il calcolo; nessun giudizio sulla persona; frase "il punteggio è un supporto, decide una persona"; partita non conclusa: messaggio chiaro. Nome competenza da `skillName` di ./format.
- Verifica: test sulla funzione che raggruppa; typecheck, lint, test.
