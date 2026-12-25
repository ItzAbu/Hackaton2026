# Backlog

Aggiornato il 25/12/2026 dopo la notte di lavoro in cloud (fino al commit f85d2c3). Controlli completi in [ripresa.md](ripresa.md).

È la sola lista di che cosa manca. P0 base o sicurezza, P1 valore per l'azienda o per la gara, P2 parti mancanti, P3 più avanti. Valore e difficoltà: A alto, M medio, B basso.

Regola: serve l'ok dell'utente per salvare dati nuovi, spendere, scrivere testi legali o pubblicare. docs/api-contract.md, docs/room-schema.md e docs/dati.md li cambia solo il cervello.

Percorsi: `company/`, `game/`, `candidate/`, `guide/` = web/src/; `server/` = server/src/.

## APERTE, senza spese né persone esterne

| ID | P | Val | Diff | Voce e prova che è aperta | Accettazione |
| --- | --- | --- | --- | --- | --- |
| G10 | P3 | B | B | docs/dati.md:68 dice ancora "da confermare" per i dati del sito, già usati dal codice | l'utente conferma, il cervello toglie la nota |
| T04 | P3 | B | B | Cinque enigmi scorrono ancora di poco sul telefono in orizzontale: `co-3-03`, `sd-03`, `as-4-02`, `as-4-04`, `pm-4-04` | niente scorrimento a 740x360 |
| T05 | P3 | B | B | "Chiedi la cancellazione dei dati" dal link compare a prova conclusa o invito scaduto, non nelle istruzioni prima di iniziare; dall'area utente c'è sempre | pulsante anche nelle istruzioni |
| T06 | P3 | B | B | Impara: ricaricando si perdono i cavi dell'esercizio in corso; a 360 px lo schema scorre di lato | esercizio ripreso |
| T07 | P2 | B | B | Tempi scritti da correggere prima di accendere `NETWORK_ENABLED=1`: demo Elettricista 18 minuti contro 14-15 dichiarati, giochi interi 58-60 contro "50 al massimo" | testi e server dicono gli stessi minuti |
| I11 | P3 | B | B | Più reti di esempio nella guida: i siti non si raggiungono dal cloud. Da un PC: `cd web && ELENCO=1 npx vitest run src/agentic/elenco.test.ts` | ogni rete proposta risponde |

## BLOCCATE: serve l'utente o una persona esterna

| ID | P | Val | Diff | Voce | Che cosa serve |
| --- | --- | --- | --- | --- | --- |
| G11 | P0 | A | M | Sito online in https. Dockerfile, railway.json e netlify.toml pronti; passi in docs/deploy.md. Appena online: due visitatori devono avere limiti separati (era R7) | account, spesa, via libera a pubblicare |
| G24 | P0 | A | B | Modello vero mai provato: chiave, 20 domande, 5 stanze create e rilette | chiave messa dall'utente sul server, tetto di spesa |
| G25 | P0 | A | M | Consegna della gara: video, schermate in inglese, autori, invio su Devpost ([cosa-resta.md](agentic-web/cosa-resta.md)) | utente, dopo G11 e G24 |
| G12 | P1 | A | B | Contenuti da far controllare: Elettricista (compresi i 6 enigmi della demo) e le due lezioni di Impara; poi Contabile, Assistenza, Idraulico, Sistemista, Project manager e i testi inglesi prima di accenderli. Punti precisi in [riletture.md](riletture.md) | una persona per ogni mestiere |
| G13 | P1 | A | B | Prova su telefoni veri, Quest 3 e Safari | dispositivi e una persona |
| G16 | P1 | M | B | Cookie e Termini: pagine /cookie e /termini in bozza, con le parti mancanti segnate | testi rivisti da un legale, dati del titolare |
| G26 | P1 | M | B | Titolare e contatti nell'informativa | dati dall'utente |
| G08 | P2 | A | B | Email vere: il codice c'è (server/mail/mailer.ts:12), manca SMTP_URL | fornitore ed eventuale spesa |
| I12 | P2 | A | M | Riscontro a parole per il candidato, se l'azienda lo permette | ok: oggi il candidato non vede mai il risultato; informativa nuova |
| G19 | P3 | B | M | Informativa personalizzabile per azienda | testi legali e contratto |
| G17 | P3 | B | B | Contatti e social reali | dati dall'utente |
| G21 | P3 | B | M | Texture della Sala server e poster | il Mac con tools/genera_asset.mjs |
| G27 | P3 | B | B | Licenza del repository: manca il file LICENSE | scelta dell'utente |

## DOMANDE PER L'UTENTE

1. **Email (G08):** quale servizio usiamo? *Consiglio: un fornitore con server in Europa e piano gratuito*, provato prima con un solo indirizzo. La chiave la inserisci tu.
2. **Riscontro al candidato (I12):** può leggere a parole in che cosa è andato bene, se l'azienda lo attiva? *Consiglio: sì, ma dopo la gara.*
3. **Crea stanza:** confermi le scelte provvisorie (mestieri nuovi come "personalizzato", conferma dei contenuti da parte dell'azienda, senza approvazione nostra)? Dettagli in docs/proposte/crea-stanze.md, "Piano di lavoro".
4. **Dati del sito (G10):** confermi la tabella di docs/dati.md da riga 68? *Consiglio: sì*, descrive ciò che il sito salva già.
5. **"Qualsiasi mestiere"** (docs/ripresa.md): si decide il 4 gennaio. *Consiglio: dopo la gara*, le stanze scritte dall'azienda coprono già gli altri mestieri.

Risposte del 24/12: rinnovo degli inviti, decisione umana, richieste del candidato e tempo in più hanno avuto l'ok.

## FATTE (con la prova)

I numeri di riga valgono per il giorno in cui la voce è stata chiusa: possono essersi spostati.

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
| F17 | Percentile interno con campione minimo | company/benchmark.ts:23, DetailPage.tsx:312 |
| F18 | Domande per il colloquio, sintesi, stampa/PDF | company/DetailExtras.tsx, DetailPage.tsx:265 |
| F19 | rotationY e label nelle prop | server/rooms/role-dev/rooms.ts:279 |
| F20 | Gioco elettricista sul server | server/rooms/role-elettricista/rooms.ts |
| F21 | Contratto e dati v3 (annulla il relay VR del Piano 2) | git 724c677 |
| F22 | Voci A01-A08 e A11-A14: confronto per ruolo, panoramica, CSV, colloquio, dati v3, perché del punteggio, gioco caricato a parte, joystick tolto | web/src/company/, server/src/ |
| F23 | WebXR per Meta Quest 3, provato solo con visore simulato | web/src/game/engine/xr/ |
| F24 | Sicurezza: soluzioni non deducibili, verifica email, cambio password, limiti e IP, recupero password | server/src/auth/, server/src/middleware/ |
| F25 | Nuova grafica (R1) e pagina Developer | docs/design.md, web/src/company/ |
| F26 | Ruoli in un posto solo (R2); gioco Contabile giocabile in prova (R3), spento | server/src/rooms/registry.ts, web/src/game/engine/ufficio/ |
| F27 | Crea e modifica gioco (era G18 e P4b): stanze scelte e ordinate dall'azienda, copia nell'invito | git 414c501, server/routes/custom-games.ts, company/GameEditorPage.tsx |
| F28 | Terzo e quarto ruolo (erano G20, R3, R4 e P7): Contabile e Assistenza clienti giocabili, spenti fino alla revisione | server/rooms/registry.ts:19-21, server/rooms/role-contabile/, role-assistenza/, git 90eccbd |
| F29 | Revoca dell'invito (era G07): "Cancella tutti i dati" rende il link inutilizzabile. Il rinnovo è F36 | server/routes/candidates.ts:251-262, server/services/session.ts:85-88 |
| F30 | Grafica "La linea" su sito, aree e gioco (era R1, R9, R10, P2, P3) | git 4c94768, docs/design.md |
| F31 | Demo con enigmi propri, separati dalle selezioni (era R8 e P4) | git 8780983, server/rooms/demo/rooms.ts |
| F32 | Schermi piccoli, PC lenti, lavagna di pausa del visore (provata col visore simulato), contratto allineato (G09) | git d4eb67b, d2edab5, candidate/GameScreen.tsx:487-510 |
| F33 | "Prova i comandi" prima di iniziare | git 54204a4, candidate/PracticeRoom.tsx |
| F34 | Medie del questionario nell'admin | git 49735d5 |
| F35 | Invitare più candidati insieme (U03) | company/BulkInvite.tsx, invite.ts:16 e 38, bulk.test.ts |
| F36 | Rinnovo degli inviti scaduti (U04a, U04b) | git 776131d, server/routes/candidates.ts, invite-renew.test.ts, company/InviteCard.tsx:27 |
| F37 | Prova conclusa prima della fine detta con chiarezza (U05) | company/detail-facts.ts:44 e 56, format.ts:8 |
| F38 | Durata e "si fa in una volta sola" prima di iniziare (U08) | candidate/RoomList.tsx:22 |
| F39 | Elenco che ricorda i filtri e segna i "nuovo" (U09; manca solo l'aggiornamento automatico, U13) | company/listUrl.ts:11, localstore.ts:19, ListPage.tsx:377 |
| F40 | "Enigmi più difficili" su richiesta e pochi alla volta (U10) | company/OverviewPage.tsx:119-132, pool.ts |
| F41 | Aiuto aggiornato e "Prova la demo" (U12) | company/publicTexts.ts, GamesPage.tsx:12 e 121 |
| F42 | Crea stanza, con modelli pronti e ambienti magazzino e negozio | docs/proposte/crea-stanze.md, server/rooms/custom/, game/engine/ufficio/commercio.ts |
| F43 | Stanze scritte con l'IA, con limiti e interruttore nell'admin | company/ai/, server/routes/company-ai.ts, company/admin/AiPage.tsx |
| F44 | Piani e limiti sul server (era G14) e valore dei piani nell'admin (era G15; pagamenti online esclusi) | server/services/plans.ts, server/routes/company-plan.ts, company/admin/RevenuePage.tsx |
| F45 | Guida con agenti, piano da un annuncio, strumenti in sola lettura, bacheca di esempio | server/agentic/, web/src/guide/, tools/bacheca-lavoro/, docs/agentic-web/prove.md |
| F46 | Demo, guida e pagine pubbliche in inglese | server/rooms/demo/en.ts, game/en.ts, company/landing/texts.ts |
| F47 | Gioco completo senza 3D | git 9cbe924, candidate/IntroScreen.tsx:95 |
| F48 | Elettricista: pezzi da scegliere e montare; un errore pesa di più nelle domande a scelta | git 8d9717a, 2bf9726, 762f5ce |
| F49 | Idraulico e Sistemista giocabili, spenti (NETWORK_ENABLED=1) | server/rooms/registry.ts:28, rooms/network/enabled.ts:8 |
| F50 | Scheda del colloquio e risposta al candidato | git 4985796 |
| F51 | Limiti contati uno alla volta e per visitatore dietro un proxy (codice di R7; resta la prova online, G11) | git 0a84c09, server/middleware/rate-limit.ts:12, docs/deploy.md:54 |
| F52 | Pagine finte Posizioni e Team tolte; docs/todo.md e docs/roadmap.md riallineati (A22) | git d63f3ff |
| F53 | Rifiniture del gioco e dell'area utente U01, U02, U06, U07, U11 (partita intera con 18 conferme perse su 18) | backlog del 22/12, non ricontrollate riga per riga |
| F54 | Decisione umana, richieste del candidato, registro degli accessi, tempo in più (G02-G04, G22) | server/routes/v4.test.ts, company/DecisionPanel.tsx |
| F55 | "Impara giocando": lezioni `luce` e `rete`, in 3D e in 2D (G23) | web/src/learn/, git 844885e |
| F56 | Posizioni e team con ruoli (G05, G06) | company/PositionsPage.tsx, TeamPage.tsx, server/auth/team.test.ts |
| F57 | Annuncio nella home, piano da copiare e stampare, traccia da scaricare, anteprima del link, errori in inglese (I01, I02, I05, I06) | git e4919d0, cb1f810 |
| F58 | Report a fine demo, numeri per stanza, link per gli annunci, consiglio oltre 30 minuti, elenco che si aggiorna (I03, I08-I10, U13) | git d7df2a6, 6c595ff |
| F59 | Guida e roadmap con le novità (I04) | server/agentic/public.test.ts |
| F60 | Gioco Project manager, spento fino alla revisione (R5) | git d067236 |
| F61 | Giochi completi in inglese, spenti con ENGLISH_GAMES (A21) | git b757a81, server/rooms/en.test.ts |
| F62 | Controllo automatico a ogni push, anche su Postgres (T01, T02) | .github/workflows/controlli.yml |
| F63 | Pannelli compatti sui telefoni bassi, pacchi nella stanza dei resi (T03) | git 75a597a |

## Regole delle ondate

Agenti insieme solo su file diversi; i lavori piccoli li fa il cervello. Ogni brief porta: niente commit, niente dipendenze nuove, test su database temporaneo, build in cartella temporanea (web/dist serve il sito acceso), una porta diversa per ogni browser di prova. Nuovo piano dopo 4-5 voci.
