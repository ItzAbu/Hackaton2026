# Stato team backend

## Fatto
- Link d'invito di nuovo disponibile (18/12): GET /api/candidates e /api/candidates/:id danno `inviteUrl` finché il candidato non ha iniziato (poi null). Pulsante "Copia link" nell'elenco e link con copia nel dettaglio; copia con ripiego per http.
- Demo pubblica (18/12): pagina /demo (link nella home, nel menu e nel footer) con i due giochi. POST /api/demo {role} crea un candidato di prova dell'azienda DEMO_COMPANY_EMAIL (default demo@example.com) e apre /play/<token> sul server vero. Limiti: 10 all'ora per IP (solo in memoria), massimo 500 demo. Unito origin/frontend (cb496b6) senza conflitti. Test server 300/300, web 184/184.
- Server in rete locale (18/12): build del web servito dal server sulla porta 3100, raggiungibile da http://<IP del PC>:3100 nella stessa Wi-Fi (database server/prisma/public.db, JWT_SECRET nuovo a ogni avvio). Niente tunnel: da telefono niente https.
- Crea account: la scheda attiva ora è segnata. Admin: cambiando scheda o filtro i dati restano visibili. Pagine di accesso con sfondo "tramonto in montagna". Regole per telefono su aree aziende, admin e report (18/12; prova visiva a 360 px fatta solo sulle pagine di accesso).
- Prova online dal PC (18/12, riaccesa su richiesta): build del web servito dal server (porta 3100, NODE_ENV=production) dietro un tunnel Cloudflare temporaneo (cloudflared senza account), database server/prisma/public.db aggiornato con db push, JWT_SECRET nuovo. L'indirizzo cambia a ogni riavvio; funziona solo col PC acceso. Per un indirizzo fisso: Railway (docs/deploy.md), serve l'account.
- Pagina bianca di /admin corretta (18/12): il redirect al login partiva prima che il router ascoltasse; in più error boundary nelle pagine admin.
- Pagine Giochi e Report (18/12) su /api/company/games e /api/company/reports (per gioco, senza soluzioni), CSV con ruolo e risultati per stanza. Da provare a mano: filtri, confronto e CSV nei Report.
- Gioco ELETTRICISTA sul server (18/12): catalogo con soluzioni in server/src/rooms/role-elettricista/ (5 stanze el-*, 47 prove, almeno 1 pratica e 1 teorica per stanza), `Candidate.role` (sviluppatore | elettricista), partita, tempi e sblocco per ruolo, GET /play con `role`, `start` senza linguaggio per l'elettricista, `data.view` al client. Dashboard: scelta del gioco all'invito, colonna e filtro "Gioco", catalogo. Dopo il pull: `npx prisma db push`.
- Identità SkillEscape (17/12): logo ufficiale in tutte le aree e come favicon, palette blu/azzurra, homepage dal documento aziendale (prezzi, team, vantaggi, dati di mercato, FAQ, footer con ragione sociale), piani Starter/Pro/Enterprise in Impostazioni e Guadagni (pagamenti non attivi), puntatore del mouse normale nel sito. Eccezione al logo raster registrata in docs/log/decisioni.md.
- Account unico (17/12): la registrazione diretta delle aziende è chiusa (403). Si crea un account utente, si chiede l'accesso aziendale da /candidate/company e l'amministratore approva o rifiuta in /admin/requests. Il sito principale "/" resta visibile anche da loggati.
- Amministrazione candidati (17/12): /admin/candidates mostra i candidati di tutte le aziende con filtri; ogni azienda continua a vedere solo i propri.
- Gioco versione 2 sul server vero: 5 stanze per ruolo, enigmi estratti dal pool, 15 linguaggi, pausa (5 minuti a partita), sblocco progressivo, risultati per stanza nelle pagine aziende.
- Eventi: inserimento sicuro con invii concorrenti (niente più errore 500 su eventi duplicati).
- Sito in 4 parti (docs/api-sito.md): pubblica "/", aziende "/company", portale candidato "/candidate" (account facoltativo, inbox degli inviti, verifica email, recensione), amministrazione del servizio "/admin" (panoramica, aziende, recensioni, guadagni "Presto"). QR code e invio email degli inviti.
- Sicurezza: revisione completa, correzioni applicate (log senza token, helmet, limiti per email e per azienda, conservazione, tetto eventi, niente condizioni di corsa, container non root).
- Gioco versione 2: contratto aggiornato con le vostre proposte (5 stanze, enigmi a caso, 15 linguaggi, pausa, codice libero, rotationY/label). Catalogo e soluzioni portati sul server (server/src/rooms/role-dev/), partendo dal vostro server finto.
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
- Area aziende da prodotto: menu laterale, panoramica con indicatori e grafici, elenco con ricerca e filtri, dettaglio a schede stampabile, catalogo giochi, pagine "Presto disponibile" (crea/modifica gioco, posizioni, report, team, impostazioni), privacy e aiuto. Nome ufficiale "SkillEscape" (SkillEscape S.r.l.) e logo in web/src/company/brand.ts e brand/.
- Dati demo INVENTATI per la presentazione: da server/ `npx tsx prisma/seed-demo.ts` (8 candidati di Demo Srl con email .test).
- Dati demo: `npm run db:seed` crea "Demo Srl" (demo@example.com) e un candidato con link d'invito stampato a console.
- 18/12: caricamenti con il nuovo Loader; barra laterale richiudibile (desktop e telefono, aziende e admin); Impostazioni vere (nome, password: PATCH /api/auth/me e POST /api/auth/password, in docs/api-sito.md); roadmap pubblica /roadmap. Test: server 264/264, web 99/99, controllo nel browser a 1280 e 390 px.

- 18/12: home senza "Perché adesso", con roadmap e sfondo su tutta la pagina; schede senza barra di scorrimento; dashboard e admin con la grafica della home; stampa del dettaglio candidato non più bianca. tsc, lint, test e build web ok.

- 18/12: accesso unico /login (POST /api/login) per candidati, aziende e admin; i vecchi indirizzi reindirizzano. Tunnel Cloudflare spento.

- 18/12 notte: unito origin/frontend in backend (elettricista, telefono, VR). Login: tolti POST /api/auth/login, /api/candidate/login, /api/admin/login (ora 404), resta /api/login con 5 tentativi al minuto per email; dopo l'accesso si torna alla pagina chiesta (?next= solo interno), area di un altro ruolo con "Accedi con un altro account", token scaduto torna al login una volta sola. Test server 285/285, web 186/186.

- 18/12 notte (debug): corretti 8 bug del server (tempo residuo della stanza, errori 500, richieste azienda duplicate, consenso, invito scaduto, limiti di richieste) e 4 del sito (ciclo su indirizzo sconosciuto, filtro Azienda in admin, Indietro dopo il login, barra a 390 px). Test server 296/296, web 186/186.

## In corso
- 18/12: nuovo layout del sito pubblico, esteso a tutte le pagine senza accesso (privacy, aiuto, roadmap, accessi e registrazione). Niente più pagina bianca dopo una ricompilazione (server/src/app.ts).
- Nessun lavoro aperto nel codice. Da decidere o completare:
  - Hosting pubblico (Render + Neon oppure tunnel Cloudflare): manca la scelta.
  - Pagine Cookie Policy e Termini di servizio: "Presto", in attesa di Iubenda.
  - Contatti e social reali: non presenti nel documento aziendale, quindi non inseriti.
  - Il test di concorrenza degli eventi (server/src/telemetry/telemetry.test.ts) è scritto ma non ancora eseguito.

## Richieste all'altro team
- **Modifica a file vostro (18/12, richiesta dell'utente):** web/src/candidate/Steps.tsx ha il logo SkillEscape a sinistra della barra dei passi, link a "/" (durante la Prova chiede conferma perché il tempo scorre). Cambiato solo quel componente.
- **Contratto (18/12):** campo nuovo `inviteUrl` (string | null) negli elementi di GET /api/candidates e in `candidate` di GET /api/candidates/:id.
- **Contratto (18/12):** nuovo endpoint pubblico POST /api/demo `{ role? }` → 201 `{ token, role }` (400 ruolo non valido, 503 azienda demo assente, 409 limite, 429 troppe richieste). Da aggiungere insieme a docs/api-contract.md su main.
- **Link di accesso (18/12 notte):** web/src/pages/HomePage.tsx:24 punta a /company/login: cambiatelo in /login (oggi funziona solo grazie al reindirizzamento).
- **Contratto su main:** docs/api-contract.md:45 documenta ancora POST /auth/login, che non esiste più: va sostituito con POST /api/login quando aggiorniamo insieme main.
- **Favicon (18/12):** web/index.html non ha `<link rel="icon">`: il browser chiede /favicon.ico e riceve 404. Si può usare l'icona in web/src/company/brand/skillescape-mark.png (copiata in web/public).
- **Modifica a file vostri (18/12):** in web/src/App.tsx e web/src/candidate/CandidateFlow.tsx i "Caricamento..." usano ora `<Loader variant="screen" />` (web/src/company/Loader.tsx). Cambiate solo quelle righe e l'import.
- **Gioco da telefono su http (18/12, modifica a file vostro):** in web/src/game/telemetry/core.ts `newId()` ora ripiega su `crypto.getRandomValues` quando `randomUUID` manca (http da IP di rete). Cambiata solo quella funzione.
- **Elettricista: proposta ACCETTATA e implementata sul branch backend** come in docs/log/decisioni.md (role in GET /play, start senza language, data.view, prop nuove, `role` in POST /candidates). Da riportare insieme su main in docs/api-contract.md e docs/room-schema.md. Dopo il merge provate `/play/<token>` senza `?mock` con un candidato elettricista creato dalla dashboard. Il test dei layout cantiere-* (server/src/rooms/layout.test.ts) va rilanciato quando i layout sono anche su questo branch.
- **Gioco v2 sul server vero:** appena pubblicato su main, provate il gioco SENZA `?mock` (server su :3000). Il contratto è docs/api-contract.md versione 2, uguale a web/src/types/api.ts; potete togliere i commenti "da allineare quando il backend conferma".
- **Da confermare (docs/dati.md):** la sezione "Dati del sito" (account candidato, recensioni, admin) e "Aggiunte del gioco versione 2" (linguaggio, pause, enigmi estratti). Il codice inviato non viene salvato.
- Il tipo di enigma `priority` è nei vostri tipi ma non nel catalogo: se vi serve, mandateci formato e un esempio.
- Le pagine /candidate, /admin, /privacy e /help sono servite da web/src/company/routes.tsx (nostro): App.tsx non va toccato.
- **Nuova TODO in `docs/todo.md`**, sezione Frontend: proposte per rendere più curata l'esperienza del candidato (passi, HUD, pannelli enigmi, schermata finale, pagina iniziale con link a `/company/login`, pagine di errore). Spuntate voi le vostre voci.
- **Lint:** `npm run lint` in web/ dà 8 errori, tutti fuori da web/src/company (GameScreen, CameraRig, RoomScene, PuzzlePanel, telemetry/index). Type-check e build passano.
- Prop della stanza: ora usiamo `server-rack`. `rotationY` e `label` facoltativi: d'accordo, li aggiungeremo al catalogo.
- Il server gira su `http://localhost:3000`; CORS accetta `http://localhost:5173`. Proxy Vite consigliato: `/api` → `http://localhost:3000`.
- Le risposte del candidato non contengono mai soluzioni, aiuti non richiesti o punteggio: il riepilogo finale ha solo enigmi risolti e messaggio.
- Eventi: al massimo 100 per chiamata e 2 chiamate al secondo per token; vanno inviati solo dopo `start`, con `t` in ms dall'avvio.
