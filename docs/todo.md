# TODO del progetto

> Elenco del 17/12, non più aggiornato: le voci aperte stanno in [backlog.md](backlog.md).

Lista unica per i due team. Ogni team spunta solo le proprie voci (`- [x]`). Le voci marcate **contratto** richiedono di cambiare `docs/api-contract.md` o `docs/room-schema.md` su main, con l'accordo di tutti e due.

Priorità: **P1** serve per la demo, **P2** rende il prodotto credibile, **P3** dopo l'hackathon.

---

## Frontend (web/, tranne web/src/company)

### Esperienza del candidato: aspetto e chiarezza
- [ ] P1 · Pagina d'ingresso `/play/:token` con un'intestazione curata: logo e nome del prodotto, nome dell'azienda che invita, ruolo, durata, numero di enigmi, in una card ben impaginata invece del testo semplice.
- [ ] P1 · Avanzamento a passi visibile in alto: 1 Informativa → 2 Istruzioni → 3 Prova → 4 Fine.
- [ ] P1 · Informativa: testo completo in un riquadro scorrevole, sintesi in tre colonne con icone SVG ("Cosa misuriamo", "Cosa non raccogliamo", "Chi vede e per quanto"), casella di consenso ben evidente.
- [ ] P1 · Istruzioni: piccola animazione o illustrazione SVG dei comandi (clic sugli oggetti, zoom, uscita dall'enigma), pulsante "Prova i comandi" prima di far partire il tempo.
- [ ] P1 · HUD di gioco: timer ben leggibile che diventa arancione negli ultimi 5 minuti e rosso nell'ultimo; contatore "enigmi risolti 2/5" con cinque indicatori; pulsante "Termina prova" con conferma.
- [ ] P1 · Pannelli degli enigmi: titolo e livello (1-5) in evidenza, codice con numeri di riga ed evidenziazione della sintassi (CSS), riscontro chiaro su risposta giusta o sbagliata (colore e icona), aiuti in una sezione richiudibile che dice che contano nella valutazione.
- [ ] P1 · Schermata finale: ringraziamento, enigmi risolti e durata, cosa succede adesso ("l'azienda ti contatterà; puoi chiedere spiegazioni e la cancellazione dei dati"), nessun punteggio.
- [ ] P2 · Pagina iniziale `/` per chi arriva senza link: presentazione del prodotto, "Sei un candidato? Usa il link ricevuto", "Sei un'azienda? Accedi" (→ `/company/login`).
- [ ] P2 · Pagine di errore curate: link scaduto, dati cancellati (410), prova già conclusa, server non raggiungibile con "Riprova".
- [ ] P2 · Texture della Sala server generate dal Mac (`muro-sala-server`, `pavimento-sala-server`) e qualche poster in `docs/assets.json`.
- [ ] P2 · Accessibilità: navigazione da tastiera negli enigmi, focus visibile, testi alternativi, rispetto di `prefers-reduced-motion`.
- [ ] P2 · Avviso su mobile: la prova è pensata per computer, si può continuare con prestazioni ridotte.
- [ ] P3 · Componenti condivisi in `web/src/shared/` (pulsanti, card, badge, campi): la pagina admin li userebbe al posto dei propri.
- [ ] P3 · Lingua inglese per i candidati internazionali.

### Qualità
- [ ] P1 · Correggere gli 8 errori di `npm run lint` (GameScreen, CameraRig, RoomScene, PuzzlePanel, telemetry/index).
- [ ] P1 · Prova completa nel browser contro il server vero: consenso → 5 enigmi → fine → dettaglio nella pagina admin.
- [ ] P2 · Suddividere il bundle (avviso chunk > 500 kB): caricare three.js solo nella schermata di gioco.

---

## Backend (server/ e web/src/company)

### Pagina admin
- [x] P1 · Accesso e registrazione, elenco candidati, dettaglio con grafici, cancellazione dati.
- [x] P1 · Struttura da prodotto: menu laterale, panoramica, catalogo giochi, privacy, aiuto.
- [x] P1 · Panoramica con indicatori: candidati invitati, in corso, completati, tasso di completamento, punteggio medio, durata media, attività recente.
- [x] P1 · Elenco candidati con ricerca, filtro per stato, ordinamento, barra di avanzamento degli enigmi.
- [x] P1 · Dettaglio candidato a schede (Riepilogo, Enigmi, Metriche, Timeline) e versione stampabile.
- [ ] P2 · Pagine "Presto disponibile" da rendere vere: Crea gioco, Modifica gioco, Posizioni, Report, Team, Impostazioni.

### Server: funzioni nuove
- [ ] P2 · **contratto** · `GET /games` e `GET /games/:id`: catalogo per le aziende (enigmi, livelli, competenze, tempi; mai soluzioni). Oggi la pagina Giochi usa dati statici.
- [ ] P2 · **contratto** · Posizioni: `POST/GET /positions`, candidati collegati a una posizione, classifica per posizione.
- [ ] P2 · **contratto** · Rinvio e revoca dell'invito: `POST /candidates/:id/resend`, `POST /candidates/:id/revoke`.
- [ ] P2 · **contratto** · Esportazione CSV del risultato di un candidato e dell'elenco (solo punteggi e metriche, non eventi grezzi).
- [ ] P2 · Invio del link via email (oggi si copia a mano) con un servizio configurato nel `.env`.
- [ ] P3 · **contratto** · Crea e modifica gioco: `POST/PUT /games` con enigmi, soluzioni (salvate solo sul server), aiuti, tempi; validazione con lo schema di `docs/room-schema.md`.
- [ ] P3 · **contratto** · Team: più utenti per azienda con ruoli (amministratore, selezionatore).
- [ ] P3 · **contratto** · Testo dell'informativa personalizzabile per azienda, con versione.
- [ ] P3 · Seconda stanza (Archivio, ruolo Contabile) quando il motore la supporta.

### Server: qualità e sicurezza
- [x] P1 · Test dei casi limite e del tempo scaduto (G01, G02): 66 test verdi.
- [x] P1 · Dati demo (inventati) per la presentazione: `npx tsx prisma/seed-demo.ts` da server/
- [ ] P2 · Revisione di sicurezza con l'agente `revisore` prima del merge finale.
- [ ] P2 · Campi facoltativi delle prop `rotationY` e `label` nel catalogo (richiesta del frontend).
- [ ] P3 · Database Postgres e avvio con Docker per un'installazione vera.
