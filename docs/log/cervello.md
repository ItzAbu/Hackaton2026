
## 2026-12-22 10:48 - cervello
Riorganizzazione: un cervello e due team (capo-frontend, capo-backend) con ruflo, branch unico hack_iisve; /cervello sostituisce /team-frontend e /team-backend
File: CLAUDE.md, .claude/commands/cervello.md, .claude/agents/capo-frontend.md, .claude/agents/capo-backend.md, claude-flow.config.json, tools/log.mjs, LEGGIMI.md, README.md, .gitignore

## 2026-12-22 10:58 - cervello
Branch di lavoro: main su GitHub al posto di hack_iisve; ogni passo con voce nello storico, commit e push
File: CLAUDE.md, LEGGIMI.md, .claude/commands/cervello.md, docs/log/decisioni.md

## 2026-12-22 10:59 - cervello
Creati i team ricerca e update (piano startup, via dell'utente). Restano fermi contratto API e nuovi dati, in attesa dell'ok
File: .claude/agents, CLAUDE.md

## 2026-12-22 11:05 - cervello
Fino a 10-12 agenti insieme (richiesta utente), test pesanti uno alla volta; piano rifatto ogni 4-5 task; finestre cmd: spento il ripiego npx degli hook di ruflo
File: CLAUDE.md, .claude/commands/cervello.md

## 2026-12-22 11:07 - capo-ricerca
Ricerca di mercato e business plan con fonti, e script che calcola gli scenari: servono alla pagina admin e a correggere le cifre del documento aziendale
File: docs/ricerca/mercato.md, docs/ricerca/business-plan.md, docs/ricerca/scenari.mjs, docs/ricerca/market.json, docs/ricerca/business-plan.json

## 2026-12-22 11:09 - fe-ui
F-U1: favicon nel sito e link Accedi su /login
File: web/index.html, web/src/pages/HomePage.tsx, web/public/skillescape-mark.png

## 2026-12-22 11:10 - cervello
Contratto e dati versione 3: modalità, primo gesto, schermo intero, problemi tecnici, questionario facoltativo; annullato il joystick su telefono
File: docs/api-contract.md, docs/dati.md

## 2026-12-22 11:12 - capo-update
Creato il backlog con stato verificato nel codice e prossima ondata di 10 task
File: docs/backlog.md

## 2026-12-22 11:12 - be-core, be-dashboard
B-A1/B-A2: pagine admin Mercato, Business plan e Aggiornamenti con i contenuti della ricerca, solo dopo il login admin
File: server/src/admin, web/src/company/admin, docs/api-sito.md

## 2026-12-22 11:12 - be-dashboard
B-L1: accessibilità del sito pubblico (salto al contenuto, contrasti, menu, focus). Da provare nel browser
File: web/src/company/landing

## 2026-12-22 11:12 - capo-update
Backlog creato e pianificata la seconda ondata
File: docs/backlog.md

## 2026-12-22 11:24 - be-dashboard
N01: posizione e percentile solo tra candidati dello stesso gioco; N07: aiuto e inviti dicono il vero su pausa, link ed elettricista
File: web/src/company/benchmark.ts, web/src/company/HelpPage.tsx, web/src/company/invite.ts, web/src/company/InvitePanel.tsx

## 2026-12-22 11:24 - be-dashboard
N06: CSV dei report con email, date, durata e stanze superate
File: web/src/company/reports

## 2026-12-22 11:26 - be-scoring
SEC-1: id e ordine degli enigmi sequence, match e choice non rivelano più la soluzione. Riavviare il server senza partite in corso
File: server/src/rooms

## 2026-12-22 11:34 - be-dashboard
N02 panoramica per gioco, N03 CSV elenco candidati, N04 confronto onesto, N05 sintesi e colloquio per i due giochi, N10 spiegazione del punteggio (da montare)
File: web/src/company

## 2026-12-22 11:40 - be-dati
B-V3: eventi v3, questionario, modalità, metriche, nuova informativa; pulizia demo dopo 24 h e richieste rifiutate dopo 180 giorni. Serve prisma db push (tabella Feedback)
File: server/prisma/schema.prisma, server/src/telemetry, server/src/services, server/src/routes

## 2026-12-22 11:40 - esperto
SEC-3: IP solo in memoria, limiti per IP al login, log senza ricerche, intestazioni di sicurezza su Netlify
File: server/src/middleware, server/src/auth/login-routes.ts, server/src/app.ts, netlify.toml

## 2026-12-22 11:42 - be-dashboard, cervello
B-D1: come si è svolta la prova nel dettaglio candidato, con i dati v3 e la spiegazione del punteggio montata
File: web/src/company/DetailPage.tsx, web/src/company/detail-facts.ts

## 2026-12-22 12:07 - esperto
SEC-2: la verifica email richiede l'accesso all'account giusto; il cambio password dell'azienda vale anche per il proprietario
File: server/src/auth, web/src/company/candidate

## 2026-12-22 12:12 - capo-frontend
F-Q1: Meta Quest 3 con WebXR nei due giochi, tolta la VR con due telefoni. Provato con visore simulato, manca il visore vero
File: web/src/game/engine/xr, web/src/candidate, web/scripts/prova-xr.mjs

## 2026-12-22 12:16 - cervello
Il gioco invia i dati v3 (modalità, prima azione, schermo intero, problemi tecnici) e chiede il questionario finale facoltativo
File: web/src/game/telemetry, web/src/candidate/FeedbackForm.tsx, web/src/game/puzzles

## 2026-12-22 12:17 - cervello
N08: il gioco 3D si scarica solo sulle pagine /play (blocco iniziale 225 kB, gioco a parte 1167 kB)
File: web/src/App.tsx

## 2026-12-22 12:17 - esperto
R2+R3: ruoli dal registro in un posto solo; gioco Contabile sul server (36 enigmi, 5 stanze), spento finché mancano le stanze 3D
File: server/src/rooms, server/src/routes, server/src/services/game.ts, docs/room-schema.md, docs/api-contract.md

## 2026-12-22 12:21 - esperto
R1 blocco 1: direzione visiva in docs/design.md e sito pubblico rifatto (home, demo, roadmap, accessi)
File: web/src/company/landing, docs/design.md

## 2026-12-22 12:25 - cervello
Recupero password: link firmato via email, vale un'ora e una volta sola; risposta uguale per email registrate e no
File: server/src/auth/reset-routes.ts, web/src/company/candidate/ResetPage.tsx

## 2026-12-22 12:38 - cervello
Pagina /admin/developer: tecnologie, avvio, struttura, regole, prove, pubblicazione e limiti noti; README senza la vecchia VR
File: server/src/admin/content/developer.json, web/src/company/admin

## 2026-12-22 12:48 - esperto
R1 blocco 2: area azienda, area utente e admin con la nuova grafica. Nel piano: grafica più moderna per sito (R9) e pagina di gioco (R10), richiesta dell'utente
File: web/src/company, docs/backlog.md

## 2026-12-22 12:56 - esperto
R3: stanze 3D, viste e testi del gioco Contabile, provabile con ?mock; ruolo ancora spento. Numeri letti all'italiana in tutti i giochi. Panoramica leggibile sul chiaro
File: web/src/game, web/src/services/mock/contabile, web/src/company

## 2026-12-22 12:56 - cervello
Pianificazione delle 13:00: backlog ripulito e ondata delle 15:40 con brief pronti
File: docs/backlog.md

## 2026-12-22 12:59 - cervello
Proposta: creazione dei giochi da parte delle aziende, da discutere con l'utente
File: docs/proposte/crea-giochi.md

## 2026-12-22 15:48 - cervello
P1: Contabile ed Elettricista giocati per intero nel browser con il server vero, 18 enigmi su 18 e 1800 punti. Medie del questionario nell'admin da 5 risposte in su
File: server/scripts/prova-partita.ts, server/src/admin/stats.ts, web/src/company/admin/OverviewPage.tsx

## 2026-12-22 15:55 - cervello
P4: la demo pubblica ha due stanze con enigmi propri, mai usati nelle selezioni vere; lo script di prova gioca anche la demo e i pannelli dei fili
File: server/src/rooms/demo/rooms.ts, server/src/rooms/registry.ts, server/src/routes/play.ts, server/scripts/prova-partita.ts

## 2026-12-22 16:21 - cervello
Scelta la grafica A, La linea: carattere Barlow in locale, colori comuni aggiornati, via il font Outfit
File: web/src/styles/design-tokens.css, docs/log/decisioni.md, docs/backlog.md

## 2026-12-22 16:25 - cervello
Portale: il titolo dell'invito conta le stanze del gioco vero, 2 per la demo
File: server/src/routes/portal.ts, server/src/routes/play.ts

## 2026-12-22 16:31 - be-scoring
P7 parte server: gioco Assistenza clienti, 5 stanze e 36 enigmi, spento finché mancano scene e controllo del mestiere
File: server/src/rooms/role-assistenza/rooms.ts, server/src/rooms/registry.ts

## 2026-12-22 17:23 - general-purpose (Opus), cervello
Grafica A, La linea, su sito, aree e pagina di gioco. Corretto il blocco su Salvataggio a fine stanza con rete lenta. Partite intere rigiocate nel browser
File: web/src/company, web/src/candidate, web/src/game/puzzles, web/src/game/telemetry/core.ts

## 2026-12-22 17:25 - cervello
Nuovo piano delle 17:30, contratto allineato alle rotte vere, pulsante Riprova quando il gioco non si carica
File: docs/backlog.md, docs/api-contract.md, docs/api-sito.md, web/src/candidate/CandidateFlow.tsx

## 2026-12-22 17:51 - general-purpose (Opus), cervello
Quarto gioco Assistenza clienti: 5 stanze 3D, demo locale, nomi e domande di colloquio; partita intera col server vero. Ancora spento
File: web/src/game/engine/ufficio/assistenza.ts, web/src/services/mock/assistenza/catalog.ts, server/scripts/prova-partita.ts

## 2026-12-22 18:39 - general-purpose (Opus), cervello
Enigmi interi a 1280x720, tastiera corretta, lavagna del visore nella nuova grafica, qualità automatica sui PC lenti, stanze buie dell'elettricista più leggibili
File: web/src/game/engine/quality.ts, web/src/game/engine/cantiere/RoomLights.tsx, web/src/game/engine/xr/XrBoard.tsx, web/src/game/puzzles/puzzles.css

## 2026-12-22 18:41 - cervello
Lo script prova-partita gioca anche lo Sviluppatore, codice compreso: 18 enigmi su 18 col server vero
File: server/scripts/prova-partita.ts, docs/backlog.md

## 2026-12-22 21:09 - tre agenti, cervello
Prova i comandi prima di iniziare, aloni spenti nelle stanze buie, bozza visiva e progetto tecnico di Crea stanza
File: web/src/candidate/PracticeRoom.tsx, web/src/candidate/IntroScreen.tsx, web/src/game/engine/cantiere/parts.tsx, docs/proposte/crea-stanze.html, docs/proposte/crea-stanze.md

## 2026-12-22 21:19 - general-purpose (Opus), cervello
Crea gioco: l'azienda compone un gioco con 1-5 stanze pronte, lo usa negli inviti e nei report; partita composta giocata nel browser
File: server/src/routes/custom-games.ts, server/prisma/schema.prisma, web/src/company/GameEditorPage.tsx, server/scripts/prova-partita.ts

## 2026-12-22 21:23 - general-purpose (Opus)
Crea stanza, tappa 1: ambienti con punti sicuri, controllo della bozza, trasformazione in stanza giocabile
File: server/src/rooms/custom/environments.ts, server/src/rooms/custom/draft.ts, server/src/rooms/custom/compile.ts

## 2026-12-22 21:25 - general-purpose (Opus)
Crea stanza, tappa 3: anteprima 3D giocabile che non salva nulla; luci da cantiere legate all'ambiente, non al ruolo
File: web/src/company/room-preview/RoomPreview.tsx, web/src/company/room-preview/PreviewStage.tsx, web/src/game/engine/RoomScene.tsx

## 2026-12-22 21:27 - general-purpose (Opus)
Crea stanza, tappa 2: editor con ambiente, arredi, otto attività e controlli
File: web/src/company/room-editor/RoomEditor.tsx, web/src/company/room-editor/draft.ts

## 2026-12-22 21:31 - general-purpose (Opus), cervello
Crea stanza, tappa 4: salvataggio, versioni, pubblicazione e indice delle stanze delle aziende; contratto e registro dei dati
File: server/src/routes/custom-rooms.ts, server/src/rooms/company-rooms.ts, server/prisma/schema.prisma, docs/api-sito.md, docs/dati.md

## 2026-12-22 21:37 - team ideazione
Ricerca di mercato e analisi del prodotto: prossima ondata di 12 update in 3 blocchi
File: docs/backlog.md, docs/ricerca/idee-prossime.md

## 2026-12-22 22:04 - general-purpose (Sonnet)
Area utente: scadenze e stati giusti (U07). Admin: nome del gioco e stanze risolte (U11)
File: web/src/company/candidate/InboxPage.tsx, server/src/admin/candidates.ts, web/src/company/admin/CandidatesPage.tsx

## 2026-12-22 22:09 - general-purpose (Opus), cervello
Risposte giuste non più perse se cade la rete (U01), bozze e aiuti conservati (U02), riepilogo dopo la ricarica (U06); partita intera con tutte le conferme perse
File: web/src/candidate/GameScreen.tsx, web/src/candidate/CandidateFlow.tsx, web/src/game/puzzles/PuzzlePanel.tsx, server/scripts/prova-partita.ts

## 2026-12-22 22:27 - cervello
Limite di creazione delle aziende con un contatore suo: sfogliare le pagine non blocca più gli inviti
File: server/src/middleware/rate-limit.ts, server/src/routes/invite-link.test.ts

## 2026-12-22 22:51 - general-purpose (Opus), cervello
Crea stanza, tappa 5: le aziende creano stanze e attività, le provano, le pubblicano e le mettono nei giochi; ambienti magazzino e negozio; bozze non salvate legate all'azienda
File: web/src/company/RoomEditorPage.tsx, web/src/company/RoomsPage.tsx, web/src/game/engine/ufficio/commercio.ts, server/src/rooms/custom/environments.ts

## 2026-12-22 22:53 - cervello
Crea stanza, tappa 6: tre stanze create da zero e giocate nel browser dai pannelli, 10 enigmi su 10
File: server/scripts/prova-partita.ts, server/scripts/stanze-di-prova.json

## 2026-12-22 23:12 - cervello
VR dal Quest 3 vero: la stanza non partiva entrando in VR dalle istruzioni (il Canvas aspettava ResizeObserver, fermo in sessione). Corretto; il visore simulato ora si ferma come quello vero
File: web/src/game/engine/RoomScene.tsx, web/scripts/prova-xr.mjs

## 2026-12-22 23:33 - cervello
Contratto per la Open Agentic Web Challenge (docs/agentic-web.md), dati nuovi della guida in docs/dati.md, endpoint nel contratto API, decisione registrata; plugin ponytail attivato per il progetto (.claude/settings.json).
File: docs/agentic-web.md, docs/api-contract.md, docs/dati.md, docs/log/decisioni.md, .claude/settings.json

## 2026-12-22 23:41 - cervello
Agentic Web: scheletro del server (config.agentic, plugin vuoti registrati, rotte /api/agentic senza stanze aziendali), voce Chiedi alla guida nel menu aziende, CSP connect-src https: in netlify.toml, router Otari nel contratto, bozza Devpost
File: server/src/config.ts, server/src/app.ts, server/src/agentic, web/src/company/nav.ts, web/src/company/Shell.tsx, netlify.toml, docs/agentic-web.md, docs/agentic-web/devpost.md

## 2026-12-23 06:02 - cervello
Ripresa dopo il limite d'uso: tipi comuni del runtime (web/src/agentic/types.ts), regole del motore e del sito di prova nel contratto, modello finto che sceglie lo strumento nominato e prende i campi da JSON ed enum, ordine degli strumenti MCP
File: web/src/agentic/types.ts, docs/agentic-web.md, server/src/agentic/llm.ts, server/src/agentic/public.ts

## 2026-12-23 06:16 - cervello
Revisione di sicurezza (revisore) sul lavoro agentico: 8 punti, tutti corretti con un operatore (MCP della nostra origine solo su /api/agentic/mcp, limiti remoti anche per MCP esterni, scadenza ferma durante consenso e conferma, fail closed per chiamata, nomi delle funzioni validi, parallelismo unico, requestId tra conferma e ricevuta, testi in italiano) più 3 dalla prova nel browser; router del sito solo con strumenti function; contratto aggiornato; testo Devpost corretto sulla chiave BYOK (passa dal nostro server verso il router scelto, non resta solo nel browser).
File: web/src/agentic/types.ts, server/src/agentic/upstream.ts, docs/agentic-web.md, docs/agentic-web/devpost.md

## 2026-12-23 07:55 - cervello
Letto il regolamento ufficiale (ambiente Hackaton2026 con l'host di Devpost) e trovato lo script di conformità della giuria (conformance/check_site.mjs): PASS su /guida in locale, anche con router a pagamento; FAIL con la home o l'URL della rete, quindi Site URL = /guida. Aggiunti publisher_funded nel manifest e i segni data-agent-check su casella e pulsante della chat; bozza Devpost riscritta con le regole confermate (codice aperto non richiesto, progetto nuovo, video senza marchi di altri).
File: server/src/agentic/public.ts, server/src/agentic/public.test.ts, web/src/guide/GuidePage.tsx, docs/agentic-web.md, docs/agentic-web/devpost.md, docs/agentic-web/prove.md, docs/agentic-web/controllo-ufficiale.txt, CLAUDE.md

## 2026-12-23 09:32 - cervello
README in inglese del sito di prova, presentato come strumento per la comunità (criterio Potential Impact); sezione Shared with the community nella bozza Devpost; ruflo: swarm del frontend e decisioni del 23/12 in memoria.
File: tools/sito-prova/README.md, docs/agentic-web/devpost.md

## 2026-12-23 09:51 - cervello
Controllo ufficiale della giuria PASS con home, URL della rete e /guida (rapporti in controllo-ufficiale.txt); prova nel browser 7/7; web 463/463, server 857/857; bozza Devpost, README in inglese sulla parte agentica, decisioni e CLAUDE.md aggiornati.
File: docs/agentic-web/controllo-ufficiale.txt, docs/agentic-web/prove.md, docs/agentic-web/devpost.md, README.md, CLAUDE.md, docs/log/decisioni.md

## 2026-12-23 10:37 - cervello
docs/agentic-web/cosa-resta.md: tutto quello che resta per la consegna (messa online con WEB_URL e modello, sito di prova, controllo ufficiale, schermate, video, Devpost), decisioni vostre, limiti noti, migliorie facoltative.
File: docs/agentic-web/cosa-resta.md

## 2026-12-23 11:46 - cervello
Branch Agentic Web unito a main. Trace.tsx e trace.ts erano lo stesso file su Windows (build ferma, 4 test rossi): trace.ts ora è traceEvents.ts. Server 857/857, web 463/463, build e lint ok, guida provata in Edge col modello finto (pagina e pulsante della home).
File: web/src/guide/traceEvents.ts, web/src/guide/traceEvents.test.ts, web/src/guide/Trace.tsx, web/src/guide/GuidePage.tsx, docs/agentic-web/cosa-resta.md, CLAUDE.md

## 2026-12-23 12:04 - cervello
Base per il nuovo sito: una sola barra di scorrimento (.co-app relativa), zoom bloccato solo in partita, scelta della lingua condivisa in web/src/lang.ts.
File: web/src/company/company.css, web/index.html, web/src/candidate/GameScreen.tsx, web/src/lang.ts, web/src/guide/i18n.ts

## 2026-12-23 12:22 - cervello
Faro d'emergenza del cantiere appeso a un cavo e spento quando torna la luce (prima era un cubo sospeso sempre acceso); foto delle stanze rifatte dal gioco vero con web/scripts/foto-stanze.mjs
File: web/src/game/engine/cantiere/RoomLights.tsx, web/src/game/engine/Player.tsx, web/scripts/foto-stanze.mjs, web/src/company/landing/rooms

## 2026-12-23 12:45 - cervello + 2 agenti
Home nuova con una stanza vera e un enigma giocabile, logo SVG, menu e pagine pubbliche in italiano e inglese; roadmap dal già disponibile, VR in tutti i piani, prezzi dal 30 aprile 2027 come in roadmap
File: web/src/company, web/index.html, web/public/favicon.svg, docs/design.md, docs/proposte/apertura

## 2026-12-23 12:45 - cervello + 1 agente
Guida leggibile: risposte formattate senza HTML, stanze sulla linea, passi e ricevuta a parole, impostazioni avanzate chiuse; prova-agentic.mjs funziona anche su Windows
File: web/src/guide, web/scripts/prova-agentic.mjs, docs/agentic-web/schermate

## 2026-12-23 12:45 - cervello
Controllo ufficiale rifatto (PASS su home, rete e guida) e testi di consegna aggiornati: un partecipante, numeri dei test, tolta una frase non dimostrabile
File: docs/agentic-web, docs/stato-frontend.md

## 2026-12-24 11:49 - cervello
Gioco Sistemista di rete completo: armadio 3D, pannello, server. Si può scegliere solo dove NETWORK_ENABLED=1 (rete locale), altrove resta spento.
File: web/src/game/engine/impianti, server/src/rooms/registry.ts, web/src/company

## 2026-12-24 12:02 - cervello
Gara: il controllo ufficiale passa da /guida anche a budget finito; limiti per IP veri dietro un proxy (CLIENT_IP_HEADER, spenta di base); la guida carica quasi tutte le reti dell'elenco ufficiale e legge i dati dei siti col loro ponte, solo dopo il consenso.
File: web/src/agentic, web/src/guide, server/src/agentic, tools/controllo-gara.mjs

## 2026-12-24 12:48 - cervello
Guida: da un annuncio di lavoro a un piano di stanze modificabile, poi la prova giocabile senza account. Le stanze le sceglie il codice (plan_assessment), non il modello.
File: server/src/agentic, web/src/guide, web/src/agentic

## 2026-12-24 13:29 - cervello
IA pronta per GPT-5 mini su Azure: chiave e parametri giusti, stanze con schema JSON obbligatorio, una richiesta per stanza, arredi scelti dal codice, spiegazione della risposta giusta in revisione. Prova della chiave: tools/prova-ia.mjs.
File: server/src/agentic, web/src/company/ai, tools/prova-ia.mjs

## 2026-12-24 17:30 - cervello
Gara: bacheca di lavoro di esempio (aziende inventate, runtime ufficiale) che chiede ai nostri agenti la prova per un annuncio; origini ammesse al router con AGENTIC_ROUTER_ORIGINS; limiti per IP a 40 al minuto.
File: tools/bacheca-lavoro, server/src/app.ts, server/src/config.ts

## 2026-12-24 19:08 - cervello
Tolte le pagine finte Posizioni e Team: i vecchi indirizzi portano all'inizio dell'area aziende. prodotto.md corretto su tempo e stanze
File: web/src/company/routes.tsx, web/src/company/nav.ts, docs/prodotto.md

## 2026-12-24 19:22 - cervello
Elettricista: componenti nella stanza in el-aiuto, el-qualificato, el-specializzato; el-2-20, el-3-20, el-4-20 si montano dal banco. Reti giuste invariate
File: server/src/rooms/role-elettricista/rooms.ts, server/src/rooms/network/places.test.ts, server/src/rooms/network/mount.test.ts

## 2026-12-24 19:30 - cervello
Domande a scelta: ogni errore toglie i punti divisi per le altre risposte (scelta dell'utente), una risposta già sbagliata non si rimanda. Inviti scaduti rinnovabili. Rete configurabile nel visore. Corretto il conteggio dei limiti con richieste simultanee
File: server/src/scoring/score.ts, server/src/routes/candidates.ts, web/src/game/puzzles/vr/vrLan.ts, server/src/middleware/rate-limit-store.ts

## 2026-12-24 20:20 - cervello
Controlli rifatti sul commit 762f5ce: controllo ufficiale PASS da tre indirizzi (repository della gara aggiornato, 183e406), prova nel browser 7 su 7, test e tipi puliti
File: docs/agentic-web/cosa-resta.md, .gitignore

## 2026-12-24 20:50 - cervello
Passaggio di consegne per lavorare in cloud e proposta "Impara giocando"
File: docs/ripresa.md, docs/proposte/impara-giocando.md, CLAUDE.md

## 2026-12-24 23:02 - cervello (cloud)
Ricontrollo completo in cloud sul commit ed100e3, tutto verde; note su JWT_SECRET e script di setup in ripresa.md e cosa-resta.md
File: docs/ripresa.md, docs/agentic-web/cosa-resta.md

## 2026-12-24 23:26 - cervello
Contratti per Impara giocando e versione 4 (decisione, richieste, registro, tempo in più)
File: docs/impara.md, docs/api-contract.md, docs/dati.md, web/src/learn/types.ts

## 2026-12-24 23:34 - cervello
Controllo automatico a ogni push: tipi, lint, test, build
File: .github/workflows/controlli.yml

## 2026-12-25 09:34 - cervello
Backlog, ripresa e todo allineati alla notte del 25/12; nuovo elenco dei punti da far rileggere
File: docs/backlog.md, docs/ripresa.md, docs/riletture.md, docs/todo.md

## 2026-12-25 11:47 - cervello
Ripresa sul PC: controllo ufficiale PASS, prove 7 su 7, elenco ufficiale sopra il 95%; reti di altri concorrenti non aggiunte agli esempi della guida (I11)
File: docs/backlog.md, docs/ripresa.md

## 2026-12-25 16:31 - cervello
Pacchetto per il PC di casa: Docker con tunnel, copie giornaliere del database, prova automatica su GitHub. Librerie del server aggiornate (nodemailer 11, effect, deepmerge-ts): nessuna falla nota.
File: docker-compose.yml, docs/pc-casa.md, server/src/db/backup.ts, tools/prova-docker.sh, server/package.json
