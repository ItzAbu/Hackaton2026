# Storico team backend

## 2026-12-17 17:00 - capo-backend
Contratto MVP confermato e su main; creato lo scheletro di server/ (Fastify 5, Prisma 6 fissato per evitare la 8 in rc, zod, tsx, vitest). Segreti in server/.env ignorato.
File: docs/api-contract.md, docs/room-schema.md, server/package.json, server/src/app.ts, server/src/config.ts, server/.env.example

## 2026-12-17 17:01 - be-db
B01: schema Prisma (Company, Candidate con dati personali separati, Session pseudonima, PuzzleState, Answer senza contenuto, Event), client e seed demo idempotente
File: server/prisma/schema.prisma, server/prisma/seed.ts, server/src/db/client.ts

## 2026-12-17 17:02 - be-scoring
B02: stanza dev-1 con 5 enigmi (choice, code-fix, sequence, numeric, match), versione pubblica senza soluzioni ne aiuti, controllo risposte con zod e formula punti; 7 test verdi
File: server/src/rooms, server/src/scoring

## 2026-12-17 17:03 - be-auth
B03: register/login/me con JWT 12h, errori nel formato del contratto, rate limit senza IP; il capo ha corretto il limite del login (hook preHandler, altrimenti chiave unica per tutti) e registrato tutto in app.ts
File: server/src/auth, server/src/middleware, server/src/app.ts

## 2026-12-17 17:03 - be-dati
B04: validazione eventi stretta (solo tipi e campi di docs/dati.md), ingest con doppioni, statistiche per enigma, metriche, timeline aggregata senza position_sample, cancellazione a 180 giorni collegata in index.ts; 20 test verdi
File: server/src/telemetry, server/src/index.ts

## 2026-12-17 17:04 - be-core
B05: flusso candidato (play, consenso, start con ripresa, stanza, risposte, aiuti, finish senza punteggio, scadenza del tempo lato server) e rotte azienda per creare, elencare e cancellare candidati; registrate in app.ts
File: server/src/routes, server/src/services, server/src/app.ts

## 2026-12-17 17:06 - be-core
B06: POST events (limiti 100 eventi e 64 KB, finestra di 60 s dopo la chiusura) e GET /candidates/:id con punteggio, enigmi, metriche e timeline aggregata; 51 test verdi
File: server/src/routes

## 2026-12-17 17:09 - be-qa
B07: QA su server reale; tutto conforme tranne timeline (solo eventi client) e 404 invece di 410 dopo la cancellazione; il capo ha tolto hostname dai log e corretto il plurale di finish
File: server/src/app.ts, server/src/routes/play.ts

## 2026-12-17 17:09 - be-db
B08: tabelle HintUse (ora di ogni aiuto, per la timeline lato server) e DeletedInvite (solo hash del token, per rispondere 410 dopo la cancellazione)
File: server/prisma/schema.prisma

## 2026-12-17 17:10 - be-dati
B09: timeline e tempi per enigma usano risposte e aiuti registrati dal server (fonte affidabile), eventi client solo per aperture, focus e incolla; retention cancella anche i DeletedInvite dopo 180 giorni
File: server/src/telemetry

## 2026-12-17 17:12 - be-core
B10: ogni aiuto salvato in HintUse; DELETE salva solo l'hash del token cosi il link risponde 410 come da contratto; dettaglio con timeline dai dati del server; 54 test verdi
File: server/src/routes, server/src/services

## 2026-12-17 17:21 - capo-backend
Unito frontend e backend su main (nessun conflitto); tipo prop rack -> server-rack come richiesto dal frontend; verificato che eventi e arrotondamenti del client coincidono con la validazione del server
File: server/src/rooms/dev-1.ts

## 2026-12-17 17:24 - be-dashboard
B11: pagina admin in web/src/company (accesso e registrazione, elenco candidati con creazione invito, dettaglio con punteggio per competenza, grafici SVG di tempi e tentativi, metriche spiegate, timeline, cancellazione dati); tsc, build e lint di company/ verdi
File: web/src/company

## 2026-12-17 17:28 - capo-backend
Corretto il router della pagina admin: dopo il login restava sulla stessa pagina perche' il percorso /company non cambiava e React non ridisegnava
File: web/src/company/router.tsx

## 2026-12-17 17:37 - be-dashboard
B12: area aziende con menu laterale, accesso a due colonne, catalogo giochi, pagine Presto disponibile (crea/modifica gioco, posizioni, report, team, impostazioni), privacy e aiuto
File: web/src/company

## 2026-12-17 17:39 - be-db
B14: script di dati demo con 8 candidati INVENTATI (Demo Srl, email .test) e partite coerenti, per la presentazione; tocca solo il DB locale e i propri candidati demo
File: server/prisma/seed-demo.ts

## 2026-12-17 17:40 - be-dashboard
B13: panoramica con indicatori e grafici, elenco candidati con ricerca/filtri/ordinamento, dettaglio a schede stampabile; scritta docs/todo.md per i due team
File: web/src/company, docs/todo.md

## 2026-12-17 17:49 - capo-backend
Deploy su Railway: il server serve anche web/dist con fallback per le pagine del sito, Dockerfile unico, avvio con prisma db push e dati demo facoltativi, guida in docs/deploy.md
File: server/src/app.ts, server/src/config.ts, server/src/middleware/errors.ts, server/start.sh, server/package.json, Dockerfile, railway.json, .dockerignore, docs/deploy.md

## 2026-12-17 18:02 - be-dashboard
B15: confronto con i candidati della stessa azienda (percentile e posizione), imbuto del processo ed enigmi piu difficili in panoramica, pagina Confronta per 2-4 candidati
File: web/src/company

## 2026-12-17 18:05 - be-dashboard
B16: sintesi della prova (punti forti e da approfondire, solo sul compito), scheda Colloquio con domande suggerite e note solo locali, messaggio d'invito pronto con mailto, primi passi in panoramica, 404 curata
File: web/src/company

## 2026-12-17 18:17 - be-dashboard
B17: correzioni dagli screenshot reali (grafico di confronto, evidenziazioni corrette, nomi delle competenze in italiano, colonne non tagliate, tile ordinate, titolo = nome del candidato, n.d. spiegato, layout mobile delle schede)
File: web/src/company

## 2026-12-17 18:41 - be-core
B20: test dei casi limite (409, 404, aiuti finiti, rate limit del login per email) e del tempo scaduto (410, stato expired, finish con riepilogo); fatti da Sonnet invece che da GPT per velocita; 66 test verdi
File: server/src/routes/edge.test.ts, server/src/routes/timeout.test.ts

## 2026-12-17 18:46 - capo-backend
Correzioni dalla revisione di sicurezza: token d'invito mascherato nei log, header di sicurezza con @fastify/helmet (CSP, niente iframe, no-referrer), controlli su JWT_SECRET e WEB_URL in produzione, password demo aggiornata e token non stampato in produzione, azienda demo rimossa senza SEED_DEMO, props pubblici solo con campi noti, container non root
File: server/src/app.ts, server/src/config.ts, server/prisma/seed.ts, server/prisma/remove-demo.ts, server/src/rooms/public.ts, server/start.sh, Dockerfile, docs/deploy.md

## 2026-12-17 18:46 - be-auth
B21: limite di registrazione per email piu tetto globale in memoria (niente blocco per tutti), limiti per azienda, chiavi fisse per token malformati, login con bcrypt anche per email inesistenti (niente enumerazione dai tempi), errori 4xx di Fastify non piu 500
File: server/src/auth, server/src/middleware

## 2026-12-17 18:48 - be-dati
B22: conservazione anche per inviti mai usati e partite abbandonate, tetto di 5000 eventi per sessione, eventi validati contro stanza, enigmi e oggetti; il capo ha allineato i nomi dei campi di paste a quelli inviati davvero dal client (tipo-text)
File: server/src/telemetry, server/prisma/seed-demo.ts

## 2026-12-17 18:49 - be-core
B23: limiti per azienda sulle rotte candidati, tetto di 1000 candidati, chiusura delle sessioni scadute in blocco, token malformati scartati senza query, niente condizioni di corsa su risposte e aiuti (update condizionale); 75 test verdi
File: server/src/routes, server/src/services

## 2026-12-17 19:15 - be-dashboard
B18: nuovo stile scuro e minimale ispirato a micro1 (font Outfit in locale, accento indaco, navigazione a pillola), pagina pubblica di presentazione con mockup 3D in HTML/SVG, accesso ridisegnato; B19 pagina Report con esportazione CSV (protetta dalla CSV injection) collegata al menu; corretto il punto forte 'senza aiuti' mostrato anche a chi non ha risolto nulla
File: web/src/company

## 2026-12-17 19:25 - capo-backend
Sito diviso in 4 parti (pubblica, aziende, portale candidato, amministrazione): nuove tabelle CandidateAccount, Admin, Review e Candidate.accountId; token con ruolo; modulo email; specifica docs/api-sito.md (API usate solo dal sito, il contratto col frontend non cambia); nuovi dati proposti in docs/dati.md da confermare col frontend; router di primo livello
File: server/prisma/schema.prisma, server/src/auth/plugin.ts, server/src/auth/routes.ts, server/src/mail/mailer.ts, server/.env.example, docs/api-sito.md, docs/dati.md, web/src/company/routes.tsx

## 2026-12-17 19:26 - be-auth
B24: account candidato (registrazione, accesso, verifica email con codice monouso a 48 ore, cancellazione) e accesso amministratore; amministratori creati solo da script; limiti dedicati; 23 test
File: server/src/auth, server/src/middleware/rate-limit.ts, server/prisma/create-admin.ts, server/package.json, server/start.sh

## 2026-12-17 19:27 - be-core
B25: portale candidato (inviti per account o email verificata, riscatto col link, recensione dopo una prova conclusa), recensione aziendale, QR code e invio email dell'invito; rotte registrate in app.ts
File: server/src/routes, server/src/app.ts

## 2026-12-17 19:28 - be-dati
B26: statistiche per l'amministratore (panoramica, aziende, recensioni) solo aggregate e senza dati personali dei candidati; 3 aziende demo inventate con candidati e recensioni demo
File: server/src/admin, server/prisma/seed-demo.ts, server/src/app.ts

## 2026-12-17 19:30 - be-dashboard
B28: area amministrazione del servizio (/admin): panoramica con periodo, KPI e andamento, aziende clienti con ricerca e dettaglio senza dati dei candidati, recensioni con riepilogo, Guadagni 'Presto'
File: web/src/company/admin

## 2026-12-17 19:30 - be-dashboard
B27: portale candidato (/candidate): accesso e registrazione facoltativi, inbox degli inviti con riscatto da link o QR, verifica email, recensione del servizio, account con cancellazione; provato dal vivo anche da telefono
File: web/src/company/candidate

## 2026-12-17 19:31 - be-dashboard
B28: rifiniture dell'area amministrazione (logo e badge, autori delle recensioni, grafico a tutta larghezza)
File: web/src/company/admin

## 2026-12-17 19:33 - be-dashboard
B29: homepage con ingressi separati per aziende e candidati, sezione per i candidati, FAQ, pagine pubbliche /privacy e /help; area aziende con QR code e invio email dell'invito, pagina recensione del servizio; pagina Report senza titolo doppio e con date in italiano
File: web/src/company

## 2026-12-17 19:34 - be-scoring
G1: catalogo del gioco versione 2 sul server (5 stanze, pool di enigmi, 15 linguaggi, soluzioni e aiuti solo qui), correzione del codice libero con indentazione Python, punteggio sugli enigmi estratti; 98 test
File: server/src/rooms, server/src/scoring

## 2026-12-17 19:34 - be-dashboard
B30: card dell'invito con QR e invio email nel dettaglio dei candidati non ancora partiti
File: web/src/company

## 2026-12-17 19:39 - be-dashboard
B31: pagine aziende per il gioco a 5 stanze (percorso nelle stanze, enigmi per stanza, livello raggiunto in elenco e confronto, pagina del gioco Sviluppatore con stanze e linguaggi), compatibili con le partite vecchie
File: web/src/company

## 2026-12-17 20:00 - esperto
G2: flusso di gioco v2 sul server (5 stanze con sblocco, enigmi estratti e salvati, linguaggio, pausa con 5 minuti totali, chiusura per tempo per stanza), dettaglio aziende con risultati per stanza, telemetria e statistiche admin a più stanze; partite vecchie dev-1 ancora visibili
File: server

## 2026-12-17 20:00 - capo-backend
Test del server in sequenza (database condiviso); eventi salvati senza errore se lo stesso gruppo arriva due volte insieme; gioco provato dal vivo sul server vero
File: server/vitest.config.ts, server/src/telemetry/ingest.ts

## 2026-12-17 20:45 - be-dashboard
W1: il portale candidato diventa l'area utente per tutti, con la pagina 'La tua azienda' (richiesta, stato, apertura dell'area aziende)
File: web/src/company/candidate

## 2026-12-17 20:45 - be-dashboard
W3: pagina amministrazione 'Richieste aziende' con approva/rifiuta, contatore nel menu e KPI in panoramica
File: web/src/company/admin

## 2026-12-17 20:45 - be-dashboard
W2: homepage sempre visibile anche dopo l'accesso, pulsanti verso area utente e area aziende, accesso aziende senza registrazione (le aziende si registrano dall'area utente), collegamenti al sito e all'area utente dall'area aziende
File: web/src/company

## 2026-12-17 20:47 - be-core
S1: account unico con richiesta azienda approvata dall'amministratore (registrazione diretta delle aziende chiusa), apertura dell'area aziende con l'account utente, email di esito; test adeguati; flusso provato via API
File: server, docs/api-sito.md, docs/dati.md

## 2026-12-17 20:56 - be-dati
A1: l'amministratore vede l'elenco dei candidati di tutte le aziende (filtri per azienda, stato e ricerca, 50 per pagina); ogni azienda continua a vedere solo i propri. Informativa aggiornata (versione 2026-12-17-v2), dati.md e pagina Privacy allineati
File: server/src/admin, server/src/services/consent.ts, docs/dati.md, docs/api-sito.md, web/src/company/PrivacyPage.tsx, web/src/company/landing/LandingPage.tsx

## 2026-12-17 20:56 - be-dashboard
A2: pagina Candidati nell'amministrazione con tutti i candidati di tutte le aziende, filtri e paginazione; dal dettaglio azienda si vedono i suoi candidati
File: web/src/company/admin

## 2026-12-17 21:03 - be-dashboard
K3: piani SkillEscape (Starter, Pro, Enterprise) in un'unica fonte, mostrati in Guadagni (ancora Presto, senza cifre) e nelle Impostazioni dell'area aziende
File: web/src/company/plans.ts, web/src/company/admin/RevenuePage.tsx, web/src/company/SoonPages.tsx

## 2026-12-17 21:04 - be-dashboard
K2: palette blu e azzurra dal logo SkillEscape in area aziende, area utente e amministrazione, logo ufficiale nelle barre e negli accessi, favicon, puntatore normale
File: web/src/company

## 2026-12-17 21:05 - be-dashboard
K1: homepage SkillEscape dal documento aziendale (hero, come funziona per aziende e candidati, vantaggi, prezzi, perché adesso, chi siamo, contatti, footer con ragione sociale); capo: nome nel server, decisione registrata, sottotitolo centrato
File: web/src/company/landing, server/src/mail/mailer.ts, server/.env.example, docs/log/decisioni.md, docs/stato-backend.md

## 2026-12-18 00:11 - capo
stato-backend aggiornato: branding, account unico, admin candidati, gioco v2; aperti hosting, Iubenda, contatti, test concorrenza
File: docs/stato-backend.md

## 2026-12-18 00:19 - be-dashboard
Scelta e visualizzazione del ruolo (sviluppatore/elettricista) nella dashboard
File: web/src/company/DetailPage.tsx, web/src/company/GameDetailPage.tsx, web/src/company/ListPage.tsx, web/src/company/admin/CandidatesPage.tsx, web/src/company/admin/api.ts, web/src/company/api.ts, web/src/company/catalog.ts, web/src/company/format.ts, web/src/company/types.ts

## 2026-12-18 00:19 - be-scoring
Catalogo elettricista sul server (5 stanze, ruoli, estrazione pratica/teorica)
File: server/src/rooms/role-elettricista/rooms.ts, server/src/rooms/types.ts, server/src/rooms/registry.ts, server/src/rooms/catalog.ts, server/src/rooms/catalog.test.ts, server/src/rooms/layout.test.ts

## 2026-12-18 00:24 - be-core
Gioco per ruolo: role sul candidato, play/start/stanze per sviluppatore ed elettricista
File: server/prisma/schema.prisma, server/prisma/seed-demo.ts, server/src/services/game.ts, server/src/services/results.ts, server/src/routes/play.ts, server/src/routes/play.test.ts, server/src/routes/candidates.ts, server/src/routes/portal.ts, server/src/admin/candidates.ts, server/src/admin/stats.ts, web/src/company/invite.ts, web/src/company/InvitePanel.tsx, web/src/company/types.ts

## 2026-12-18 00:36 - be-core
B2: endpoint aziende /api/company/games e /reports (solo dati pubblici, per ruolo) per le pagine Giochi e Report; corretto edge.test.ts (limite login condiviso nel test)
File: server/src/routes/company-games.ts, server/src/routes/company-games.test.ts, server/src/app.ts, server/src/routes/edge.test.ts

## 2026-12-18 00:39 - be-dashboard
B1: /admin bianca, il redirect al login avveniva prima che il router ascoltasse; aggiunto error boundary nelle pagine admin
File: web/src/company/router.tsx, web/src/company/admin/ErrorBoundary.tsx, web/src/company/admin/AdminShell.tsx

## 2026-12-18 00:45 - capo-backend
CLAUDE.md: tolto il piano backend del 18/12, ormai realizzato; agenti be-* passati a haiku con letture a pezzi
File: CLAUDE.md, .claude/agents

## 2026-12-18 00:50 - be-dashboard
B3: pagine Giochi e Report sui dati del server, CSV con ruolo e stanze, rimosso catalog.ts (verificato da be-qa: build, test, browser)
File: web/src/company

## 2026-12-18 01:01 - capo-backend
CLAUDE.md: nuovo piano (Crea account, admin senza caricamento, grafica minimal, mobile, prova da telefono)
File: CLAUDE.md

## 2026-12-18 01:04 - be-dashboard
admin: cambiando scheda o filtro i dati restano visibili (niente riquadri grigi)
File: web/src/company/admin

## 2026-12-18 01:04 - capo-backend
Crea account: scheda attiva segnata (Link ora inoltra aria-current) e messaggio 429 corretto
File: web/src/company/router.tsx, web/src/company/candidate/AuthPage.tsx

## 2026-12-18 01:11 - be-dashboard
accesso: sfondo tramonto in montagna (AuthBackdrop), animazione solo CSS, target da 44 px
File: web/src/company

## 2026-12-18 01:11 - be-dashboard
admin e report: regole per telefono
File: web/src/company/admin/admin.css, web/src/company/reports/reports.css

## 2026-12-18 01:11 - capo-backend
log: token di /play/ e codice di verifica mascherati anche sulle pagine del sito servite dal server; alone dello sfondo corretto
File: server/src/app.ts, web/src/company/AuthBackdrop.tsx

## 2026-12-18 01:15 - capo-backend
prova online dal PC con tunnel Cloudflare su copia del database; stato aggiornato
File: docs/stato-backend.md

## 2026-12-18 01:29 - capo-backend
CLAUDE.md: nuovo piano (caricamento, barra laterale, Impostazioni, roadmap pubblica) con le risposte dell'utente
File: CLAUDE.md

## 2026-12-18 01:36 - be-auth
Impostazioni: PATCH /api/auth/me (nome) e POST /api/auth/password, con test
File: server/src/auth/routes.ts, server/src/middleware/rate-limit.ts, server/src/auth/settings.test.ts, docs/api-sito.md

## 2026-12-18 01:37 - be-dashboard
Loader in stile al posto di Caricamento... e Skeleton in company/
File: web/src/company/ui.tsx, web/src/company/company.css

## 2026-12-18 01:40 - be-dashboard
Roadmap pubblica /roadmap con link nella barra del sito
File: web/src/company/landing/RoadmapPage.tsx, web/src/company/landing/parts.tsx, web/src/company/routes.tsx

## 2026-12-18 01:40 - capo-backend
Loader separato in Loader.tsx e usato anche in App.tsx e CandidateFlow.tsx (righe del frontend)
File: web/src/company/Loader.tsx, web/src/App.tsx, web/src/candidate/CandidateFlow.tsx

## 2026-12-18 01:44 - be-dashboard
Pagina Impostazioni vera: nome, password, piano; tolto Presto
File: web/src/company/SettingsPage.tsx, web/src/company/api.ts, web/src/company/nav.ts

## 2026-12-18 01:44 - capo-backend
Barra laterale: si chiude anche su desktop; su telefono con Esc, tocco fuori, voce
File: web/src/company/useSideNav.ts, web/src/company/Shell.tsx, web/src/company/admin/AdminShell.tsx, web/src/company/company.css

## 2026-12-18 01:50 - capo-backend
Impostazioni a 390 px: titolo non spezzato; verifica Q1 e stato
File: web/src/company/company.css, docs/stato-backend.md

## 2026-12-18 02:02 - be-dashboard
Nuovo layout del sito pubblico (menu a tutto schermo, hero al tramonto, vetrina inclinata)
File: web/src/company/landing

## 2026-12-18 02:05 - capo-backend
pagina bianca dopo la ricompilazione: static senza wildcard false; server pubblico riavviato
File: server/src/app.ts

## 2026-12-18 02:12 - be-dashboard
stesso stile della home in tutte le pagine senza accesso
File: web/src/company

## 2026-12-18 02:24 - capo-backend
CLAUDE.md: stato e nuovo piano (home, roadmap, Crea account, grafica uguale ovunque)
File: CLAUDE.md

## 2026-12-18 02:35 - be-dashboard (haiku)
schede: tolta la barra di scorrimento verticale in Crea account
File: web/src/company/company.css

## 2026-12-18 02:35 - be-dashboard (opus)
home: roadmap con linea di avanzamento al posto di Perche adesso, sfondo lungo tutta la pagina
File: web/src/company/landing

## 2026-12-18 02:39 - be-dashboard (opus)
stessa grafica della home in dashboard e admin; corretta la stampa bianca del dettaglio e le schede spezzate su telefono
File: web/src/company/company.css, web/src/company/reports/reports.css

## 2026-12-18 02:49 - be-auth (sonnet)
login unico POST /api/login con test
File: server/src/auth/login-routes.ts, server/src/app.ts, server/src/middleware/rate-limit.ts, docs/api-sito.md

## 2026-12-18 02:49 - be-dashboard (sonnet)
pagina di accesso unica /login e reindirizzamento per ruolo
File: web/src/company

## 2026-12-18 03:02 - capo-backend
Piano 2 diviso per priorità, difficoltà e modello (Opus/Sonnet/Haiku)
File: CLAUDE.md

## 2026-12-18 03:11 - esperto
Fase 0: unione origin/frontend in backend, conflitti in CLAUDE.md e decisioni.md tenuti entrambi; test server 283/283, web 184/184, lint e build ok
File: CLAUDE.md, docs/log/decisioni.md

## 2026-12-18 03:24 - be-auth
T2: tolti i 3 vecchi login (auth, candidate, admin), resta /api/login con 5 tentativi/min per email
File: server/src/auth, server/src/middleware/rate-limit.ts, docs/api-sito.md

## 2026-12-18 03:24 - be-dashboard
T3: ?next= solo interno e permesso, redirect con replace, 401 una volta sola, pannello 'Accedi con un altro account'
File: web/src/company/access.ts, web/src/company/candidate/AuthPage.tsx, web/src/company/routes.tsx

## 2026-12-18 04:36 - be-qa
Caccia ai bug: 8 sul server, 4 sul sito
File: server/src

## 2026-12-18 04:36 - be-core
Corretti tempo residuo, 500 su doppi invii/account cancellato, richieste duplicate, consenso, invito scaduto, limiti
File: server/src, docs/api-sito.md

## 2026-12-18 04:36 - be-dashboard
Corretti ciclo su indirizzo sconosciuto, filtro Azienda in admin, Indietro dopo login, barra a 390 px
File: web/src/company

## 2026-12-18 05:37 - capo-backend
Server online in rete locale sulla 3100 (web/dist + public.db); ripiego UUID per il gioco da telefono su http
File: web/src/game/telemetry/core.ts, docs/stato-backend.md

## 2026-12-18 05:42 - capo-backend
Home: tolto 'gratis per studenti e lavoratori esterni', resta gratis solo per i candidati
File: web/src/company/landing/LandingPage.tsx

## 2026-12-18 05:44 - capo-backend
Home: tolto il riquadro 'Per i candidati è gratis' dalla sezione Prezzi
File: web/src/company/landing/LandingPage.tsx, web/src/company/landing/landing.css

## 2026-12-18 05:46 - capo-backend
Roadmap: 4 tappe datate (finanziamento Invitalia e S.r.l., MVP, lancio, aziende pilota e break-even), linea a 4 colonne
File: web/src/company/landing/RoadmapPage.tsx, web/src/company/landing/LandingPage.tsx, web/src/company/landing/landing.css

## 2026-12-18 06:09 - be-core
POST /api/demo: partita di prova senza invito per i due giochi, limiti per IP e tetto 500
File: server/src/routes/demo.ts, server/src/routes/demo.test.ts, server/src/app.ts, server/src/config.ts, server/src/middleware/rate-limit.ts, server/.env.example

## 2026-12-18 06:09 - capo-backend
Pagina /demo con i due giochi e link da home, menu e footer; unione di origin/frontend
File: web/src/company/landing/DemoPage.tsx, web/src/company/routes.tsx, web/src/company/landing/parts.tsx, web/src/company/landing/LandingPage.tsx, web/src/company/landing/landing.css, docs/stato-backend.md

## 2026-12-18 06:19 - capo-backend
Demo: il gioco si presenta come offerto da SkillEscape; negli inviti veri resta il nome dell'azienda che invita
File: server/src/routes/play.ts, server/src/routes/demo.ts, server/src/routes/demo.test.ts

## 2026-12-18 06:29 - capo-backend
Link d'invito ridato all'azienda finché il candidato non inizia (elenco e dettaglio), copia con ripiego su http
File: server/src/routes/candidates.ts, server/src/routes/invite-link.test.ts, web/src/company/ListPage.tsx, web/src/company/InviteCard.tsx, web/src/company/InvitePanel.tsx, web/src/company/DetailPage.tsx, web/src/company/types.ts, web/src/company/company.css

## 2026-12-18 06:29 - capo-backend
Logo SkillEscape nella barra in alto del gioco, link al sito (conferma durante la prova)
File: web/src/candidate/Steps.tsx, docs/stato-backend.md

## 2026-12-18 06:42 - capo-backend
netlify.toml: build da web/ (alla radice manca package.json), Node 22, ritorno a index.html per le pagine; /api da collegare al server pubblico
File: netlify.toml

## 2026-12-18 07:07 - NF-1
Sito e server su Netlify: funzioni in server/functions (api con app.inject, retention giornaliera), build server/netlify-build.sh con schema Postgres generato per Netlify DB; query di portal.ts con "accountId" tra virgolette (Postgres).
File: netlify.toml, server/netlify-build.sh, server/scripts/pg-schema.mjs, server/functions/api.mts, server/functions/retention.mts, server/src/routes/portal.ts, server/tsconfig.json, .gitignore, docs/deploy-netlify.md

## 2026-12-18 07:09 - capo-backend
Demo: l'azienda che ospita le partite si crea da sola se manca (il deploy Netlify la cancella)
File: server/src/routes/demo.ts, server/src/routes/demo.test.ts, docs/deploy-netlify.md

## 2026-12-18 07:21 - be-auth
Limiti di tentativi nel database (RateLimitHit, chiavi in hash), condivisi tra istanze; test azzerano i contatori
File: server/prisma/schema.prisma, server/src/middleware/rate-limit-store.ts, server/src/middleware/rate-limit.ts, server/src/middleware/rate-limit-store.test.ts, server/src/test-setup.ts, server/vitest.config.ts

## 2026-12-18 07:21 - capo-backend
Railway: WEB_URL dal dominio Railway se manca, guida aggiornata (branch backend, admin, RAILWAY_RUN_UID)
File: server/src/config.ts, docs/deploy.md

## 2026-12-18 08:17 - capo-backend
Server pubblico tramite tunnel Cloudflare temporaneo sulla 3100 (build web, db push su public.db, JWT_SECRET nuovo): richiesta dell'utente, Railway richiede il suo account
File: docs/stato-backend.md

## 2026-12-22 23:38 - capo-backend
Agentic Web: preparati i task backend da delegare (strumento Agent non disponibile), nessun codice scritto
File: docs/stato-backend.md

## 2026-12-22 23:42 - be-core
T1 guida agentica: file pubblici (manifest, rete, links.json), CORS aperto per file e MCP, CSP connect-src https:, percorsi Netlify; test 17/17
File: server/src/agentic/public.ts, server/src/agentic/public.test.ts, server/src/app.ts, server/src/middleware/security.test.ts, server/.env.example, server/functions/api.mts

## 2026-12-22 23:42 - be-scoring
T2: catalogo stanze come MCP pubblico in sola lettura (list_roles, list_rooms), senza domande, soluzioni, aiuti o stanze aziendali
File: server/src/agentic/mcp.ts, server/src/agentic/mcp.test.ts

## 2026-12-22 23:43 - be-core
T3 Agentic Web: router del modello del sito (limiti, budget, modo finto, streaming) e proxy BYOK, senza inoltrare header in arrivo
File: server/src/agentic/llm.ts, server/src/agentic/byok.ts, server/src/agentic/upstream.ts, server/src/agentic/llm.test.ts, server/src/agentic/byok.test.ts, docs/stato-backend.md

## 2026-12-23 09:34 - cervello
Istruzioni della guida: regola per create_game (usarla solo se offerta e richiesta, con le stanze di room_catalog; il sito chiede conferma, poi riferire esito o annullamento).
File: server/src/agentic/public.ts

## 2026-12-23 18:48 - cervello con Ruflo
Sicurezza del server: 10 correzioni con test (registrazioni per IP, demo, sessioni chiuse al cambio password, email senza nomi, eliminazione account, log senza destinatari).
File: server/src/auth, server/src/middleware, server/src/routes, docs/dati.md

## 2026-12-23 18:48 - cervello con Ruflo
Area aziende: 15 punti della revisione, inviti a più candidati, link nascosto per gli inviti scaduti. Pezzi a metà di impianti e Crea stanza portati a zero errori e tenuti fuori dalle partite.
File: web/src/company, server/src/rooms

## 2026-12-23 19:16 - cervello
Crea stanza: sei modelli pronti, duplica, annulla e ripeti, copia attività, incolla elenco, collaudo e durata stimata.
File: server/src/rooms/custom/templates.ts, web/src/company/room-editor, web/src/company/RoomsPage.tsx

## 2026-12-23 19:37 - cervello
L'amministratore può chiudere e riaprire un'azienda; menu admin in tre gruppi; area utente con Inviti e Account.
File: server/src/admin, server/src/auth, web/src/company/admin, web/src/company/candidate

## 2026-12-23 19:40 - cervello
Impianti: enigmi, pareti e attività per le aziende pronti sul server, spenti con NETWORK_ENABLED.
File: server/src/rooms/network, server/src/rooms/custom

## 2026-12-23 23:59 - cervello
Gioco per idraulici sul server, non disponibile finché un idraulico non lo rilegge.
File: server/src/rooms/role-idraulico, server/src/rooms/registry.ts

## 2026-12-24 10:53 - cervello
Informativa e consenso (versione 2026-12-24-v4) dicono che l'azienda vede anche la cronologia della partita; pagina privacy con destinatari, provenienza e diritti; link all'informativa nell'email d'invito.
File: server/src/agentic/public.ts, server/src/routes/bugfix.test.ts, server/src/routes/candidates.ts, server/src/services/consent.ts, server/src/telemetry/telemetry.test.ts, web/src/candidate/ConsentScreen.tsx, web/src/company/PrivacyPage.tsx, web/src/company/landing/faq.ts, web/src/company/publicTexts.ts, web/src/services/mock/mockApi.ts

## 2026-12-24 11:02 - cervello
Impianti in tutta la stanza: posti dei componenti su pareti e soffitto in el-apprendista, tempo in più per camminare. Ancora spenti.
File: server/src/rooms, web/src/types/api.ts

## 2026-12-24 11:47 - cervello
Gioco Sistemista di rete sul server: simulatore con ping, 5 stanze, 10 reti da costruire da zero, demo; spento. I test si fermano se puntano a un database vero.
File: server/src/rooms, server/src/test-setup.ts

## 2026-12-24 12:11 - cervello
Home in inglese: tradotto anche il report di esempio (percorso, punteggio, domande).
File: web/src/company/landing, web/src/company/DetailExtras.tsx

## 2026-12-24 12:22 - cervello
Demo pubblica anche in inglese sul server: enigmi, aiuti, informativa. Solo nelle partite di prova; nessuna lingua inviata al server.
File: server/src/rooms/demo/en.ts, server/src/routes/play.ts, server/src/services/consent.ts

## 2026-12-24 12:28 - cervello
Punteggio sul totale di tutte le stanze del gioco, anche mai aperte: chi esce prima non arriva più al 100%. Nuovo stato 'interrotta' in elenco, confronto, report, panoramica, CSV e admin.
File: server/src/services/results.ts, server/src/routes, web/src/company

## 2026-12-24 12:38 - cervello
Admin: numeri senza la demo pubblica, prove interrotte a parte, elenco degli enigmi da rivedere da 5 partite in su.
File: server/src/admin, web/src/company/admin

## 2026-12-24 12:41 - cervello
Report per le aziende: stanze risolte al posto del livello, nessun codice interno, competenze con il numero di enigmi su cui si basano, posizione solo da 3 candidati, motivo quando la prova si è chiusa fuori dallo schermo intero.
File: web/src/company, server/src/telemetry/stats.ts

## 2026-12-24 13:52 - cervello
Molti candidati insieme: con SQLite una connessione sola, prima metà degli avvii contemporanei falliva dopo 5 secondi (misurato con 8; ora 25 senza errori).
File: server/src/db/client.ts

## 2026-12-24 13:52 - cervello
Abbonamenti: piani con limiti applicati dal server, consumo in Impostazioni, piano, rinnovo, IA e storico nell'admin, pagina Guadagni. Nessun pagamento online. Il database va aggiornato (solo aggiunte).
File: server/src/services/plans.ts, server/prisma/schema.prisma, web/src/company

## 2026-12-24 14:14 - cervello
Elettricista: impianti da montare prima di collegare, con pezzi che non servono. Due prove nella prima stanza. Spento finché il 3D non lo gestisce.
File: server/src/rooms

## 2026-12-24 17:14 - cervello
La nostra IA per le aziende: stanze con il modello del sito entro il limite del piano, creazioni restituite se il modello non risponde. Admin, IA e API: stato, prova della connessione, interruttori con storico, consumo di oggi. Schema del database: solo aggiunte.
File: server/src/routes/company-ai.ts, server/src/services/ai-creations.ts, server/src/admin/ai.ts, web/src/company/admin/AiPage.tsx

## 2026-12-24 17:33 - cervello
Invito con durata e stanze, risposta pronta da mandare al candidato (mai il punteggio, niente si spedisce da solo), scheda del colloquio con segni da ascoltare.
File: web/src/company, server/src/routes

## 2026-12-24 23:36 - esperto
Versione 4: decisione, richieste del candidato, registro accessi, tempo in più, informativa v5
File: server/prisma/schema.prisma, server/src/routes/candidates.ts, server/src/services/requests.ts, server/src/services/access-log.ts

## 2026-12-24 23:46 - be-scoring
Gioco Project manager, spento finché non lo rilegge una persona del mestiere
File: server/src/rooms/role-project-manager, server/src/rooms/registry.ts, web/src/company/interview.ts

## 2026-12-24 23:46 - be-dashboard
Pagine v4: decisione, richieste del candidato, registro degli accessi, tempo in più
File: web/src/company/DecisionPanel.tsx, web/src/company/ExtraTime.tsx, web/src/company/candidate/DataRequests.tsx, web/src/candidate/EndScreen.tsx

## 2026-12-24 23:49 - be-auth, be-core
Server: posizioni, team dell'azienda con permessi, report di fine demo, numeri per stanza
File: server/src/auth/permissions.ts, server/src/routes/team.ts, server/src/routes/positions.ts, server/src/services/detail.ts

## 2026-12-24 23:59 - cervello
Server provato su Postgres: corretti rinnovo insieme all'avvio, doppia cancellazione e ricerca con le maiuscole; controllo automatico anche su Postgres
File: server/src/routes/candidates.ts, server/src/db/client.ts, server/src/admin/candidates.ts, server/src/admin/stats.ts, .github/workflows/controlli.yml

## 2026-12-25 00:02 - be-core, be-scoring
Giochi completi in inglese per elettricista, sviluppatore e sistemista; spenti finché i termini non sono riletti (ENGLISH_GAMES)
File: server/src/rooms/demo/en.ts, server/src/rooms/role-elettricista/en.ts, server/src/rooms/role-dev/en.ts, server/src/rooms/role-sistemista/en.ts, server/src/routes/play.ts, web/src/candidate/CandidateFlow.tsx

## 2026-12-25 00:05 - be-dashboard
Pagine Posizioni e Team, permessi per ruolo, invito al team, numeri per stanza nei report; elenco che si aggiorna tornando sulla scheda; consiglio oltre 30 minuti
File: web/src/company/PositionsPage.tsx, web/src/company/TeamPage.tsx, web/src/company/candidate/TeamInvitePage.tsx, web/src/company/ListPage.tsx, web/src/company/GameEditorPage.tsx

## 2026-12-25 09:31 - cervello, revisore
Revisione del server: cancellazione dei dati sempre possibile (invito scaduto, azienda chiusa), richieste viste dall'amministratore, tempo mediano solo da 5 tempi, 404 per candidati di altri, niente 500 con cancellazioni insieme
File: server/src/routes/play.ts, server/src/routes/candidates.ts, server/src/admin/candidates.ts, web/src/company/admin/CandidatesPage.tsx, web/src/candidate/CandidateFlow.tsx

## 2026-12-25 11:47 - cervello
Minuti detti dal sito e dalla guida uguali a quelli delle stanze anche con NETWORK_ENABLED=1: 60 il gioco, 18 la demo (T07)
File: server/src/agentic/public.ts, server/src/agentic/mcp.ts, web/src/company/landing/texts.ts

## 2026-12-25 16:31 - cervello
Email spente: i messaggi non spediti (conferma account, password, inviti, esiti) vanno tra le Richieste dell'amministratore, cifrati e per 7 giorni. Richiesta dell'utente.
File: server/src/mail/pending.ts, server/src/admin/company-requests.ts, web/src/company/admin/PendingMail.tsx
