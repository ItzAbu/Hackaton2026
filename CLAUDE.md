# Progetto hackathon

Piattaforma web con cui le aziende valutano i candidati tramite giochi: per ogni ruolo c'è un'escape room 3D, con stanze di difficoltà crescente. Dettagli in docs/prodotto.md.

Due team, due computer, una repository, due app separate.

| Team | Branch | Cartelle |
| --- | --- | --- |
| frontend | frontend | web/** (tranne web/src/company/**) |
| backend | backend | server/** e web/src/company/** |

Stack: web = Vite, React, TypeScript, three.js con @react-three/fiber; server = Node, Fastify, Prisma, SQLite.

- Il contratto tra i team è docs/api-contract.md, lo schema delle stanze è docs/room-schema.md. Si cambiano solo su main, se le due persone sono d'accordo.
- Le soluzioni delle stanze esistono solo sul server. Il client non le riceve mai e non calcola il punteggio.
- I dati raccolti dal gioco sono solo quelli di docs/dati.md. Per aggiungerne uno serve l'accordo di entrambi, con scopo e conservazione scritti lì.
- Chi si blocca non inventa: risponde BLOCCATO. Il capo team fa salire il task di livello: GPT o Haiku, poi Sonnet, poi `esperto` (Opus), poi voi due.
- Ogni team scrive solo il proprio docs/stato-<team>.md.
- File comuni (configurazioni alla radice): li modifica una persona alla volta, avvisando l'altra.
- Le grafiche raster si generano sul Mac con tools/genera_asset.mjs e docs/assets.json, mai con segnaposto o immagini prese dal web. Icone e loghi restano SVG.
- Ogni modifica va registrata nello storico con tools/log.mjs. Le decisioni comuni vanno in docs/log/decisioni.md.

## Piano backend in corso (18/12, sera)

### Già fatto oggi (commit su backend)
- Crea account con la scheda attiva segnata; admin senza riquadri grigi; sfondo "tramonto in montagna" (AuthBackdrop) sulle pagine di accesso; regole per telefono in company.css, admin.css, reports.css e candidate.css; token di /play mascherato nei log.
- Prova online dal PC: web/dist servito dal server sulla porta 3100, dietro il tunnel Cloudflare temporaneo (cloudflared nello scratchpad), su una copia del database (server/prisma/public.db) con password nuove, fuori da git. L'indirizzo cambia a ogni riavvio.
- Test: server 261/261 su database temporaneo (mai su dev.db: purgeExpired cancella dati); web 99/99, lint e build ok.

### Risposte dell'utente
- La barra laterale di sinistra non si chiude, anche se ha le 3 linee. Il pulsante esiste in Shell.tsx:51 e AdminShell.tsx:94. Il CSS lo nasconde sopra i 900 px (company.css:116, :228): da capire nel browser.
- Impostazioni oggi non contiene nulla (SoonPages.tsx:126, solo campi finti): va implementata.
- Roadmap: nel sito principale, visibile a tutti.
- I caricamenti sono brutti e vanno rifatti nello stile del sito.

### 1. Caricamento in stile (be-dashboard, Haiku)
- Componente `Loader` (logo, luce che pulsa nei colori del sito, `role="status"`, fermo con "riduci movimento"). Due forme: a pagina intera, con lo sfondo AuthBackdrop, e in riga.
- Sostituisce "Caricamento..." in candidate/ (CandidateApp:90, CompanyPage:134, InboxPage:197, ReviewPage:78) e gli Skeleton grigi delle prime aperture.
- Il riquadro di App.tsx:41 e di CandidateFlow.tsx:78,102 (MessagePage) è del frontend. Si cambiano solo quelle righe, e lo si scrive nello stato per il frontend.

### 2. Barra laterale (io o be-dashboard)
- Riprodurre nel browser a 390 e 1280 px. Il menu deve chiudersi con le 3 linee, con Esc, con un tocco fuori e scegliendo una voce. Vale per company e admin.

### 3. Impostazioni (be-auth per il server, be-dashboard per la pagina)
- Server: modificare il nome dell'azienda e cambiare la password (con quella attuale, validata con zod). Non serve un campo nuovo nel database.
- Pagina vera: nome modificabile, email in sola lettura, cambio password, piano attuale in sola lettura. Togliere "Presto" in nav.ts:20.
- L'informativa per il candidato cambierebbe docs/api-contract.md: per ora è esclusa.

### 4. Roadmap pubblica (be-dashboard, Haiku)
- Pagina /roadmap in landing/, con la rotta in routes.tsx (isPublic) e il link nella barra del sito (parts.tsx). Fasi con stato (fatto, in corso, prossimo) prese da docs/roadmap.md e docs/stato-backend.md, scritte per chi visita il sito. Niente date inventate.

### 5. Verifica e chiusura
- be-qa: tsc, lint, test (DATABASE_URL su un database temporaneo), build; screenshot desktop e 390 px.
- Ricompilare web/dist per il link pubblico; log con tools/log.mjs, stato-backend.md, commit e push.

### Regole di esecuzione
- In parallelo solo agenti su file diversi: 1 in company/ (non routes.tsx, nav.ts, SoonPages), 4 in landing/ e routes.tsx, 3 in server/. Poi la pagina Impostazioni e la barra laterale.
- Haiku sempre; Sonnet solo se Haiku risponde BLOCCATO.
