# Progetto hackathon

Piattaforma web con cui le aziende valutano i candidati tramite giochi: per ogni ruolo c'è un'escape room 3D, con stanze di difficoltà crescente. Dettagli in docs/prodotto.md.

Un progetto solo, un branch solo (`main`, che contiene già tutto `frontend` e `backend`): un cervello e quattro team.

| Ruolo | Chi è | Cartelle |
| --- | --- | --- |
| cervello | la sessione principale di Claude (`/cervello <obiettivo>`) | contratto, decisioni, configurazioni alla radice |
| team frontend | `capo-frontend` con gli operatori fe-* | web/** (tranne web/src/company/**) |
| team backend | `capo-backend` con gli operatori be-* | server/** e web/src/company/** |
| team ricerca | `capo-ricerca` con ri-mercato e ri-numeri | docs/ricerca/** |
| team update | `capo-update` con up-backlog | docs/backlog.md |

La sessione principale è sempre il cervello: pianifica, delega ai capi, controlla e unisce; non scrive codice dell'app, tranne correzioni minime. Regole complete in .claude/commands/cervello.md. Ruflo tiene uno swarm e una memoria per team (namespace `cervello`, `frontend`, `backend`). Per questo progetto valgono queste regole e questi agenti, non quelli generici della cartella superiore (../CLAUDE.md, ../.team).

Per riprendere il lavoro, anche in cloud, leggere prima docs/ripresa.md.

Stack: web = Vite, React, TypeScript, three.js con @react-three/fiber; server = Node, Fastify, Prisma, SQLite.

- Il contratto tra i team è docs/api-contract.md, lo schema delle stanze è docs/room-schema.md. Li cambia solo il cervello, se le due persone sono d'accordo.
- Le soluzioni delle stanze esistono solo sul server. Il client non le riceve mai e non calcola il punteggio.
- I dati raccolti dal gioco sono solo quelli di docs/dati.md. Per aggiungerne uno serve l'accordo di entrambi, con scopo e conservazione scritti lì.
- Chi si blocca non inventa: risponde BLOCCATO. Il capo team fa salire il task di livello: GPT o Haiku, poi Sonnet, poi `esperto` (Opus), poi voi due.
- Ogni team scrive solo il proprio docs/stato-<team>.md. Le richieste tra i team passano dal cervello, che è l'unico a fare commit e push.
- File comuni (configurazioni alla radice): li modifica solo il cervello.
- Le grafiche raster si generano sul Mac con tools/genera_asset.mjs e docs/assets.json, mai con segnaposto o immagini prese dal web. Icone e loghi restano SVG.
- Ogni modifica va registrata passo per passo: una voce nello storico con tools/log.mjs e un commit piccolo su `main`, poi push su GitHub (`origin`). Le decisioni comuni vanno in docs/log/decisioni.md.

## Open Agentic Web Challenge (dal 23/12, unito a `main` il 23/12)
- Obiettivo: consegna su Devpost entro l'11/01/2027 alle 17:00 (ora italiana). Contratto in docs/agentic-web.md (lo cambia solo il cervello); bozza di consegna e copione del video in docs/agentic-web/devpost.md.
- SkillEscape pubblica la rete `skillescape_guide` (agenti `guide` e `assessment_planner`): /agent-manifest.json, /links.json, /agents/skillescape_guide.network.json; MCP in sola lettura POST /api/agentic/mcp; router del modello /api/agentic/llm e BYOK /api/agentic/byok (codice in server/src/agentic/). La pagina /guida esegue la rete nel browser (web/src/agentic/).
- Variabili `AGENTIC_*` in server/.env.example, tutte facoltative; `AGENTIC_LLM_BASE_URL=mock` per sviluppo e test.
- Regole: nelle istruzioni degli agenti mai soluzioni, mai dati dei candidati; le scritture (crea gioco) solo dopo conferma dell'utente; reti di altri siti solo con il consenso; chiavi e dati privati mai verso altri siti.
- Controllo ufficiale del primo passaggio: `conformance/check_site.mjs` del repository cognizant-ai-labs/agentic-web; PASS con la home, con l'URL della rete e con /guida (23/12, docs/agentic-web/prove.md), grazie al pulsante "Chat con la guida" delle pagine pubbliche (web/src/guide/GuideLauncher.tsx): non toglierlo. Su Devpost il Site URL è `https://<sito>/guida`. La chat ha i segni `data-agent-check` (input, send): non toglierli. Guida in italiano e inglese (web/src/guide/i18n.ts).
- Plugin ponytail (minimalismo) attivo per il progetto in .claude/settings.json.

## Piano backend in corso (18/12, notte)

### Fatto (commit e push su backend)
- Loader in stile al posto di "Caricamento..." (anche in App.tsx e CandidateFlow.tsx, righe del frontend); barra laterale richiudibile; Impostazioni vere (nome, password); roadmap pubblica /roadmap.
- Home rifatta sullo spunto di ../micro1_ai_dark_mode_landing_page.html; stessa veste in tutte le pagine senza accesso.
- Pagina bianca dopo una ricompilazione risolta (server/src/app.ts).
- Accesso unico /login (POST /api/login), i vecchi indirizzi reindirizzano.
- Test: server 264/264, web 99/99, lint e build ok.

### Fatto (18/12)
- Home: tolta "Perché adesso", roadmap con linea di avanzamento, sfondo lungo tutta la pagina. Schede senza barra di scorrimento. Dashboard e admin con la stessa grafica della home; corretta la stampa bianca del dettaglio candidato.

### Aperto
- Branch frontend e backend uniti: Fase 0 e Fase A del Piano 2 fatte (task 1-3, vedi docs/stato-backend.md); resta il link in web/src/pages/HomePage.tsx:24 da portare su /login. La VR usa il Meta Quest 3: il relay per il telefono non serve più.
- Eventi di uscita dallo schermo intero: dato nuovo, serve l'accordo di entrambi.
- Prova online spenta il 18/12 su richiesta: nessun tunnel Cloudflare. Server locale sulla 3100 (server/prisma/public.db, web/dist) riavviato con il login unico.

### Piano 2 (18/12): login, VR in ogni parte, tutto all'azienda, parti "Presto". IN ATTESA DEL VIA
Ricerca fatta il 18/12 (fonti nella conversazione):
- Prodotti simili (HireVue, Criteria, Talent Games): all'azienda danno profilo per competenza, confronto, benchmark e report subito pronti. Le cifre vengono dai produttori, senza verifiche indipendenti.
- AI Act: selezione del personale ad alto rischio (Allegato III, punto 4); obblighi dal 2/12/2027 (Digital Omnibus, Reg. UE 2026/1744): supervisione umana, candidati informati, registri. Riconoscere le emozioni sul lavoro è vietato (art. 5, da confermare sul testo): resta escluso.
- GDPR art. 22: il punteggio è solo un supporto e la revisione umana dev'essere vera. Al candidato serve una spiegazione comprensibile (sentenza CJEU C-203/22).
- VR: i movimenti di testa e mani identificano la persona (dati biometrici). Non si salvano mai: solo la modalità della partita.

Fase 0: unire origin/frontend in backend (conflitti solo in CLAUDE.md e docs/log/decisioni.md, tenere entrambi), npm install, test.
Fase A, rotte del login:
- Provare tutte le combinazioni (non collegato, candidato, azienda, proprietario, admin, scaduto, ruolo sbagliato).
- Dopo l'accesso tornare alla pagina chiesta (?next= solo con percorsi interni); area di un altro ruolo: /login con "Accedi con un altro account".
- Indietro, ricarica e barra finale senza cicli; il link in web/src/pages/HomePage.tsx va su /login.
- Togliere i 3 vecchi endpoint di login (tentativi di password: 5 al minuto per email in tutto).
Fase B, VR:
- (annullato il 22/12) Relay per il telefono joystick: sostituito dal Meta Quest 3.
- Sicurezza del relay: un solo joystick per codice, limite ai codici sbagliati, 256 byte e 60 msg/s, nulla salvato, codice oscurato nei log.
- Gioco: codice chiesto al server (GameScreen.tsx); pulsante VR anche nelle istruzioni.
- Dato nuovo: modalità desktop | mobile | vr della partita (in docs/dati.md con l'accordo di entrambi).
- Azienda: badge, filtro, colonna CSV, confronto a parità di modalità. Admin: partite per modalità. Home, aiuto e privacy parlano della VR; informativa aggiornata con nuova CONSENT_VERSION.
Fase C, tutto all'azienda:
- Mostrare i dati già raccolti e non visibili (pause, uscite dalla finestra, incolla, linguaggio, dispositivo, stanza per stanza).
- Percentile tra candidati con lo stesso gioco, linguaggio e modalità, con un campione minimo.
- "Perché questo punteggio", per competenza, in linguaggio semplice.
- Decisione umana registrata (esito, motivo, chi), con il punteggio sempre presentato come supporto.
- Richiesta di revisione da parte del candidato nel portale.
- Registro degli accessi, export completo (CSV e PDF), cancellazione su richiesta.
Fase D, parti "Presto" fuori dal gioco (Crea gioco e Modifica gioco restano escluse):
- Posizioni: modello Position (titolo, gioco/ruolo, scadenza inviti, stato aperta o chiusa). CRUD /api/company/positions, invito collegato a una posizione, filtro e colonna nell'elenco e nel CSV. Cambia lo schema: Prisma db push.
- Team: più utenti per azienda (CompanyMember: account del portale, ruolo owner | recruiter | viewer). Invito via email con link firmato, accettazione dal portale, permessi sul server (viewer solo lettura). Dopo /login l'azienda si apre per tutti i membri. Il registro degli accessi (Fase C) registra chi ha visto cosa.
- Piani e limiti: piano dell'azienda salvato sul server (Starter, Pro, Enterprise, da web/src/company/plans.ts). Il server applica candidati al mese e giochi; la VR è in tutti i piani (utente, 23/12). L'admin assegna il piano; in Impostazioni l'azienda vede piano e consumo.
- Guadagni (admin): abbonamenti per piano, entrate annue ricorrenti calcolate dai piani assegnati, rinnovi in scadenza. Fatture e pagamenti online NO: servono un fornitore (es. Stripe), le sue chiavi e la decisione dell'utente; fino ad allora solo "pagamento registrato a mano" dall'admin.
- Cookie Policy e Termini: pagine con struttura e dati veri (titolare SkillEscape S.r.l., cookie tecnici in localStorage, nessun tracciamento) segnate come bozza da far rivedere a un legale o a Iubenda. Niente testi legali spacciati per definitivi.
- Non si inventano contatti e social: restano fuori finché l'azienda non li fornisce.
- Pulizia: togliere ReportsPage segnaposto in SoonPages.tsx (c'è quella vera) e i tag "Presto" delle voci fatte.
Ok necessari per la Fase D: piani e limiti (decisione commerciale), pagamenti online (fornitore e chiavi), testi legali (revisione esterna). Team e Posizioni aggiungono dati personali (email dei colleghi): vanno scritti in docs/dati.md.

Priorità e modelli (18/12). P0 = base o sicurezza, P1 = valore per l'azienda, P2 = parti "Presto", P3 = serve un ok esterno. Difficoltà: A alta, M media, B bassa.

| # | P | Task | Diff. | Modello | Agente | Dipende da / ok |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | P0 | Fase 0: unione origin/frontend, install, test | M | Opus | esperto | — |
| 2 | P0 | Togliere i 3 vecchi login, limite 5/min per email | B | Sonnet | be-auth | 1 |
| 3 | P0 | Rotte del login: matrice ruoli, ?next= interno, niente cicli | M | Sonnet | be-auth | 1; HomePage.tsx: ok frontend |
| 4 | P1 | Relay VR: POST pad + WebSocket, limiti, codice oscurato | A | Opus | esperto | 1; cambio contratto |
| 5 | P1 | Modalità partita (campo, badge, filtro, confronto, admin) | M | Sonnet | be-db + be-dashboard | 4; dato nuovo |
| 6 | P1 | Codice VR dal server in GameScreen, pulsante nelle istruzioni | B | Sonnet | be-core | 4; ok frontend |
| 7 | P1 | Mostrare dati già raccolti (pause, uscite, incolla, ecc.) | M | Sonnet | be-dashboard | 1 |
| 8 | P1 | "Perché questo punteggio" per competenza | A | Opus | be-scoring | 7 |
| 9 | P1 | Decisione umana registrata (esito, motivo, chi) | M | Sonnet | be-db + be-dashboard | dato nuovo |
| 10 | P1 | Percentile a parità di gioco, linguaggio, modalità | M | Sonnet | be-scoring | 5 |
| 11 | P1 | Richiesta di revisione del candidato | M | Sonnet | be-core | 9; dato nuovo |
| 12 | P1 | Registro degli accessi | M | Sonnet | be-dati | dato nuovo |
| 13 | P1 | Export completo CSV (+ colonna modalità) | B | Haiku | be-dashboard | 5 |
| 14 | P1 | Export PDF del candidato (dalla stampa esistente) | B | Sonnet | be-dashboard | 7 |
| 15 | P2 | Posizioni: modello, CRUD, invito collegato, filtro, CSV | M | Sonnet | be-db + be-core | 1 |
| 16 | P2 | Team: CompanyMember, invito firmato, permessi viewer | A | Opus | esperto | 12; dati email colleghi |
| 17 | P2 | Pulizia: ReportsPage segnaposto, tag "Presto" | B | Haiku | be-dashboard | dopo 15-16 |
| 18 | P3 | Piani e limiti sul server (la VR è in tutti i piani) | M | Sonnet | be-auth | decisione commerciale |
| 19 | P3 | Guadagni admin dai piani, pagamento a mano | M | Sonnet | be-dashboard | 18 |
| 20 | P3 | Cookie Policy e Termini in bozza | B | Haiku | be-dashboard | revisione legale |
| 21 | — | docs/dati.md, informativa + CONSENT_VERSION, home/aiuto/privacy VR, log | B | Haiku | be-dati | dopo 5, 9, 11, 12, 16 |
| 22 | — | Test e revisione prima di ogni merge | M | Sonnet | be-qa, revisore | ogni blocco |

Ondate (max 2 in parallelo, file diversi): [1] → [2+3] → [4 | 7] → [5+6 | 8] → [9 | 12] → [10, 11, 13, 14] → [15 | 16] → [17, 21] → P3 solo con gli ok.
Ok da chiedere subito, così non bloccano: contratto per relay e modalità; dati nuovi (modalità, decisione, revisione, accessi, email colleghi); file frontend (HomePage.tsx, GameScreen.tsx).
Ok necessari: modifiche ai file del frontend (HomePage.tsx, GameScreen.tsx); cambio di contratto per relay e modalità; dati nuovi (modalità, decisione, revisione, registro accessi) con l'ok del frontend. Prova su telefoni veri solo con un tunnel HTTPS, su richiesta.

### Regole di esecuzione
- Sub-agenti: Opus per grafica e lavori pesanti; il resto Sonnet o Haiku secondo la difficoltà. Controllare che non siano fermi.
- Risparmio token (utente, 22/12): un agente solo per lavori grandi, i piccoli li fa il cervello; report brevi. Fino a 10-12 agenti insieme in tutto il progetto (richiesta dell'utente, 22/12), sempre su file diversi. Il PC ha 4 processori e 8 GB: gli agenti lanciano solo i test dei propri file; suite completa, build e browser li lancia uno solo per volta (cervello o qa).
- Test del server sempre su un database temporaneo (purgeExpired cancella dati).

## Ripartire da un contesto vuoto (team frontend)
- Prima di lavorare leggi: TODOLIST.txt e "Hackaton Punti di interesse.txt" alla radice (richieste del team dopo ogni prova della demo, non sono in git), docs/stato-frontend.md (fatto, in corso con i prossimi passi, come verificare) e le ultime voci di docs/log/decisioni.md.
- Due giochi sullo stesso motore: sviluppatore `/play/demo?mock`, elettricista `/play/demo-elettricista?mock`. Senza `?mock` si usa il server vero.
- Interfacce interne tra le parti del frontend: web/src/game/contracts.ts.
- Gioco dell'elettricista: sfondo da cantiere, forbici a due dita e stanze a luci spente valgono SOLO per `room.role === "elettricista"` (sviluppatore invariato). Codice in web/src/game/engine/cantiere/: `SiteCorridorBackdrop.tsx` (sfondo pre-gioco e tra stanze, scelto in candidate/OfficeShell.tsx), `ToolsInHand.tsx` (forbici e nastro), `RoomLights.tsx` (luci spente, accese quando tutti gli enigmi della stanza sono risolti, stanza sempre leggibile).
- Mobile: con `pointer: coarse` (game/input/device.ts) si gioca coi controlli touch (candidate/TouchControls.tsx → engine/touchInput.ts → Player.tsx); senza schermo intero (iPhone) la regola dei 30 s usa la visibilità della pagina. Prova in emulazione mobile via CDP (Emulation.setTouchEmulationEnabled, 844×390).
- Modalità VR: WebXR nel browser del Meta Quest 3 (serve HTTPS: in sviluppo `npm run dev:lan`), senza telefoni. Motore in engine/xr/, pannello enigmi 3D in puzzles/vr/, prova con visore simulato in web/scripts/prova-xr.mjs. Mai salvare movimenti di testa, mani o controller.
- Un lavoro è finito solo dopo la prova nel browser (web/scripts/prova-browser.mjs), non basta che tsc e i test passino.
