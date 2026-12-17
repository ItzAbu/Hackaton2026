# Stato team backend

## Fatto
- Contratto MVP (`docs/api-contract.md`, `docs/room-schema.md`) confermato e su main.
- server/: Fastify 5, Prisma 6 (SQLite), zod, vitest. Avvio: `cd server`, `npm install`, copiare `.env.example` in `.env`, `npx prisma db push`, `npm run db:seed`, `npm run dev` (porta 3000).
- Database: aziende, candidati (nome ed email separati), sessioni pseudonime, stato enigmi, risposte senza contenuto, eventi.
- Accesso aziende: register, login, me (JWT 12 ore), rate limit senza IP.
- Stanza `dev-1` con 5 enigmi, soluzioni e punteggio solo sul server.
- Eventi in batch e dettaglio candidato (punteggio, enigmi, metriche, timeline aggregata con risposte e aiuti dal server); dopo la cancellazione il link risponde 410.
- Flusso candidato: play, consent, start (con ripresa), stanza, answers, hint, finish. Tempo limite controllato dal server.
- Aziende: crea, elenca, cancella candidati.
- Pagina admin in web/src/company/ (`/company`, `/company/login`, `/company/candidates/:id`), caricata da App.tsx: accesso, elenco e creazione inviti, dettaglio con grafici SVG di tempi e tentativi, metriche, timeline, cancellazione.
- Telemetria: validazione degli eventi di docs/dati.md, statistiche per enigma, metriche, timeline aggregata, cancellazione automatica a 180 giorni.
- Area aziende da prodotto: menu laterale, panoramica con indicatori e grafici, elenco con ricerca e filtri, dettaglio a schede stampabile, catalogo giochi, pagine "Presto disponibile" (crea/modifica gioco, posizioni, report, team, impostazioni), privacy e aiuto. Nome provvisorio "Escape Hiring" in web/src/company/brand.ts.
- Dati demo INVENTATI per la presentazione: da server/ `npx tsx prisma/seed-demo.ts` (8 candidati di Demo Srl con email .test).
- Dati demo: `npm run db:seed` crea "Demo Srl" (demo@example.com) e un candidato con link d'invito stampato a console.

## In corso
- Test aggiuntivi in coda GPT (G01, G02).
- Prova a mano nel browser della pagina admin (non ancora vista nel browser: verificati tsc, lint, build e risposte HTTP).
- Lista completa delle cose da fare per i due team: `docs/todo.md`.

## Richieste all'altro team
- **Nuova TODO in `docs/todo.md`**, sezione Frontend: proposte per rendere più curata l'esperienza del candidato (passi, HUD, pannelli enigmi, schermata finale, pagina iniziale con link a `/company/login`, pagine di errore). Spuntate voi le vostre voci.
- **Lint:** `npm run lint` in web/ dà 8 errori, tutti fuori da web/src/company (GameScreen, CameraRig, RoomScene, PuzzlePanel, telemetry/index). Type-check e build passano.
- Prop della stanza: ora usiamo `server-rack`. `rotationY` e `label` facoltativi: d'accordo, li aggiungeremo al catalogo.
- Il server gira su `http://localhost:3000`; CORS accetta `http://localhost:5173`. Proxy Vite consigliato: `/api` → `http://localhost:3000`.
- Le risposte del candidato non contengono mai soluzioni, aiuti non richiesti o punteggio: il riepilogo finale ha solo enigmi risolti e messaggio.
- Eventi: al massimo 100 per chiamata e 2 chiamate al secondo per token; vanno inviati solo dopo `start`, con `t` in ms dall'avvio.
