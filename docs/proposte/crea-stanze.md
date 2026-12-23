# Progetto tecnico: le aziende creano le stanze (passo 2)

Stato (22/12/2026): l'utente ha chiesto di iniziare; darà altre indicazioni. Vale la sezione "Piano di lavoro e formato comune" in fondo, che supera i punti diversi qui sotto. Continua docs/proposte/crea-giochi.md; il passo 1 (giochi composti) era ancora in lavorazione quando è stato letto.

## In breve
- L'azienda sceglie un **ambiente pronto** (una scena del catalogo, con oggetti già al posto giusto) e mette su 1-4 oggetti un'**attività** compilata da lei. Non sposta mobili.
- Le 7 attività interattive **sono già libere dal ruolo**: `PuzzlePanel.tsx:172-178` sceglie la vista da `data.view` e la risposta è controllata per `type` (`rooms/answer.ts`). Mancano salvataggio, modulo e anteprima.
- Le stanze pubblicate **non cambiano mai** e si caricano nello stesso indice in memoria del catalogo: punteggio, risposte e tempi restano come sono.

## 1. Ambienti e posizioni
**Riuso.** Un ambiente = `scene` di una stanza di `ROLE_DEFS` (`rooms/registry.ts`), indicata dal suo id. Sono 20, demo escluse:

| Gruppo | Ambienti (posti per attività = prop `slot`) |
| --- | --- |
| Uffici | `stagista` 3, `junior-dev` 3, `mid-dev` 4, `senior-dev` 4 (sala server), `tech-lead` 4 |
| Cantiere | `el-apprendista` 3, `el-aiuto` 3, `el-qualificato` 4, `el-specializzato` 4, `el-responsabile` 4 |
| Amministrazione | `co-addetto` 3, `co-junior` 3, `co-contabile` 4, `co-senior` 4, `co-responsabile` 4 |
| Servizio clienti | `as-operatore` 3, `as-esperto` 3, `as-specialista` 4, `as-referente` 4, `as-responsabile` 4 |

Contabile e assistenza sono spenti per i contenuti da far rivedere, ma le scene esistono (`engine/ufficio/`): qui si riusano solo quelle, mai i loro enigmi.

**Posizioni sicure.** `layout.test.ts` controlla già, per ogni stanza dei ruoli:
1. il layout esiste nel motore (altrimenti `resolveLayout` ripiega in silenzio su `open-space`);
2. ogni prop sta dentro la stanza, fuori dai mobili (tranne `NO_COLLIDE`) e non sovrapposta ad altre prop (`footprint`, `PROP_SIZE`);
3. dalla partenza (`x 0, z profondità/2 - 1,2`), con raggio 0,3 m e griglia di 0,2 m, si arriva a 2,3 m da ogni prop e dalla porta (il dito arriva a 2,5 m).

**Al salvataggio non serve rifare la geometria:** le posizioni sono quelle già provate dal test. Il server controlla solo che l'ambiente esista, che ogni attività usi un `id` di prop con `slot` di quell'ambiente e che nessun oggetto ne abbia due. Togliere una prop decorativa non crea né sovrapposizioni né blocchi, quindi sarebbe sicuro.
Il test non controlla se un oggetto è coperto alla vista né la presa da telefono e visore: per ogni ambiente resta la prova nel browser.
Lo spostamento libero resta fuori: il server dovrebbe eseguire quei controlli, che oggi leggono `web/src/game/engine/layouts.ts` solo nei test.

**Da liberare nel motore.**
- `RoomScene.tsx:221` accende `RoomLights` se `room.role === "elettricista"`. Per una stanza aziendale in cantiere la condizione giusta è `def.site`, già usata da `Shell.tsx:124`. Per i giochi attuali non cambia nulla, ma CLAUDE.md dice "solo elettricista": va aggiornato.
- Restano legati al ruolo, e va bene: attrezzi in mano (`Hand.tsx:296`), sfondo (`OfficeShell.tsx:31`), testi (`IntroScreen.tsx`). Un ruolo sconosciuto ha già lo sfondo da ufficio.

## 2. Attività
Campi comuni: titolo (3-40 caratteri), testo (10-330), competenza (elenco chiuso di `SKILL_LABEL`, `company/format.ts`), livello 1-5, da 0 a 2 aiuti (max 120), oggetto della stanza. Tempo previsto e 100 punti li mette `rooms/build.ts` in base al livello. I limiti partono dal catalogo attuale (testo più lungo 326, aiuto 120).

| Attività | Campi dell'azienda | Limiti e controlli | Dato pubblico (`data`) | Soluzione (solo server) |
| --- | --- | --- | --- | --- |
| Fili (`wiring`, match) | per ogni filo: colore, etichetta, morsetto giusto | 3-5 fili, 40 caratteri; colore tra i 9 di `wireLook` più giallo-verde; un filo per morsetto | `left`, `right` mescolati, `view` | `pairs` |
| Quadro (`panel`, choice) | etichette degli interruttori, quello giusto | 3-6, 40 caratteri | `options` con id `q1`..., `view` | `optionId` |
| Multimetro (`multimeter`, numeric) | valore, tolleranza, unità | unità V, A, Ω (le sole sulla ghiera, anche mV, kΩ); max 12 cifre (tastierino VR) | `unit`, `view` | `value`, `tolerance` |
| Procedura (`procedure`, sequence) | passi nell'ordine giusto | 3-6, 80 caratteri | `items` mescolati, `view` | `order` |
| Registro (`ledger`, match) | coppie voce e registrazione | 3-5, 65 caratteri | `left`, `right`, `view` | `pairs` |
| Documenti (`documents`, choice) | testi dei fogli, quello giusto | 3-4 fogli, 85 caratteri | `options`, `view` | `optionId` |
| Calcolatrice (`calculator`, numeric) | risultato, tolleranza, unità | max 12 cifre; unità fino a 12 caratteri | `unit`, `view` | `value`, `tolerance` |
| Senza vista (choice, sequence, numeric, match) | come sopra | come sopra | senza `view` | come sopra |

Controlli per tutte:
- **Testi tutti diversi** nella stessa lista (senza contare maiuscole e spazi). Due voci uguali hanno id diversi e `answer.ts` accetta solo una combinazione: il candidato sbaglierebbe pur avendo ragione.
- **Minimo 3 voci** in ordini e coppie: `shuffle.ts` evita sempre l'ordine giusto, con 2 voci resta una sola possibilità.
- Numeri finiti, tolleranza da 0 in su e, con risultato diverso da zero, minore del risultato in valore assoluto. L'anteprima mostra il valore letto: `1.300` vale milletrecento (`puzzles/number.ts`).
- Un solo paragrafo: `.pz-prompt` non mostra gli a capo.
- Il server costruisce `data` con `choice`, `numeric`, `sequence`, `match` di `rooms/build.ts` e non copia mai l'oggetto ricevuto: `toPublicRoom` pubblica `data` per intero.

Da liberare: in `build.ts` gli aiuti sono esattamente due (`hints: [string, string]`), vanno resi da 0 a 2. `procedure` oggi non ha una vista sua (`SequenceInput` ignora `view`): funziona, ma non va promessa come diversa da "Ordine".
Fuori: codice da correggere (15 varianti e versioni accettate per linguaggio), immagini, testo libero, misure dinamiche o circuiti simulati (nel motore non esistono).

## 3. Come leggere gli enigmi dell'azienda
Oggi `findPuzzle` e `getRoom` leggono mappe fisse e sincrone. Le usano, fuori dai test, `answer.ts`, `catalog.ts`, `score.ts`, `services/game.ts`, `results.ts`, `session.ts`, `telemetry/ingest.ts`, `admin/stats.ts` e le rotte `play`, `portal`, `company-games`, `custom-games`.

| | A. Gioco passato come parametro | B. Stanze pubblicate nello stesso indice (**consigliata**) |
| --- | --- | --- |
| Come | si carica il gioco della partita dal database e lo si passa a tutte le funzioni | una funzione aggiunge le stanze pubblicate a `ROOMS_BY_ID`, `PUZZLES_BY_ID`, `ROOM_OF_PUZZLE`; i lettori restano sincroni |
| Codice toccato | circa 12 file più i test, compresi punteggio e tempi | `registry.ts`, `catalog.ts`, `app.ts`, un file nuovo |
| Versioni | servono copie o join | l'id della stanza **è** la versione |
| Rischio | regressioni sui giochi attuali | memoria e istanze non aggiornate |
| Limite | nessuno | poche migliaia di stanze (stima 5-10 KB l'una) |

**Perché B regge.**
- *Versioni:* una stanza pubblicata è immutabile. Modificarla crea una riga con un id nuovo. `Candidate.gameId` e `Session.roomId` contengono già l'elenco degli id (`<ruolo>:<id>,<id>`): inviti, partite iniziate e risultati vecchi restano sulla loro versione. `/reports` conta già le altre versioni (`otherVersions`).
- *Più istanze:* su Netlify ogni istanza ha la sua memoria (`functions/api.mts`), quindi caricare solo all'avvio non basta. Un hook in `app.ts` sulle rotte `/api` che leggono giochi carica le stanze con `publishedAt` dopo l'ultima lettura, meno 60 secondi di margine: una query indicizzata per richiesta.
- *Errore del database:* la richiesta deve fallire. Se proseguisse, `isLegacySession` prenderebbe la partita per una vecchia `dev-1` e darebbe un **risultato vuoto senza errori** (`legacyResult`).
- *Riga rovinata:* si salta e si registra l'id nei log, senza bloccare gli altri giochi.

**Punti da toccare.**
- Le stanze aziendali **non** entrano in `ALL_ROOMS`, altrimenti `roleRoomIds("elettricista")` le aggiungerebbe al gioco standard di tutti. `roleRoomIds` le accetta solo nel ramo dei giochi composti.
- `Room` riceve `companyId`. L'indice è comune: il controllo di proprietà va in `POST` e `PUT /custom-games`, l'unico punto da cui una stanza entra in un gioco.
- Senza `pick` si usano tutti gli enigmi (`pickPuzzleIds`): salta la regola "una pratica e una teorica", giusto per stanze scritte a mano. L'oggetto scelto va in `prop.puzzleId`, già gestito da `toPublicRoom`.
- Il livello della stanza è il massimo tra le sue attività: `results.ts` lo usa per `levelReached`.
- Mestieri nuovi: voce `personalizzato` in `ROLE_DEFS` (`rooms: []`, `usesLanguages: false`, `available: false`). `isRoleId` la rifiuta, quindi vanno adeguati `gameBody` e `findActiveGame` (`custom-games.ts`), `reportQuery` (`company-games.ts`), `RoleId` e `ROLE_LABEL` nel web. Un gioco che contiene anche stanze nostre resta del loro ruolo.

Passare ad A solo se le stanze pubblicate superano qualche migliaio o se la query pesa sui tempi di risposta (oggi non misurati).

## 4. Dati, API, sicurezza
**Tabella `CustomRoom`:** `id`, `companyId` (cancellazione a cascata), `rootId` (prima versione), `title`, `draft` (JSON dei campi compilati), `content` (JSON della `Room` finale, vuoto in bozza), `publishedAt` (indice), `archivedAt`, `createdAt`. Una riga per versione. Nessun dato personale: va comunque scritto in docs/dati.md. Gli id di stanza ed enigma devono stare in 40 caratteri (`telemetry/schema.ts`): `az-<cuid>` e `az-<cuid>-p4` ci stanno.
`content` si calcola una volta sola, alla pubblicazione: se domani cambia `shuffle.ts`, le partite in corso non cambiano.

**API** (`/api/company`, token azienda, da aggiungere a docs/api-sito.md):

| Rotta | Fa |
| --- | --- |
| `GET /room-templates` | ambienti: id, nome, layout, oggetti con posto libero. Mai enigmi |
| `GET /custom-rooms`, `GET /custom-rooms/:id` | elenco e dettaglio delle proprie, con le proprie soluzioni |
| `POST /custom-rooms`, `PUT /custom-rooms/:id` | crea o modifica una bozza; su una pubblicata `PUT` crea la bozza della versione dopo |
| `POST /custom-rooms/:id/publish` | controlli completi, conferma sui contenuti, calcolo di `content` |
| `DELETE /custom-rooms/:id` | archivia: sparisce dalle scelte, le partite continuano |

**Sicurezza.**
- Soluzioni: solo all'azienda proprietaria. Al candidato arriva `toPublicRoom`. Il test "mai solution, accepted, hints" di `catalog.test.ts` va ripetuto su una stanza aziendale.
- Aziende separate: ogni query filtra per `companyId`; stanza altrui = 404, come in `custom-games.ts`.
- Testo semplice: zod `.strict()`, senza caratteri di controllo né `<` `>`. In `web/src` non c'è `dangerouslySetInnerHTML`: React mostra i testi come testo.
- Limiti: 1-4 attività (non oltre i posti dell'ambiente), tempo 3-20 minuti (il catalogo va da 6 a 14), 30 stanze attive per azienda, `bodyLimit` 32 KB, `companyCreateLimit` già esistente. Avviso, non blocco, se la somma dei tempi previsti supera il tempo della stanza.

**Contenuti vietati:** dati personali, salute, opinioni politiche o religiose, sindacato, famiglia e gravidanza, orientamento, età, origine.
- Alla pubblicazione l'azienda conferma che le attività riguardano la mansione e non chiedono nulla di questo. Si salva la data, che coincide con `publishedAt`.
- Un elenco di parole ("incinta", "religione", "sindacato"...) fa comparire un **avviso** accanto al campo. Non blocca: "malattia" è lecita in una prova sulle buste paga. Non sostituisce la lettura di una persona.
- Le risposte sono chiuse e il server salva solo l'esito (`play.ts`): il candidato non può scrivere dati personali in una prova.
- Il report dice "Prove scritte dall'azienda, non verificate da SkillEscape". Il pulsante "Segnala questa prova" per il candidato oggi non esiste: è un dato nuovo, da concordare.

## 5. Tappe
| # | Contenuto e file | Diff. | Prova alla fine |
| --- | --- | --- | --- |
| 1 | **Indice con stanze aziendali:** `schema.prisma`, `rooms/types.ts`, `registry.ts`, `catalog.ts`, `rooms/company-rooms.ts` (nuovo), `app.ts` | A | una stanza inserita dal test si gioca fino al punteggio; una seconda istanza la vede; i giochi attuali passano gli stessi test |
| 2 | **Scrittura e pubblicazione:** `build.ts` (aiuti 0-2), `routes/custom-rooms.ts` (nuovo), `custom-games.ts`, `company-games.ts`, docs/api-sito.md, docs/dati.md | M | per ogni attività: giusta accettata, sbagliata no, doppioni rifiutati; azienda B riceve 404; modificata dopo l'inizio, la partita non cambia |
| 3 | **Modulo guidato:** `web/src/company/` (pagina nuova, `routes.tsx`, `api.ts`, `types.ts`, `format.ts`), una scheda per attività | M | da tastiera e da telefono si crea e pubblica una stanza con fili e calcolatrice |
| 4 | **Anteprima 3D:** `RoomScene` e `PuzzlePanel` con dati in memoria, come `candidate/PracticeRoom.tsx` (in lavorazione), e `RoomScene.tsx:221` | M | l'azienda gioca la bozza senza creare candidati né punteggi; cantiere con luci giuste |
| 5 | **Report e prova completa:** avviso "scritte dall'azienda" in dettaglio, confronto e report | B | invito, partita, punteggio e report nel browser; poi visore e telefono |

Ordine: 1, 2, poi 3 e 4 (file diversi), poi 5. Per una demo rapida, nelle tappe 2 e 3 bastano fili, quadro e calcolatrice: le altre usano gli stessi tre tipi di risposta, più `sequence`.

**Rischi.**
- *Hook di caricamento saltato su una rotta:* risultati vuoti senza errori. Va messo una volta sola in `app.ts` e coperto da un test con l'indice vuoto.
- *Prove sbagliate o troppo facili:* i punteggi non sono confrontabili tra aziende. Percentili solo a parità di gioco.
- *Tentativi illimitati:* con 3 voci si arriva alla soluzione per tentativi, con almeno il 30% dei punti (`puzzlePoints`). Succede già oggi; il modulo consiglia 4 voci.
- *Visore:* le voci lunghe finiscono su due righe piccole e oltre si tagliano (`vr/drawPanel.ts`). I limiti di lunghezza vanno provati lì.
- *Discriminazione:* un'azienda può scrivere prove non legate alla mansione. Conferma e avviso riducono il rischio, non lo tolgono.

## Decisioni per il cliente
1. **Ambienti:** solo scene pronte o anche spostare gli oggetti? *Consiglio: scene pronte.* Sempre giocabili e nessun editor 3D da costruire.
2. **Mestieri nuovi:** stanze solo per i ruoli che abbiamo o anche per altri (magazzino, cucina)? *Consiglio: anche altri*, con il ruolo "personalizzato"; l'aspetto resta uno dei 20 ambienti.
3. **Controllo dei contenuti:** basta la conferma dell'azienda o approva l'amministratore? *Consiglio: conferma, avvisi e scritta nel report*; approvazione solo se arrivano segnalazioni.
4. **Primo rilascio:** tutte le attività o tre? *Consiglio: tre (fili, quadro, calcolatrice)*, poi le altre senza cambiare dati né API.

## Piano di lavoro e formato comune (22/12/2026)
**Deciso dall'utente:** l'azienda crea l'ambiente e i giochi interattivi. Quindi sceglie anche gli arredi, su punti fissi e già provati (niente spostamento libero).
**Scelte provvisorie del cervello, da confermare:** mestieri nuovi con il ruolo "personalizzato"; conferma dell'azienda sui contenuti, senza approvazione dell'admin; tutte le attività elencate, perché usano gli stessi quattro tipi di risposta.

| Tappa | Contenuto | Quando |
| --- | --- | --- |
| 1 | Ambienti con punti sicuri, controllo della bozza e trasformazione in stanza (funzioni pure, server/src/rooms/custom/) | FATTA |
| 2 | Editor web: ambiente, arredi, attività, controlli (web/src/company/room-editor/) | FATTA |
| 3 | Anteprima 3D giocabile dell'azienda (web/src/company/room-preview/) | FATTA |
| 4 | Tabella, indice delle stanze pubblicate, rotte | FATTA |
| 5 | Collegamento editor e rotte, stanze proprie dentro "Crea gioco", avviso nel report | fatto |
| 6 | Partita intera col server vero, telefono, visore | partita intera nel browser fatta (3 stanze, 8 attività, 10 su 10); restano telefono e visore veri |

**Bozza (`RoomDraft`)**, uguale su server e web:
```ts
type ActivityKind = "wiring" | "ledger" | "panel" | "documents" | "choice" | "multimeter" | "calculator" | "procedure" | "network";
interface ActivityBase { title: string; prompt: string; skill: string; level: number; hints: string[] } // hints 0-2, level 1-5
type Activity = ActivityBase & (
  | { kind: "wiring" | "ledger"; pairs: { left: string; right: string }[] }   // coppie giuste
  | { kind: "panel" | "documents" | "choice"; options: string[]; correct: number } // indice di quella giusta
  | { kind: "multimeter" | "calculator"; value: number | null; tolerance: number; unit: string }
  | { kind: "procedure"; steps: string[] }                                    // ordine giusto
  | { kind: "network"; system: "electric" | "water"; nodes: { id: string; type: string; cell: number; label?: string }[];
      links: { from: string; to: string; material: string }[]; materials: string[] }); // links: la rete giusta posata dall'azienda
interface RoomDraft { title: string; environment: string; timeLimitMin: number; items: { point: string; prop: string; activity?: Activity }[] }
```
**Campi non ancora compilati:** testi vuoti, `correct: -1`, `value: null` (il tipo è `number | null`). `level` c'è sempre, da 1 a 5. Sono errori di pubblicazione, non di salvataggio.
**Ambiente** (`GET /api/company/room-environments`):
```ts
interface RoomEnvironment { id: string; name: string; description: string; layout: string; width: number; depth: number;
  points: { id: string; label: string; x: number; z: number; rotationY: number; props: { type: string; name: string; kinds: ActivityKind[] }[] }[] }
```
**Impianti (`network`), spenti finché il web non ha parete 3D e pannello 2D** (`NETWORK_ENABLED` in server/src/rooms/network/enabled.ts). Solo sull'arredo `install-wall` ("Parete per impianti"), nei punti di cantiere (parete sinistra), ufficio (a sinistra, verso la porta) e magazzino (ai lati della porta). Da 2 a 8 componenti, uno per posto (0-7), etichetta fino a 24 caratteri; da 1 a 6 materiali, compresi quelli usati; da 1 a 24 collegamenti, nessuno che finisca in una giunzione. I problemi stanno su `nodes`, `nodes.<i>.label`, `materials` e `links`. Regole del controllo: docs/proposte/impianti.md.
**Problemi della bozza:** `{ path: string; message: string; level: "error" | "warning" }[]`, con `path` come `items.2.activity.options.1`. Una bozza con errori si può salvare, non pubblicare.
**Rotte della tappa 4** (token azienda, sotto `/api/company`): `GET /room-environments`; `GET | POST /custom-rooms`; `GET | PUT | DELETE /custom-rooms/:id`; `POST /custom-rooms/:id/publish`; `POST /custom-rooms/preview` body `{ draft }` → stanza pubblica come la riceve il candidato; `POST /custom-rooms/preview/answer` body `{ draft, puzzleId, answer }` → `{ correct }`. L'anteprima non salva nulla.
**Limiti:** quelli della sezione 2; da 1 a 6 attività, avviso sotto 3; tempo 3-20 minuti; al candidato non arrivano mai soluzioni né aiuti.
