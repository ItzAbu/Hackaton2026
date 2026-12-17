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
