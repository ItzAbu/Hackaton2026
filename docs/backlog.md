# Backlog

Aggiornato il 22/12/2026 (team di ideazione, sera), rileggendo il codice dei tre percorsi: candidato, azienda, amministratore; nessuna prova nel browser. Ultima verifica precedente: tutti e quattro i giochi finiti per intero nel browser col server vero, 18 enigmi su 18. Ultimi test completi: web 301 su 301; server 411 (giochi, punteggi, admin) più 85 (rotte).

Stati: APERTA, IN CORSO, BLOCCATA, FATTA. P0 base o sicurezza, P1 valore per l'azienda, P2 parti mancanti, P3 più avanti. Difficoltà A, M, B. Valore A, M, B.

Regola: BLOCCATA se serve cambiare docs/api-contract.md, docs/room-schema.md o docs/dati.md, salvare dati nuovi, spendere, scrivere testi legali o pubblicare. Le aggiunte v3 sono già nel contratto e in docs/dati.md con l'ok dell'utente: le voci che le applicano non sono bloccate.

Percorsi: `company/` = web/src/company/, `server/` = server/src/, `game/` e `candidate/` = web/src/.

## IN CORSO

- **Crea stanza**, tappa 5 (collegamento di editor e rotte, stanze proprie in "Crea gioco", avviso nel report): un agente sta modificando web/src/company/ e quattro file di web/src/candidate/ (IntroScreen, RoomList, RoomResultScreen, roomsText). Poi tappa 6, partita intera col server vero. Tappe in docs/proposte/crea-stanze.md.
- Ambienti magazzino e negozio.

## PROSSIMA ONDATA

In ordine di valore. Le prove sono righe lette il 22/12: con i file in lavorazione possono spostarsi. Ogni voce resta nei propri file; dopo ogni blocco passa la qa.

| ID | P | Blocco | Diff | Modello | Update e prova | File | Accettazione | Ok utente |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| U01 | P0 | 1 | M | Sonnet | **Una risposta giusta non si perde se cade la rete.** Se il server la registra ma la conferma non arriva, riprovando il candidato riceve "Enigma già risolto" (server/routes/play.ts:282) o "Stanza chiusa" (:121). Il pannello lo mostra come errore (game/puzzles/PuzzlePanel.tsx:130), l'enigma resta aperto, `refresh` aggiorna solo il tempo (candidate/GameScreen.tsx:282) e una stanza risolta può finire con "Tempo scaduto" (:273, :285) | candidate/GameScreen.tsx, game/puzzles/PuzzlePanel.tsx, game/puzzles/vr/VrPuzzlePanel.tsx, test | test con conferma persa: l'enigma diventa risolto senza ricaricare; se era l'ultimo si apre la porta e l'esito è "Stanza completata" | no |
| U02 | P1 | 1 | M | Sonnet | **Chiudere un enigma non cancella aiuti e lavoro fatto.** L'aiuto pagato in punti vive solo nel pannello (PuzzlePanel.tsx:41): richiuso e riaperto, resta "Aiuti usati: 1" senza testo. Si perdono anche codice, collegamenti e ordine (CodeEditor.tsx:26, types-components.tsx:199 e 305, practical.tsx:25), pure con un Esc per sbaglio (PuzzlePanel.tsx:83) | game/puzzles/**, candidate/GameScreen.tsx | apro, chiedo un aiuto, modifico, chiudo, riapro: aiuto e bozza ci sono, anche nel visore; la bozza sta solo in memoria. Dopo una ricarica si perdono ancora: servirebbe il contratto | no |
| U03 | P1 | 2 | M | Sonnet | **Invitare più candidati insieme.** Oggi uno alla volta (company/ListPage.tsx:132-162) e nessun avviso se l'email è già in elenco (server/routes/candidates.ts:51-84) | company/ListPage.tsx, file nuovo per il modulo e il suo test, invite.ts | incollo 20 righe "nome, email", vedo gli errori riga per riga e i doppioni, scelgo il gioco, creo gli inviti e copio o scarico i link; un errore a metà non perde gli altri; rispettato il limite di 30 al minuto (server/middleware/rate-limit.ts:110). Usa la rotta che c'è | no |
| U04a | P1 | 3 | M | Sonnet | **Rinnovare un invito scaduto, server.** Dopo 7 giorni il link muore (server/config.ts:39) e l'invio risponde "L'invito è scaduto" (candidates.ts:236): resta solo cancellare e rifare. L'elenco non riceve la scadenza (candidates.ts:116-133) | server/routes/candidates.ts e test; docs/api-contract.md (cervello) | rinnovo: link nuovo per 7 giorni, quello vecchio non apre più; 409 se la partita è iniziata, 404 per un'altra azienda; `inviteExpiresAt` nell'elenco | **sì, domanda 1** |
| U04b | P1 | 2 | B | Sonnet | **Rinnovare un invito scaduto, pagine.** Un invito scaduto si legge ancora "invitato", con "Copia link" (ListPage.tsx:328-342), conta tra gli "Invitati in attesa" (OverviewPage.tsx:253) e la scheda invita a mandare il link (InviteCard.tsx:101-108) | company/ListPage.tsx, InviteCard.tsx, OverviewPage.tsx, api.ts, types.ts | etichetta "invito scaduto", filtro, pulsante "Rinnova" | dopo U04a; l'etichetta nella scheda del candidato si può fare subito |
| U05 | P1 | 2 | B | Sonnet | **Dire se la prova è stata completata o interrotta.** Chi esce alla prima stanza, o resta fuori dallo schermo intero, risulta "completato" (play.ts:426, format.ts:7); la stanza lasciata a metà resta "in corso" a partita chiusa (company/rooms.ts:49) | company/DetailPage.tsx, DetailExtras.tsx, detail-facts.ts e test | nel dettaglio: "Conclusa prima della fine, 2 stanze su 5" e stanza "interrotta"; con uscita dallo schermo intero senza rientro si dice il fatto, senza giudizi. Dati già nel dettaglio; nell'elenco servirebbe il contratto | no |
| U06 | P1 | 1 | B | Haiku | **Rivedere il riepilogo dopo una ricarica.** A prova finita, chi ricarica o ha chiuso il portatile trova solo "Partita già conclusa" (candidate/CandidateFlow.tsx:79) e perde riepilogo, "Cosa succede adesso" e questionario. `finish` risponde già anche a partita chiusa (play.ts:417-430) | candidate/CandidateFlow.tsx, test | ricaricando a prova finita torna la schermata finale, senza punteggio; se la chiamata non riesce resta il messaggio di oggi | no |
| U07 | P1 | 3 | B | Haiku | **Area utente: stati e scadenze giusti.** Una prova iniziata mostra "Scade tra 6 giorni" (company/candidate/InboxPage.tsx:30 e 38), ma si chiude al massimo dopo il tempo delle stanze più 5 minuti (server/services/game.ts:209). Chi ha giocato fino allo scadere legge "Scaduto" come chi non ha mai aperto l'invito (InboxPage.tsx:13) | company/candidate/InboxPage.tsx | in corso: "Il tempo sta scorrendo: riprendi ora"; prova con data di fine: "Concluso"; "Scaduto" solo per inviti mai giocati | no |
| U08 | P1 | 1 | B | Haiku | **Dire subito quanto dura e che non si può rimandare.** Il totale mostra stanze ed enigmi, non i minuti (candidate/RoomList.tsx:19). "La partita riprende" (IntroScreen.tsx:169) e "Il suo tempo parte quando entri" (RoomResultScreen.tsx:130) fanno pensare a una pausa libera, ma c'è un tempo massimo per tutta la partita (game.ts:84-87 e 209-216) | candidate/RoomList.tsx, IntroScreen.tsx, RoomResultScreen.tsx | prima di iniziare si legge "fino a 50 minuti, da fare in una volta sola", calcolato dalle stanze vere; tra due stanze si dice che la partita ha un tempo massimo | no; dopo Crea stanza |
| U09 | P2 | 2 | M | Sonnet | **Elenco candidati che ricorda e segnala le novità.** Filtri e ordine si perdono aprendo un candidato (ListPage.tsx:38-40), mentre l'admin li tiene nell'indirizzo (admin/CandidatesPage.tsx:41). I risultati nuovi non si notano e si aggiorna a mano (ListPage.tsx:172) | company/ListPage.tsx, localstore.ts, DetailPage.tsx | Indietro e "Torna all'elenco" ritrovano i filtri; "nuovo" sulle prove concluse e non ancora aperte, ricordato solo nel browser; aggiornamento quando si torna sulla scheda | no |
| U10 | P2 | 2 | B | Sonnet | **"Enigmi più difficili" che non blocca la dashboard.** La Panoramica apre fino a 30 dettagli insieme (OverviewPage.tsx:44-52): con il limite di 120 richieste al minuto (rate-limit.ts:109) quattro aperture ravvicinate bastano per l'errore, e un solo errore nasconde tutto. Mostra anche il codice interno dell'enigma (:70) | company/OverviewPage.tsx | si carica solo su richiesta, pochi alla volta; un dettaglio fallito non toglie gli altri; solo titoli leggibili | no |
| U11 | P2 | 3 | B | Haiku | **Admin: gioco e livello corretti.** I giochi composti si vedono solo come ruolo e con "/5" fisso, anche se hanno da 1 a 5 stanze (admin/CandidatesPage.tsx:138-140; server/admin/candidates.ts:78-92). "Scaduto" vale per il tempo di gioco, non per l'invito (:14) | server/admin/candidates.ts, admin.test.ts, company/admin/CandidatesPage.tsx, admin/api.ts; docs/api-sito.md (cervello) | nome del gioco, "stanze risolte 2 su 3", stato "Tempo scaduto" | no |
| U12 | P2 | 2 | B | Haiku | **Aiuto aggiornato e demo a portata di mano.** L'Aiuto parla solo di Sviluppatore ed Elettricista (company/HelpPage.tsx:9): niente giochi e stanze proprie, scadenza di 7 giorni, invito perso. Dai giochi pronti non si può provare nulla (GamesPage.tsx:105-116), ma la demo pubblica esiste (/demo) | company/HelpPage.tsx, GamesPage.tsx | risposte su Crea gioco, Crea stanza, scadenza, schermo intero e telefono; "Prova la demo" sui due giochi che la hanno, con la nota che gli enigmi sono diversi | no; dopo Crea stanza |

**Blocchi in parallelo (nessun file in comune):**
1. **Gioco del candidato** (web/src/candidate/, web/src/game/puzzles/): U01, U02, U06, poi U08. Un agente solo, in quest'ordine.
2. **Area aziende** (web/src/company/, tranne admin/ e candidate/): U03, U05, U09, U10, U12, poi U04b. Parte quando "Crea stanza" è registrata, perché tocca gli stessi file.
3. **Server, area utente e admin** (server/src/, web/src/company/candidate/, web/src/company/admin/): U07, U11, poi U04a con l'ok.

Si può partire subito con U01, U02, U06, U07 e U11.

## DOMANDE PER L'UTENTE

1. **Rinnovo degli inviti (U04):** va bene aggiungere al contratto il rinnovo e la data di scadenza nell'elenco? *Consiglio: sì.* Nessun dato nuovo; il link vecchio smette di funzionare.
2. **Decisione umana (G02):** salviamo esito, motivo e chi ha deciso? *Consiglio: sì*, con tre esiti (avanti, in attesa, non prosegue), motivo breve, cancellazione insieme alla partita e nessun esito proposto dal sistema.
3. **Richieste del candidato (G03):** aggiungiamo "Chiedi una revisione" e "Chiedi la cancellazione"? Oggi l'informativa e la schermata finale le promettono (candidate/EndScreen.tsx:34-37), ma non c'è un pulsante. *Consiglio: sì*, salvando solo tipo, data e stato della richiesta; cancella una persona, non il sistema.
4. **Tempo in più:** l'azienda può dare più tempo a chi lo chiede, scegliendolo nell'invito (per esempio +25% o +50%)? *Consiglio: sì*, senza mai chiedere o salvare il motivo, che può riguardare la salute, e mostrando il tempo concesso accanto al risultato. È un dato nuovo.
5. **Email (G08):** quale servizio usiamo? Senza, inviti, verifica e recupero password non arrivano da soli. *Consiglio: un fornitore con server in Europa e piano gratuito*, provato prima con un solo indirizzo; le chiavi le inserisci tu nel file .env.

## APERTE

| ID | P | Team | Val | Diff | Voce e prova che è aperta | File | Accettazione | Ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A21 | P3 | frontend | B | M | Lingua inglese per i candidati | candidate/, game/ | testi di interfaccia tradotti | enigmi in inglese sono un lavoro a parte |
| A22 | P3 | backend | B | B | docs/todo.md ha 30 voci non spuntate e docs/roadmap.md 17, molte già fatte; ReportsPage segnaposto mai usata (company/SoonPages.tsx:21) | docs/todo.md, docs/roadmap.md, company/SoonPages.tsx | spunte coerenti con questo file, segnaposto tolto | ogni team le sue |
| R5 | P3 | insieme | M | A | Gioco Project manager: manca in server/rooms/registry.ts:15-27 | server/rooms/, game/engine/ | 18 enigmi giocati per intero, spento fino alla revisione | persona del mestiere |
| R7 | P2 | backend | M | M | Riconoscere i visitatori dietro Railway: TRUST_PROXY accetta solo indirizzi precisi (server/config.ts:20-28), altrimenti i limiti per IP valgono per tutto il sito | server/config.ts, docs/deploy.md | due visitatori hanno limiti separati e un IP inventato non passa | serve la prova online |

## BLOCCATE

| ID | P | Team | Val | Diff | Voce | File | Accettazione | Ok necessari |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G02 | P1 | backend | A | M | Decisione umana registrata (esito, motivo, chi), con le note del colloquio oggi solo nel browser (company/DetailExtras.tsx:172); era anche P5 | prisma, server, company | salvata e mostrata, punteggio solo supporto | dato nuovo e contratto |
| G03 | P1 | backend | A | M | Richiesta di revisione e di cancellazione da parte del candidato | server, company/candidate | visibile all'azienda | dato nuovo e contratto |
| G04 | P1 | backend | M | M | Registro degli accessi | prisma, server | chi ha visto cosa | dato nuovo |
| G05 | P2 | backend | A | M | Posizioni (oggi "Presto", company/SoonPages.tsx) | prisma, server, company | CRUD, invito collegato, filtro | contratto, dati nuovi |
| G06 | P2 | backend | A | A | Team con ruoli owner, recruiter, viewer | prisma, server, company | viewer solo lettura | contratto, email dei colleghi in docs/dati.md |
| G08 | P2 | backend | M | B | Email vere degli inviti: codice pronto (server/mail/mailer.ts), manca SMTP_URL | .env | email ricevuta | fornitore, eventuale spesa |
| G10 | P2 | insieme | M | B | "Dati del sito" e "gioco v2" in docs/dati.md ancora da confermare | docs/dati.md | confermati | accordo sui dati |
| G11 | P2 | insieme | A | M | Hosting pubblico fisso (Dockerfile, railway.json, netlify.toml pronti) | — | indirizzo stabile in https | pubblicazione, account, spesa |
| G12 | P2 | insieme | A | B | Contenuti elettrici da ricontrollare da un elettricista | server/rooms/role-elettricista/, server/rooms/demo/ | revisione firmata | persona esterna |
| G13 | P2 | insieme | M | B | Prova su telefoni veri e sul Quest 3 | — | gioco completo | visore e persona; tunnel https su richiesta |
| G14 | P3 | backend | M | M | Piani e limiti sul server (oggi solo listino, company/plans.ts) | prisma, server, company | limiti applicati | decisione commerciale, dato nuovo |
| G15 | P3 | backend | M | M | Guadagni admin (company/admin/RevenuePage.tsx è "Presto") | server/admin, company/admin | entrate dai piani | dopo G14; pagamenti: fornitore e chiavi |
| G16 | P3 | backend | M | B | Cookie Policy e Termini (company/landing/parts.tsx, voci "Presto") | company/landing | bozze riviste | testi legali |
| G17 | P3 | backend | B | B | Contatti e social reali | company/landing | dati forniti dall'azienda | dati dall'utente |
| G19 | P3 | backend | B | M | Informativa personalizzabile per azienda | server, company | con versione | contratto, testi legali |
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
| F22 | Voci A01-A08 e A11-A14: confronto per ruolo, panoramica, CSV, colloquio, dati v3, perché del punteggio, gioco caricato a parte, joystick tolto | web/src/company/, server/src/ |
| F23 | WebXR per Meta Quest 3, provato solo con visore simulato | web/src/game/engine/xr/ |
| F24 | Sicurezza: soluzioni non deducibili, verifica email, cambio password, limiti e IP, recupero password | server/src/auth/, server/src/middleware/ |
| F25 | Nuova grafica (R1) e pagina Developer | docs/design.md, web/src/company/ |
| F26 | Ruoli in un posto solo (R2); gioco Contabile giocabile in prova (R3), spento | server/src/rooms/registry.ts, web/src/game/engine/ufficio/ |
| F27 | Crea e modifica gioco (era G18 e P4b): stanze scelte e ordinate dall'azienda, copia nell'invito | git 414c501, server/routes/custom-games.ts, company/GameEditorPage.tsx |
| F28 | Terzo e quarto ruolo (erano G20, R3, R4 e P7): Contabile e Assistenza clienti giocabili, spenti fino alla revisione | server/rooms/registry.ts:19-21, server/rooms/role-contabile/, role-assistenza/, git 90eccbd |
| F29 | Revoca dell'invito (era G07): "Cancella tutti i dati" rende il link inutilizzabile. Quello che manca è il rinnovo, U04 | server/routes/candidates.ts:251-262, server/services/session.ts:85-88 |
| F30 | Grafica "La linea" su sito, aree e gioco (era R1, R9, R10, P2, P3) | git 4c94768, docs/design.md |
| F31 | Demo con enigmi propri, separati dalle selezioni (era R8 e P4) | git 8780983, server/rooms/demo/rooms.ts |
| F32 | Schermi piccoli, PC lenti, lavagna di pausa del visore (provata col visore simulato), contratto allineato (G09) | git d4eb67b, d2edab5, candidate/GameScreen.tsx:487-510 |
| F33 | "Prova i comandi" prima di iniziare | git 54204a4, candidate/PracticeRoom.tsx |
| F34 | Medie del questionario nell'admin | git 49735d5 |

## Regole delle ondate

Al massimo 2 o 3 agenti insieme, solo per lavori grandi e su file diversi; i lavori piccoli li fa il cervello. Ogni brief porta: niente commit, niente dipendenze nuove, niente npx @claude-flow, test su database temporaneo, build in cartella temporanea (web/dist serve il sito acceso), una porta diversa per ogni browser di prova. Nuovo piano dopo 4-5 voci.

Piccoli resti: nella stanza dei resi dell'Assistenza gli scaffali con enigma mostrano faldoni, non pacchi; su telefono alcuni enigmi con aiuto, errore o codice scorrono ancora di poco.

## In attesa dell'utente
- Le 5 domande qui sopra.
- Un contabile che controlli i contenuti (elenco delle voci dubbie: co-4-02, co-4-05, co-4-06, co-5-01, co-5-04, co-5-07).
- Una persona dell'assistenza clienti che controlli i contenuti (prima as-2-01, as-2-04, as-3-07, as-4-06, as-5-05).
- Un elettricista che controlli il gioco e i 6 enigmi della demo.
- Prova sul Meta Quest 3 vero (sito in HTTPS nella rete di casa) e su telefoni veri.
- Conferma prima di mettere il sito in pubblico: oggi è acceso solo in rete privata.
- Conferma delle scelte provvisorie di Crea stanza (docs/proposte/crea-stanze.md, "Piano di lavoro").
