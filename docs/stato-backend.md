# Stato team backend

## Punto 1 del piano (23/12): sicurezza, area aziende, percorso candidato
- Server: limite di 20 registrazioni all'ora per IP; il cambio e il recupero della password chiudono le altre sessioni (impronta della password nel token); niente nomi scelti da estranei nelle email; chi gestisce un'azienda non può eliminare l'account; niente link per gli inviti scaduti.
- Area aziende: inviti a più candidati insieme (BulkInvite.tsx), filtri nell'indirizzo, avviso prima di perdere modifiche, partite interrotte, schede da telefono, pagine caricate solo quando servono (CompanyPages.tsx).
- Dietro un proxy o un tunnel serve `TRUST_PROXY=loopback`: senza, tutti i visitatori contano come un solo IP nei limiti.
- A metà, scritti ma non raggiungibili dagli utenti: impianti (rooms/network/, puzzles/network/), gioco idraulico (role-idraulico/, fuori da registry.ts), annulla, copia, incolla e collaudo in room-editor/.
- Test: server 888/888, web 493/493, tipi e lint a zero.

## Agentic Web (22/12): task pronti da delegare, nessun codice ancora scritto
capo-backend non ha lo strumento Agent. Contratto: docs/agentic-web.md (fonte di verità, ogni operatore lo legge tutto, con CLAUDE.md e "Guida agentica" di docs/dati.md).

Regole per tutti i brief:
- Ponytail: leggere /home/user/DietrichGebert/ponytail/AGENTS.md. Soluzione più piccola completa, niente dipendenze nuove, scorciatoie con commento `shortcut:`.
- Solo i file del proprio task. Niente commit né push. Mai nei log corpi delle richieste o header Authorization. Chi si blocca risponde BLOCCATO.
- Test (database temporaneo già in server/.env): `cd server && set -a && . ./.env && set +a && npx vitest run <propri file>`, poi `npm run typecheck`.
- A fine task: `node tools/log.mjs backend "nome-agente" "cosa e perché" file...`.
- Formati di riferimento: /home/user/cognizant-ai-lab/nsdeploy/tests/bundle/golden/static_basic/golden_basic/. Specifica: /tmp/claude-0/s/408107075957/scratchpad/spec/mvp_spec.md.

Ordine: ondata 1 = T1 e T4 insieme; ondata 2 = T2 e T3 (dopo T1); infine T5.
Aggiornamento del cervello (23/12): `config.agentic`, i quattro plugin vuoti in server/src/agentic/ e la loro registrazione in app.ts sono già fatti, così T1, T2 e T3 lavorano in parallelo (database di test separati in /tmp/claude-0/s/408107075957/scratchpad/db/). netlify.toml con la nuova CSP: fatto.

- [x] **T1 basi e file pubblici** (be-core, sonnet). File: server/src/config.ts, server/.env.example, server/src/app.ts, server/src/agentic/public.ts + public.test.ts, server/src/middleware/security.test.ts, server/functions/api.mts.
  - Fatto (22/12): file pubblici in agentic/public.ts, CORS `*` per loro e MCP (delegator in app.ts), CSP connect-src, path della funzione Netlify; public.test.ts + security.test.ts 17/17, typecheck ok.
  - `config.agentic` con le variabili `AGENTIC_*` del contratto, tutte facoltative (stringa vuota = assente), più `timeoutMs: 60_000` (non da env, i test lo cambiano). Nessun fornitore predefinito per il router del sito.
  - `AGENTIC_BYOK_ROUTERS` predefinito: i cinque del contratto più Mozilla Otari (sponsor, compatibile OpenAI) `https://api.otari.ai/api/v1` e `https://eu.api.otari.ai/api/v1`.
  - .env.example: commento che per il router predefinito si può usare Otari, es. `AGENTIC_LLM_BASE_URL=https://eu.api.otari.ai/api/v1` con la chiave Otari in `AGENTIC_LLM_API_KEY` (scelta dell'utente, non un valore predefinito).
  - `publicAgenticRoutes`: agent-manifest.json, links.json, agents/skillescape_guide.network.json con ORIGIN = config.webUrl, header del contratto. CORP: `reply.header` deve vincere su quello di helmet (verificarlo nel test). Enum dei ruoli da `Object.keys(ROLES).filter(isRoleId)`. Istruzioni di `guide` e `room_catalog` in inglese, complete (vedi contratto).
  - Creare anche agentic/mcp.ts (`mcpRoutes`), llm.ts (`llmRoutes`), byok.ts (`byokRoutes`) come plugin vuoti e registrarli in app.ts con prefisso `/api/agentic`; i file pubblici prima di fastifyStatic.
  - CORS: `delegator` di @fastify/cors (11.4.3). `*` anche in preflight per i tre file (GET, HEAD, OPTIONS) e per /api/agentic/mcp (POST, OPTIONS; Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id), senza credenziali; il resto resta `config.webUrl`.
  - CSP `connect-src 'self' https:`, fuori produzione anche `http://localhost:*` e `http://127.0.0.1:*`. Nel test di netlify.toml costruire un'app con `config.isProduction = true` (poi ripristinare) e confrontare senza aggiungere HSTS a mano. Fallisce finché il cervello non cambia netlify.toml.
  - functions/api.mts: `path: ["/api/*", "/agent-manifest.json", "/links.json", "/agents/*"]`.
  - Verifica: GET, HEAD, OPTIONS e header dei tre file; CORS invariato su /api/health; links.json con e senza peer; deny_origins.
- [x] **T2 MCP** (be-scoring, sonnet). Fatto: agentic/mcp.ts (POST /api/agentic/mcp, list_roles e list_rooms, 60/min per IP); 7/7 test in mcp.test.ts. File: server/src/agentic/mcp.ts + mcp.test.ts.
  - Contratto, sezione MCP. `ipLimit(60, 60_000)` (middleware/rate-limit.ts). Parser JSON proprio del plugin per rispondere -32700; GET = 405; notifications/initialized = 202 senza corpo.
  - Riusare `roomView` (routes/company-games.ts), `roleRoomIds`, `ROLES`, `isRoleId`, `getRoom`, `roomSummaryBase` (rooms/catalog.ts). Solo ruoli disponibili e stanze standard. `level` da roomSummaryBase, `practical` = almeno una vista.
  - Verifica: initialize (le due versioni e una ignota), tools/list, tools/call, max_level, -32601/-32602/-32700, preflight, 429; nessun testo di soluzioni o aiuti del catalogo (né domande) nelle risposte per tutti i ruoli.
- [x] **T3 router e BYOK** (be-core, 22/12): llm.ts, byok.ts e upstream.ts (parte comune) con 14 test su fornitore finto e typecheck ok; budget e limiti in memoria. Nessuna prova con un fornitore vero.
  - Contratto, sezioni router e BYOK. zod sul corpo, `bodyLimit: 256 * 1024`, errori con AppError, `ipLimit` (20/min e 200/giorno; BYOK 30/min), budget giornaliero in memoria azzerato a mezzanotte UTC (`shortcut:` per istanza).
  - Configurato = base URL, chiave e modello presenti, oppure base URL `mock`. `fetch` con `redirect: "manual"`, `AbortSignal.timeout(config.agentic.timeoutMs)`, header costruiti da zero (mai copiare quelli in arrivo). Streaming: `Readable.fromWeb`, leggendo `usage` dagli eventi per il budget.
  - BYOK: errori del router come quelli del sito (502 `upstream_error` con il solo stato).
  - Verifica con fornitore finto `node:http` su porta 0: 503, modo finto (chiamata a strumento, risposta finale, stream), modello e max_tokens imposti, 429 budget e per IP, 502 senza corpo del fornitore, 504, streaming; BYOK: router fuori elenco 400, i due router Otari accettati dall'elenco predefinito (senza chiamate vere in rete), Authorization obbligatorio, al fornitore solo la chiave del visitatore e nessun cookie, redirect non seguito.
- [x] **T4 menu aziende** (fatto dal cervello il 23/12: voce "Chiedi alla guida" con `external`, test di web/src/company 64/64). (be-dashboard, haiku). File: web/src/company/nav.ts, Shell.tsx. `NavItem.external?: boolean`; voce `{ to: "/guida", label: "Chiedi alla guida", external: true }` prima di "Aiuto", resa come `<a href>` (pagina intera, non `Link`). Verifica: `cd web && npx tsc --noEmit -p .` e i test di web/src/company.
- [x] **T5 verifica** (fatta dal cervello il 23/12: suite completa del server 855/855, typecheck ok; dopo il modello finto migliorato, test agentici 31/31). (be-qa, sonnet). Suite completa e typecheck in server/ (base: 824/825, fallisce già invite-link.test.ts "40 letture in un minuto..."); controllo che nei log non compaiano corpi o Authorization; aggiornare questa sezione con fatto, come verificare, aperto.

Richieste al cervello:
- netlify.toml, riga CSP (con T1): `Content-Security-Policy = "default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' data: blob:;font-src 'self' data:;connect-src 'self' https:;worker-src 'self' blob:;object-src 'none';base-uri 'self';form-action 'self';frame-ancestors 'none'"`
- Frontend: in web/vite.config.ts inoltrare alla 3000 anche /agent-manifest.json, /links.json, /agents.
- Netlify: la funzione usa `app.inject`, quindi lo streaming SSE arriva tutto insieme alla fine. Accettarlo per la gara o cambiare hosting.
- Contratto, da confermare: con `mock` il manifest dà `model: "mock"`, `available: true`, `mock: true` (i task lo assumono).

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
