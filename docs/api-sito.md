# API del sito (portale candidato, amministrazione, recensioni)

Queste API le usa **solo** il sito del team backend (`web/src/company/**`): il gioco del frontend non le chiama.
Per questo non stanno in `docs/api-contract.md`, che resta il contratto tra i due team e non cambia.
Convenzioni uguali al contratto: JSON, errori `{ "error": "<codice>", "message": "..." }`, date ISO 8601,
token JWT in `Authorization: Bearer <token>`.

## Le quattro parti del sito

| Parte | Percorsi web | Chi | Token |
| --- | --- | --- | --- |
| 1. Sito pubblico | `/`, `/privacy`, `/help` | chiunque | nessuno |
| 2. Area aziende | `/company/**` | aziende clienti | `companyToken` (role `company`) |
| 3. Portale candidato | `/candidate/**` | candidati con account | `candidateToken` (role `candidate`) |
| 4. Amministrazione | `/admin/**` | proprietario del servizio | `adminToken` (role `admin`) |

Il gioco resta su `/play/<token>` (frontend). Un token di un ruolo dà 401 sulle API degli altri ruoli.
Chiavi di localStorage separate: `companyToken`, `candidateToken`, `adminToken`.

## Email

- Il server manda email solo se `SMTP_URL` è impostata (`.env`). Mittente: `MAIL_FROM`.
- Senza SMTP, o se l'invio non riesce, il messaggio va tra le richieste dell'amministratore (`GET /api/admin/pending-mail`) e la risposta lo dice (`emailSent: false`). Vale anche in locale.

## Login unico — `POST /api/login`

Una sola pagina di accesso per tutti. Body `{ "email", "password" }` (email senza spazi e in minuscolo, password 1-200).
200 → solo i token validi: `{ "admin"?: "...", "company"?: "...", "candidate"?: "..." }`.
- Se email e password sono di un amministratore: solo `admin` (4 ore).
- Altrimenti `candidate` se la password è quella dell'account utente; `company` se è quella dell'azienda con quella email, oppure se l'account autenticato possiede un'azienda. Il cambio password dell'azienda (`POST /api/auth/password`) aggiorna anche l'account proprietario; le due password possono differire solo se l'azienda non è collegata a quell'account.
- 401 unauthorized "Email o password non corretti" · 429 (5 al minuto per email).

### Recupero password
- `POST /api/password/forgot` body `{ "email" }` → 200 `{ "mailAvailable": boolean }`, uguale per email registrate e no (`mailAvailable` dice solo se il server può spedire email) · 429 (3 all'ora per email). Il link `<WEB_URL>/reset?code=...` vale un'ora (48 ore senza SMTP, perché lo manda l'amministratore) e una volta sola.
- `POST /api/password/reset` body `{ "code", "newPassword" }` (10-200) → 204 · 400 link non valido, scaduto o già usato · 429. Aggiorna l'account e l'azienda che possiede.
- Gli amministratori non hanno recupero: la password si reimposta con `npm run admin:create`. Le sessioni già aperte si chiudono.

È l'unico login: gli endpoint di login per ruolo sono stati rimossi (404).

## 3. Portale candidato — `/api/candidate`

L'account è facoltativo: si può sempre giocare col solo link. Un invito compare nel portale se:
- è stato **riscattato** dal candidato col link o il QR (`POST /invites/claim`), oppure
- la sua email coincide con quella dell'account **e l'email è verificata** (senza verifica chiunque potrebbe registrarsi con l'email altrui e vedere i suoi inviti).

### POST /api/candidate/register
Body `{ "name": "Mario Bianchi", "email": "mario@example.com", "password": "almeno-10-caratteri" }`
(name 1-100, password 10-200). Manda l'email di verifica.
201 `{ "token": "...", "account": Account, "emailSent": true }` · 400 validation_error · 409 conflict (email già registrata) · 429.

`Account` = `{ "id", "name", "email", "emailVerified": false, "createdAt" }`

### POST /api/candidate/login — RIMOSSO (404): usare POST /api/login (risposta `{ candidate }`).

### GET /api/candidate/me → 200 `{ account }` · 401

### POST /api/candidate/verify (token)
Body `{ "code": "<codice dal link dell'email>" }`. Il codice vale solo per l'account collegato: chi riceve l'email per un account creato da altri non può confermarlo aprendo il link.
200 `{ "verified": true }` · 400 validation_error (codice errato, scaduto dopo 48 ore o di un altro account) · 401 senza accesso · 409 conflict se già verificata.
Link nell'email: `<WEB_URL>/candidate/verify?code=<codice>`. Senza accesso la pagina passa dal login (`?next=/candidate/verify`) e tiene il codice in sessionStorage, mai nell'indirizzo del login.

### POST /api/candidate/verify/resend (token) → 200 `{ emailSent }` · 409 conflict se già verificata · 429 (max 3 all'ora).

### GET /api/candidate/invites (token)
200 `{ "invites": [Invite] }`, dal più recente.
```json
{
  "id": "ck...",
  "companyName": "Demo Srl",
  "roomTitle": "Stanza dello sviluppatore",
  "status": "invited | consented | in_progress | completed | expired | company_closed",
  "invitedAt": "2026-12-17T10:00:00.000Z",
  "expiresAt": "2026-12-24T10:00:00.000Z",
  "finishedAt": null,
  "playUrl": "/play/<token>"
}
```
`playUrl` c'è solo se lo stato è `invited`, `consented` o `in_progress`; per `completed`, `expired` e `company_closed` (azienda chiusa, partita mai iniziata) è `null`.
Il candidato **non** vede punteggio né metriche: le vede solo l'azienda (docs/dati.md).

### POST /api/candidate/invites/claim (token)
Body `{ "link": "https://.../play/<token>" }` oppure `{ "link": "<token>" }`.
200 `{ "invite": Invite }` · 404 not_found (token sconosciuto) · 410 invite_expired (cancellato) ·
409 conflict (già collegato a un altro account).

### DELETE /api/candidate/me (token)
Cancella account e recensione; gli inviti restano all'azienda ma vengono scollegati. 204 · 409 `conflict` se l'account gestisce un'azienda ancora aperta.

### GET /api/candidate/review · PUT /api/candidate/review (token)
Body PUT `{ "rating": 1-5, "comment": "facoltativo, max 1000" }` → 200 `{ "review": Review }`.
PUT solo se l'account ha almeno un invito `completed` o `expired` (chi ha usato il servizio), altrimenti 403 forbidden.
GET → 200 `{ "review": Review | null }`.
`Review` = `{ "rating", "comment", "createdAt", "updatedAt" }`

## 2. Aggiunte all'area aziende

### GET /api/candidates/:id/qr (token azienda)
200 `image/svg+xml`: QR code del link d'invito (`<WEB_URL>/play/<token>`). 404 se non è dell'azienda. 410 se il candidato è già concluso o scaduto non serve: si risponde comunque col QR.

### POST /api/candidates/:id/send (token azienda)
Manda per email l'invito (link e istruzioni) all'indirizzo del candidato. 200 `{ "emailSent": true|false }` · 404 · 409 conflict se l'invito è scaduto e la partita non è iniziata · 429 (max 5 all'ora per candidato).

### GET /api/company/review · PUT /api/company/review (token azienda)
Come per il candidato; PUT consentito sempre (l'azienda è cliente). Nessun vincolo di completamento.

### PATCH /api/auth/me (token azienda)
Body `{ "name": string }` (spazi tolti, 1–120 caratteri). 200 `{ "company": { id, name, email } }` · 400 nome vuoto · 401.

### POST /api/auth/password (token azienda)
Body `{ "currentPassword": string, "newPassword": string }` (nuova: almeno 10, massimo 200 caratteri). Aggiorna insieme la password dell'azienda e quella dell'account utente proprietario, se esiste. 200 `{ company, candidate? }` con i token nuovi · 400 `invalid_password` se la password attuale non è corretta, o validazione · 401 · 429 (max 5 al minuto per sessione). Le altre sessioni già aperte si chiudono.

## 4. Amministrazione — `/api/admin`

Gli amministratori si creano solo con lo script `npm run admin:create` (legge `ADMIN_EMAIL` e `ADMIN_PASSWORD` dal `.env`),
mai dalla pagina. L'amministratore vede **dati aggregati e anagrafica delle aziende clienti**, non nomi, email o risultati dei candidati.

### POST /api/admin/login — RIMOSSO (404): usare POST /api/login (risposta `{ admin }`, 5 al minuto per email in totale). Token valido 4 ore.
### GET /api/admin/me → 200 `{ admin }`

### GET /api/admin/overview?days=30 (days 7-365, default 30)
```json
{
  "totals": { "companies": 12, "candidateAccounts": 40, "invites": 310, "started": 250, "completed": 201, "interrupted": 12, "reviews": 18 },
  "rates": { "startRate": 0.81, "completionRate": 0.8 },
  "avgDurationSec": 845,
  "avgScorePct": 0.62,
  "series": [ { "date": "2026-12-17", "companies": 1, "invites": 9, "started": 7, "completed": 6 } ],
  "devices": { "desktop": 180, "mobile": 15, "tablet": 6, "unknown": 49 },
  "rooms": [ { "roomId": "dev-1", "title": "...", "started": 250, "completed": 201, "avgScorePct": 0.62 } ],
  "ratings": { "company": { "count": 8, "avg": 4.4 }, "candidate": { "count": 10, "avg": 4.1 } },
  "feedback": { "count": 12, "clarity": 4.2, "difficulty": 3.1, "controls": 4.4 },
  "demo": { "started24h": 7 },
  "puzzlesToReview": [ { "puzzleId": "...", "title": "...", "room": "...", "seen": 24, "solvedRate": 0.25, "avgWrong": 2.1, "avgHints": 1.3 } ]
}
```
Tutti i numeri escludono l'azienda della demo pubblica (`DEMO_COMPANY_EMAIL`), contata solo in `demo.started24h`. `interrupted`: prove chiuse dal candidato prima della fine, fuori da `completed`. Totali, stanze ed enigmi sono di sempre; `days` cambia solo `series` e `devices`.
`puzzlesToReview`: i 15 enigmi meno risolti tra quelli visti in almeno 5 partite chiuse, senza le stanze scritte dalle aziende.
`feedback`: medie del questionario finale su tutte le partite, voti 1-5; `null` con meno di 5 risposte.
`series` ha un elemento per ogni giorno del periodo (anche a zero). `avgScorePct` è la media di punti/massimo sulle sessioni concluse (`null` se nessuna).

### GET /api/admin/companies?q=&sort=createdAt|invites|lastActivity
200 `{ "companies": [ { "id", "name", "email", "createdAt", "invites", "started", "completed", "lastActivityAt", "rating": 4 | null } ] }` (max 500).

### GET /api/admin/companies/:id
200 `{ "company": {...come sopra}, "series": [...ultimi 30 giorni come overview], "rooms": [...] }` · 404. Nessun dato dei singoli candidati.

### GET /api/admin/reviews?author=company|candidate|all&rating=1-5
200 `{ "reviews": [ { "id", "authorType", "authorLabel", "rating", "comment", "createdAt", "updatedAt" } ], "summary": { "count", "avg", "distribution": { "1": 0, "2": 1, "3": 2, "4": 5, "5": 10 } } }`.
`authorLabel`: nome dell'azienda per le aziende, `"Candidato"` per i candidati (pseudonimo: niente nome né email).

### GET /api/admin/content/:id (token admin)
`id`: `market` | `business-plan` | `updates` | `developer`. Contenuti riservati, letti da `server/src/admin/content/<id>.json`. Risposta con `Cache-Control: no-store`.
200:
```json
{
  "updatedAt": "2026-12-22",
  "summary": "...",
  "sections": [
    {
      "id": "...", "title": "...", "text": "...",
      "figures": [ { "label": "...", "value": null, "unit": "...", "kind": "dato|ipotesi|calcolo", "source": "...", "url": null, "date": "...", "reliability": "alta|media|bassa" } ],
      "table": { "columns": ["..."], "rows": [["..."]] }
    }
  ]
}
```
`value` è un numero o `null`; `url` è `https://...` o `null`; `table` può essere `null`.
401 (senza token o token di un altro ruolo) · 404 `not_found` (id sconosciuto).

### Abbonamenti (24/12/2026)
`Piano` = `{ plan: "starter|pro|enterprise", planStatus: "active|suspended", planRenewsAt: "2027-04-30" | null, planRequested: "pro" | null, aiEnabled, aiRequested, resetsOn: "2027-01-01", usage: { invites, games, rooms, aiCreations } }`, dove ogni consumo è `{ used, max }` e `max: null` vuol dire senza limite.

- `GET /api/company/plan` (token azienda) → 200 `Piano`.
- `POST /api/company/plan/request` (token azienda) body `{ plan }` → 200 `Piano` con `planRequested`. Non cambia il piano. 409 `conflict` se è già il suo piano. Con `{ ai: true }` chiede la nostra IA (`aiRequested`); 409 se è già attiva. La richiesta si chiude quando l'amministratore cambia `aiEnabled`.
- `GET /api/admin/companies` e `/api/admin/companies/:id`: ogni azienda ha anche i campi di `Piano`. Il dettaglio ha `planChanges: [ { id, field, before, after, changedBy, createdAt } ]`, le ultime 100 modifiche, dalla più recente.
- `PATCH /api/admin/companies/:id/plan` body con uno o più di `{ plan, planStatus, planRenewsAt: "AAAA-MM-GG" | null, aiEnabled, planRequested: null }` → 204. `planRequested: null` chiude la richiesta; assegnare il piano chiesto la chiude da solo. Lo storico registra solo ciò che cambia. 400, 404, 409 se un'altra modifica arriva nello stesso momento.
- `GET /api/admin/subscriptions` → 200 `{ plans: [ { plan, name, active, suspended, yearlyValueEur } ], yearlyValueEur, renewals: [ { id, name, plan, planRenewsAt } ] }`. Il valore annuo è quello dei piani attivi assegnati, non un incasso. `renewals`: attivi, con rinnovo entro 30 giorni o già passato. Fuori le aziende chiuse e quella della demo.

### La nostra IA per le aziende (24/12/2026)
Modello e chiave del sito (`AGENTIC_LLM_*`), creazioni contate dal piano. Una creazione è una stanza chiesta o una attività riscritta.

- `GET /api/company/ai` (token azienda) → 200 `{ problem: { error, message } | null, left, resetsOn }`. `problem` dice perché adesso non si può usare; `left` sono le creazioni che restano nel mese.
- `POST /api/company/ai/chat/completions` (token azienda, header `X-Creation-Id`: un uuid) body `{ messages, response_format, max_tokens? }`, massimo 64 KB → 200 `{ choices: [ { index, finish_reason, message: { role, content } } ] }`, mai a flusso. `response_format` è obbligatorio, solo `json_schema` strict; gli altri campi si scartano.
  - Il primo invio di un id conta una creazione. Lo stesso id (correzione) non conta di nuovo: al massimo 3 richieste, una alla volta. L'id vale per la sola azienda che lo usa e per un giorno.
  - Se il modello non dà nulla (errore, tempo scaduto, rifiuto, risposta vuota, budget finito) la creazione si restituisce, tranne quando un invio precedente con lo stesso id ha già avuto risposta. Se il server si ferma a metà si restituisce dopo 10 minuti.
  - Errori: 400 `validation_error` · 403 `ai_not_enabled`, `plan_limit` (con la data in cui il conto riparte), `plan_suspended`, `forbidden` (demo) · 409 `conflict` (id in uso o finito) · 422 `ai_refused` · 429 `budget_exhausted` · 502 `upstream_error`, `ai_empty` · 503 `ai_off`, `llm_not_configured` · 504 `upstream_timeout`.
- `GET /api/admin/ai` (token admin) → 200 `{ configured, host, model, reasoning: { guide, rooms } | null, switches: { companies, guide }, history: [ { id, target, on, changedBy, createdAt } ], today: { requests, maxRequests, tokens, maxTokens }, companies: [ { id, name, enabled, requested, used, max } ] }`. Mai la chiave.
- `POST /api/admin/ai/switch` body `{ target: "companies" | "guide", on }` → 200 come sopra. Vale subito. Con la guida spenta `/api/agentic/llm` risponde 503 `llm_not_configured`; la chiave del visitatore funziona ancora.
- `POST /api/admin/ai/test` → 200 `{ ok, message }`: una richiesta vera e piccola, al massimo una ogni 10 secondi (429).

## Account unico e richiesta azienda (17/12/2026)

Tutti si registrano come **utente** (l'account del portale, `/api/candidate/*`, token `candidateToken`, role `candidate`).
Un'azienda non si registra più direttamente: l'utente invia una **richiesta azienda**, l'amministratore la approva,
e da quel momento l'utente apre l'area aziende con lo stesso account.

- `POST /api/auth/register` (registrazione diretta azienda) → **403 forbidden** "La registrazione delle aziende avviene dall'area utente". `POST /api/auth/login` è RIMOSSO (404): le aziende entrano da `POST /api/login` (risposta `{ company }`).
- Nel web: `/` è sempre visibile, anche con accesso fatto. Il pulsante in alto porta all'area giusta (azienda → `/company`, utente → `/candidate`).

### Utente — `/api/candidate`
- `GET /company` (token utente) → `{ "request": CompanyRequest | null, "company": { "id", "name" } | null }` (l'ultima richiesta, e l'azienda se approvata).
- `POST /company/request` (token utente). Body `{ "companyName": 2-120, "vatNumber"?: max 20, "website"?: URL max 200, "contactRole"?: max 80, "message"?: max 1000 }`
  → 201 `{ "request": CompanyRequest }` · 409 conflict se c'è già una richiesta `pending` o l'utente ha già un'azienda · 429 (3 al giorno per utente).
- `POST /company/session` (token utente) → 200 `{ "token": "<token azienda>", "company": { "id", "name" } }` se l'utente possiede un'azienda approvata; 404 not_found altrimenti.
  Il web salva il token in `companyToken` e va su `/company`.

`CompanyRequest` = `{ "id", "companyName", "vatNumber", "website", "contactRole", "message", "status": "pending|approved|rejected", "adminNote", "createdAt", "reviewedAt" }`

### Amministrazione — `/api/admin`
- `GET /company-requests?status=pending|approved|rejected|all` (default pending) → `{ "requests": [ CompanyRequest + { "applicantName", "applicantEmail", "emailVerified" } ], "pendingCount", "mailCount" }` (`mailCount`: messaggi da mandare a mano). Nome ed email dell'utente che chiede: servono per valutare la richiesta (è un futuro cliente, non un candidato).
- `POST /company-requests/:id/approve` → crea l'azienda (nome dalla richiesta, email = email dell'utente, stessa password dell'utente) e la collega all'utente; email di conferma all'utente. 200 `{ "request", "company": { "id", "name" } }` · 409 se non è pending o se esiste già un'azienda con quell'email.
- `POST /company-requests/:id/reject` body `{ "note"?: max 500 }` → 200 `{ "request" }`; email all'utente con la nota · 409 se non è pending.
- `GET /pending-mail` → `{ "messages": [ { "id", "to", "subject", "text", "createdAt" } ] }`: email che il sito non ha potuto spedire, al massimo 200, dalla più recente. `text` è null se `JWT_SECRET` è cambiato. Risposta mai in cache: contiene link che aprono un account.
- `DELETE /pending-mail/:id` → 204, anche se non c'è più.
- `GET /overview` aggiunge `totals.pendingCompanyRequests`.

### Amministrazione — candidati di tutte le aziende (17/12/2026, decisione dell'utente)
Ogni azienda vede solo i propri candidati (già così: `/api/candidates` filtra per azienda). Il gestore della piattaforma vede tutti i candidati di tutte le aziende.
- `GET /api/admin/candidates?companyId=&q=&status=&page=1` (token admin): 50 per pagina, dal più recente.
  200 `{ "candidates": [ { "id", "name", "email", "companyId", "companyName", "status", "levelReached", "language", "scorePct", "createdAt", "startedAt", "finishedAt" } ], "total", "page", "pageSize": 50 }`.
  `q` cerca in nome, email e nome azienda (case-insensitive). `status`: invited|consented|playing|finished|interrupted|expired; `interrupted` = righe con `endedEarly: true`, escluse da `finished`. `scorePct` = punti/massimo per le partite concluse, altrimenti `null`.
- `GET /api/admin/companies/:id` aggiunge `candidatesCount`.
Non c'è un dettaglio admin del singolo candidato: per i risultati completi resta l'area dell'azienda.

## Giochi e report dell'azienda (token azienda)
I campi completi sono in web/src/company/types.ts.
- `GET /api/company/games`: i giochi disponibili (solo ruoli `available: true`), con stanze, durata, competenze e numero di candidati. Mai enigmi o soluzioni.
- `GET /api/company/games/:role`: un gioco; 404 se il ruolo non è disponibile.
- `GET /api/company/reports?role=&status=&from=&to=`: `{ role, candidates, completionRate, avgScore, bySkill, byRoom, rows }`. Punteggi in percentuale 0-100 (`null` senza partite concluse), `completionRate` da 0 a 1. Una partita conclusa prima della fine ha `endedEarly: true` e non conta come completata; `status=interrupted` le filtra e `finished` le esclude.

## Giochi composti dall'azienda (token azienda)
Un gioco composto è un elenco ordinato di stanze già pronte dello stesso ruolo. L'invito ne salva una copia: modificare o archiviare il gioco non cambia gli inviti già creati.
- `GET /api/company/custom-games` → `{ games: [{ id, name, role, roomIds, candidates, createdAt }] }`, senza gli archiviati, dal più recente.
- `POST /api/company/custom-games` body `{ name: 2-60, role, roomIds }` → 201 col gioco. `role` dev'essere disponibile; `roomIds` da 1 a 5, senza doppioni, tutte di quel ruolo. 400 `validation_error`; 403 `plan_limit` oltre i giochi attivi del piano, 403 `plan_suspended`.
- `PUT /api/company/custom-games/:id` stesso body → 200 · 404 se archiviato o di un'altra azienda.
- `DELETE /api/company/custom-games/:id` → 204: lo archivia · 404 come sopra.
- Le stanze di `GET /api/company/games` dicono anche quali attività interattive contengono (`views`: elenco di `data.view`), mai enigmi o soluzioni.
- `GET /api/company/reports` accetta `customGameId`; senza, conta solo il gioco standard del ruolo.
- Candidati e inviti di un gioco composto hanno in più `customGame: { id, name, rooms: [{ id, title, timeSec }] }`; `POST /api/candidates` accetta `customGameId` (400 se non è dell'azienda, archiviato o di un altro ruolo).
- Con `customGameId` il report ha anche `otherVersions`: inviti fatti con un elenco di stanze precedente, esclusi dai conti.
- Se una stanza dell'invito non è più nel catalogo, il link risponde 410 prima dell'inizio.

## Stanze scritte dall'azienda (token azienda, sotto `/api/company`, corpo massimo 32 KB)
Formato di bozza, ambiente e problemi: in fondo a docs/proposte/crea-stanze.md. S = `{ id, rootId, version, title, status: "draft" | "published", publishedAt | null, createdAt }`; D = S più `{ draft, problems }`. Una stanza di un'altra azienda è sempre 404. Le soluzioni le vede solo l'azienda che le ha scritte.
- `GET /room-environments` → `{ environments, network? }`. `network` = `{ parts, materials, cells }`: componenti, materiali e posti della parete per impianti (formato in docs/proposte/impianti.md). C'è solo quando gli impianti sono accesi sul server (`NETWORK_ENABLED` in server/src/rooms/network/enabled.ts, ora spento); con gli impianti spenti nessun arredo offre l'attività `network` e una bozza che la contiene si salva ma non si pubblica.
- `GET /room-templates` → `{ templates: { id, name, description, trade, draft }[] }`: modelli completi, con le risposte. Sono 6, più 2 con gli impianti quando sono accesi.
- `GET /custom-rooms` → `{ rooms: (S + { published: { id, title, timeSec, puzzleCount, skills, views, version } | null })[] }`, una voce per stanza.
- `GET /custom-rooms/:id` → D · `POST /custom-rooms` body `{ draft }` → 201 D (403 `plan_limit` oltre le stanze del piano, 403 `plan_suspended`) · `DELETE /custom-rooms/:id` → 204, archivia tutte le versioni; giochi, inviti e partite continuano.
- `PUT /custom-rooms/:id` body `{ draft }` → D. Su una versione pubblicata crea la bozza della versione dopo, con id nuovo; 409 se quella bozza c'è già.
- `POST /custom-rooms/:id/publish` body `{ confirmed: true }` → D · 400 con `problems` se ci sono errori · 409 se è già pubblicata. Una versione pubblicata non cambia più.
- `POST /custom-rooms/check` body `{ draft }` → `{ problems }` (90 al minuto) · `POST /custom-rooms/preview` body `{ draft }` → stanza come la riceve il candidato · `POST /custom-rooms/preview/answer` body `{ draft, puzzleId, answer }` → `{ correct }`. Non salvano nulla.
- I giochi composti accettano anche le stanze pubblicate dell'azienda e il ruolo `personalizzato` (solo stanze proprie), e hanno `rooms: { id, title, timeSec, custom?, archived?, latestId? }[]`. `latestId` = versione più nuova della stanza.
- `custom: true` segna le stanze scritte dall'azienda nel dettaglio del candidato, nei report e in `customGame.rooms`. `GET /reports?role=personalizzato` richiede `customGameId`.
- `GET /api/admin/candidates`: ogni riga ha anche `roomsSolved`, `roomsTotal` e, per i giochi composti, `customGame: { id, name }`. Mai stanze o enigmi.
