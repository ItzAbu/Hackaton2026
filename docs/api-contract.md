# Contratto API (versione 2)

Ruolo "sviluppatore": **5 stanze** di difficoltà crescente con enigmi estratti a caso, linguaggio scelto dal candidato, aziende con account, pagina admin con i risultati. La stanza `dev-1` della versione 1 resta solo per mostrare le partite vecchie.

## Convenzioni
- Base: `/api`. Corpo e risposte in JSON (`Content-Type: application/json`), date in ISO 8601 UTC.
- Endpoint azienda: header `Authorization: Bearer <token>`. Il token dura 12 ore.
- Endpoint candidato: nessun account, basta il token d'invito nel percorso (`:token`, 32 caratteri casuali).
- Errore: sempre `{ "error": "codice", "message": "testo in italiano" }` con lo status HTTP indicato.
- Gli id sono stringhe (cuid). Nessuna risposta al candidato contiene `solution`, `hints` o il punteggio.

### Codici di errore comuni
| Status | `error` | Quando |
| --- | --- | --- |
| 400 | `validation_error` | corpo o parametri non validi (`message` dice quale campo) |
| 401 | `unauthorized` | token azienda assente, scaduto o non valido |
| 403 | `forbidden` | risorsa di un'altra azienda |
| 403 | `plan_limit` | limite del piano raggiunto; la risposta ha anche `limit: { resource, used, max, resetsOn }` |
| 403 | `plan_suspended` | abbonamento sospeso: niente nuovi inviti, giochi, stanze o creazioni con la nostra IA |
| 403 | `ai_not_enabled` | la nostra IA non è attiva per l'azienda |
| 503 | `ai_off` | la nostra IA per le aziende è spenta dall'amministratore |
| 422 | `ai_refused` | il modello si è rifiutato di scrivere quel contenuto; la creazione non si conta |
| 502 | `ai_empty` | il modello non ha scritto nulla; la creazione non si conta |
| 403 | `consent_required` | il candidato non ha ancora dato il consenso |
| 404 | `not_found` | risorsa, invito o enigma inesistente |
| 409 | `conflict` | stato non compatibile (dettaglio in `message`) |
| 410 | `invite_expired` | invito scaduto (7 giorni) o dati cancellati |
| 409 | `room_locked` | stanza non ancora sbloccata |
| 410 | `session_closed` | partita già finita |
| 410 | `room_closed` | stanza risolta o con il tempo scaduto |
| 413 | `too_many_events` | più di 100 eventi in una chiamata |
| 429 | `rate_limited` | troppe richieste (header `Retry-After` in secondi) |

---

## Aziende

### Accesso e registrazione
- `POST /login` è l'unico accesso per tutti i ruoli; `POST /auth/login` non esiste più (`404`). Limite: 5 tentativi al minuto per email.
- `POST /auth/register` risponde `403 forbidden`: un'azienda si apre con una richiesta dal portale, approvata dall'amministratore.
- Corpi, risposte e recupero della password: docs/api-sito.md. Il token dell'azienda arriva da `POST /login` (campo `company`).

### GET `/auth/me`
- Risposta `200`: `{ company: { id, name, email } }`
- Errori: `401 unauthorized`

### POST `/candidates`
Crea un candidato e il suo link d'invito (uno per candidato, una sola partita).
- Body: `{ name: string 1-80, email: string, groupSize?: number }`. `groupSize` = inviti ancora da creare nel gruppo, compreso questo: se non ci stanno tutti nel piano non se ne crea nessuno. Ogni chiamata ne crea e ne conta uno.
- Risposta `201`: `{ id, name, email, status: "invited", inviteUrl, expiresAt }`
- Errori: `400 validation_error`, `401 unauthorized`, `403 plan_limit`, `403 plan_suspended`

```json
// richiesta
{ "name": "Giulia Rossi", "email": "giulia.rossi@example.com" }
// risposta 201
{
  "id": "clx9k8j7h",
  "name": "Giulia Rossi",
  "email": "giulia.rossi@example.com",
  "status": "invited",
  "inviteUrl": "http://localhost:5173/play/Qm9xV2hhdEFyZVlvdUxvb2tpbmdBdA",
  "expiresAt": "2026-12-24T10:00:00.000Z"
}
```

### GET `/candidates`
Elenco dei candidati dell'azienda, dal più recente.
- Risposta `200`: `{ candidates: [...] }`
- `status`: `invited` | `consented` | `playing` | `finished` | `expired` (tempo scaduto) 
- `score`, `solvedCount`, `durationSec` sono `null` finché la sessione non è chiusa. `score.max` conta tutte le stanze del gioco, anche mai aperte.
- `roomsSolved`, `roomsTotal`: stanze risolte e totali. `endedEarly`: `true` se il candidato ha concluso con stanze ancora da finire; `status` resta `finished`.
- `inviteExpiresAt`: scadenza dell'invito (ISO).
- Errori: `401 unauthorized`

```json
{
  "candidates": [
    {
      "id": "clx9k8j7h",
      "name": "Giulia Rossi",
      "email": "giulia.rossi@example.com",
      "status": "finished",
      "createdAt": "2026-12-17T10:00:00.000Z",
      "startedAt": "2026-12-17T15:02:11.000Z",
      "finishedAt": "2026-12-17T15:16:40.000Z",
      "durationSec": 869,
      "solvedCount": 4,
      "totalPuzzles": 5,
      "score": { "total": 312, "max": 500 }
    }
  ]
}
```

### GET `/candidates/:id`
Dettaglio del candidato: punteggio, enigmi, metriche, timeline per enigma. **Niente eventi grezzi** (regola di docs/dati.md): la timeline elenca stanze, enigmi aperti, risposte, aiuti, uscite dalla finestra e incolla, ognuno con il suo momento (docs/dati.md, "Chi vede cosa"); i `position_sample` diventano solo la metrica di esplorazione.
- Risposta `200`: vedi esempio. `session` e i campi calcolati sono `null` se la partita non è iniziata.
- Tempi in millisecondi. `timeMs` = dalla prima apertura dell'enigma alla risposta corretta (o alla fine sessione se non risolto); `activeMs` = somma dei periodi con l'enigma aperto.
- Errori: `401 unauthorized`, `404 not_found` (inesistente o di un'altra azienda)

```json
{
  "candidate": { "id": "clx9k8j7h", "name": "Giulia Rossi", "email": "giulia.rossi@example.com", "status": "finished", "createdAt": "2026-12-17T10:00:00.000Z" },
  "session": {
    "startedAt": "2026-12-17T15:02:11.000Z",
    "finishedAt": "2026-12-17T15:16:40.000Z",
    "durationSec": 869,
    "timeLimitSec": 1200,
    "endReason": "finished",
    "consentVersion": "2026-12-17",
    "device": { "class": "desktop", "screenBand": "1280-1919", "avgFps": 58 }
  },
  "score": {
    "total": 312,
    "max": 500,
    "bySkill": [
      { "skill": "lettura-codice", "score": 160, "max": 200 },
      { "skill": "debug", "score": 72, "max": 200 },
      { "skill": "logica", "score": 80, "max": 100 }
    ]
  },
  "puzzles": [
    {
      "puzzleId": "p1", "title": "Cosa stampa?", "level": 1, "type": "choice", "skill": "lettura-codice",
      "solved": true, "timeMs": 41200, "activeMs": 38900,
      "attempts": 1, "wrongAttempts": 0, "answerChanges": 1, "hintsUsed": 0,
      "points": 100, "maxPoints": 100
    },
    {
      "puzzleId": "p5", "title": "Il log del crash", "level": 5, "type": "match", "skill": "debug",
      "solved": false, "timeMs": 302000, "activeMs": 251000,
      "attempts": 6, "wrongAttempts": 6, "answerChanges": 14, "hintsUsed": 2,
      "points": 0, "maxPoints": 100
    }
  ],
  "metrics": {
    "accuracy": 0.36,
    "speedVsExpected": 1.12,
    "avgAttempts": 2.2,
    "hintsUsed": 3,
    "hintsAvailable": 10,
    "consistency": 0.71,
    "puzzleOrder": ["p1", "p2", "p4", "p3", "p5"],
    "exploration": { "objectsInteracted": 9, "objectsTotal": 12, "areaCoverage": 0.64 },
    "anomalies": { "focusLostCount": 2, "focusLostMs": 15300, "pasteCount": 1, "pasteChars": 12 }
  },
  "timeline": [
    { "t": 0, "type": "room_enter" },
    { "t": 5200, "type": "puzzle_open", "puzzleId": "p1" },
    { "t": 46400, "type": "answer_submit", "puzzleId": "p1", "correct": true, "attempt": 1 },
    { "t": 120500, "type": "hint_request", "puzzleId": "p2", "hintNumber": 1 },
    { "t": 300100, "type": "focus_lost", "durationMs": 9300 },
    { "t": 410000, "type": "paste", "puzzleId": "p4", "chars": 12 },
    { "t": 869000, "type": "room_exit", "reason": "exit" }
  ]
}
```

Significato delle metriche (solo **come si svolge il compito**, nessuna deduzione su emozioni o personalità):
| Campo | Calcolo |
| --- | --- |
| `accuracy` | risposte corrette / risposte inviate |
| `speedVsExpected` | tempo attivo totale / tempo previsto degli enigmi risolti (1 = in linea, <1 = più veloce) |
| `avgAttempts` | tentativi medi per enigma aperto |
| `hintsUsed`, `hintsAvailable` | aiuti chiesti / aiuti disponibili |
| `consistency` | 0-1, quanto il tempo per enigma è regolare rispetto al previsto (1 = costante) |
| `puzzleOrder` | ordine di prima apertura degli enigmi |
| `exploration` | oggetti toccati e quota della stanza percorsa (da `position_sample`) |
| `anomalies` | perdite di focus e incolla: da verificare con il candidato, non escludono nessuno |

#### Aggiunte della versione 2 al dettaglio
- `language`: linguaggio scelto (o `null` se non ancora iniziata); `pauses: { count, totalSec }`.
- `rooms: [{ id, level, title, status, startedAt, finishedAt, durationSec, solvedCount, totalPuzzles, score, maxScore }]` in ordine di livello; `score` e `maxScore` sono la somma degli enigmi estratti in quella stanza (0 se mai aperta). `levelReached`: livello più alto risolto (0 se nessuno).
- Ogni elemento di `puzzles` ha anche `roomId`. Il massimo totale è di tutta la partita: una stanza mai aperta vale 100 × enigmi che avrebbe estratto. Quello per competenza conta solo gli enigmi estratti.
- Nell'elenco `GET /candidates` ogni candidato ha anche `levelReached`.

### POST `/candidates/:id/renew`
Rinnova l'invito di chi non ha ancora iniziato: link nuovo valido 7 giorni, il precedente risponde `404`. Non conta come invito in più nel piano.
- Risposta `200`: come `POST /candidates`.
- Errori: `401 unauthorized`, `403 plan_suspended`, `404 not_found` (inesistente o di un'altra azienda), `409 conflict` (partita già iniziata o link appena cambiato), `429 rate_limited` (stesso limite della creazione)

### DELETE `/candidates/:id`
Cancella candidato, invito, sessione, risposte, eventi e metriche. Il link d'invito smette di funzionare (`410`).
- Risposta `204` senza corpo
- Errori: `401 unauthorized`, `403 forbidden` (ruolo nel team), `404 not_found` (inesistente o di un'altra azienda)

---

## Candidato

Versione 2 (17/12/2026), concordata dai due team: le proposte del frontend in docs/log/decisioni.md (5 stanze per ruolo, enigmi a caso, linguaggio, pausa, codice libero) sono accettate. I tipi del client sono in web/src/types/api.ts.

Flusso: `GET /play/:token` → `consent` → `start { language }` → per ogni stanza sbloccata: `GET room` → (`answers`, `hint`, `pause`/`resume`, `events`)* → stanza successiva → `finish`.

### Stanze del ruolo "sviluppatore"
Una per livello; la successiva si sblocca quando la precedente è risolta o scade il suo tempo. Gli enigmi sono estratti a caso dal pool del livello al primo `GET` della stanza e restano gli stessi dopo un ricaricamento.

| Livello | id | Titolo | `scene.layout` | Tempo | Enigmi |
| --- | --- | --- | --- | --- | --- |
| 1 | `stagista` | Stagista | `reception` | 6 min | 3 |
| 2 | `junior-dev` | Junior Developer | `open-space` | 8 min | 3 |
| 3 | `mid-dev` | Mid Developer | `sala-riunioni` | 10 min | 4 |
| 4 | `senior-dev` | Senior Developer | `sala-server` | 12 min | 4 |
| 5 | `tech-lead` | Tech Lead | `ufficio-direzione` | 14 min | 4 |

### Partite demo (`POST /demo`, 22/12/2026)
- Body: `{ role?: string }` (default `sviluppatore`). Risposta `201`: `{ token, role }`. Errori: `400 validation_error` (ruolo non disponibile), `409 conflict` (troppe demo), `429 rate_limited`.

Stesso flusso e stesse risposte, ma 2 sole stanze per ruolo con enigmi scritti solo per la demo (mai in una partita vera, e viceversa): `demo-stagista`, `demo-junior-dev` e `demo-el-apprendista`, `demo-el-aiuto`; id degli enigmi `demo-*`, 3 per stanza, tutti giocati. `role` resta quello del ruolo. Stessi tempi e layout dei livelli 1 e 2. Le demo già avviate prima di questa modifica proseguono con le stanze di prima.

### Stanze del ruolo "contabile" (22/12/2026, non ancora disponibile)
Stesso flusso, `usesLanguages: false` (nessun linguaggio, `languages: []`). Finché nel registro è `available: false`, `POST /candidates` e `POST /demo` con `role: "contabile"` rispondono `400` e il gioco non compare in `GET /company/games`. Scene, oggetti e viste in docs/room-schema.md.

| Livello | id | Titolo | `scene.layout` | Tempo | Enigmi |
| --- | --- | --- | --- | --- | --- |
| 1 | `co-addetto` | Addetto amministrativo | `contabile-ingresso` | 6 min | 3 |
| 2 | `co-junior` | Contabile junior | `contabile-archivio` | 8 min | 3 |
| 3 | `co-contabile` | Contabile | `contabile-ufficio` | 10 min | 4 |
| 4 | `co-senior` | Contabile senior | `contabile-riunioni` | 12 min | 4 |
| 5 | `co-responsabile` | Responsabile amministrativo | `contabile-direzione` | 14 min | 4 |

### Stanze del ruolo "assistenza" (22/12/2026, non ancora disponibile)
Assistenza clienti. Stesse regole del contabile: `usesLanguages: false`, `available: false` nel registro, quindi `400` in `POST /candidates` e `POST /demo` e assente da `GET /company/games`. Competenza nuova: `comprensione` (Comprensione della richiesta).

| Livello | id | Titolo | layout | Tempo | Enigmi |
| --- | --- | --- | --- | --- | --- |
| 1 | `as-operatore` | Operatore | `assistenza-accoglienza` | 6 min | 3 |
| 2 | `as-esperto` | Operatore esperto | `assistenza-resi` | 8 min | 3 |
| 3 | `as-specialista` | Specialista | `assistenza-centralino` | 10 min | 4 |
| 4 | `as-referente` | Referente di turno | `assistenza-turni` | 12 min | 4 |
| 5 | `as-responsabile` | Responsabile assistenza | `assistenza-direzione` | 14 min | 4 |

Competenze (`skill`): `precisione`, `calcolo`, `controllo`, `normativa`, `logica`, `priorita`.

### Stanze del ruolo "project-manager" (25/12/2026, non ancora disponibile)
Project manager. Stesse regole del contabile: `usesLanguages: false`, `available: false`, quindi non compare e si rifiuta ovunque. Competenza nuova: `pianificazione` (Pianificazione). Si accende dopo la rilettura di una persona del mestiere.

| Livello | id | Titolo | layout | Tempo | Enigmi |
| --- | --- | --- | --- | --- | --- |
| 1 | `pm-assistente` | Assistente di progetto | `reception` | 6 min | 3 |
| 2 | `pm-coordinatore` | Coordinatore di progetto | `open-space` | 8 min | 3 |
| 3 | `pm-manager` | Project manager | `sala-riunioni` | 10 min | 4 |
| 4 | `pm-senior` | Project manager senior | `contabile-ufficio` | 12 min | 4 |
| 5 | `pm-responsabile` | Responsabile dei progetti | `ufficio-direzione` | 14 min | 4 |

Stato di una stanza (`RoomStatus`): `locked` | `available` | `playing` | `solved` | `timeout`.

### GET `/play/:token`
- Risposta `200`: `{ candidateName, companyName, status, rooms: [{ id, level, title, layout, timeLimitSec, puzzleCount, status }], languages: [{ id, name }], consent: { version, text } }`
- Se la partita è in corso c'è anche `session: { sessionId, currentRoomId, language }` per riprendere.
- `status` del candidato: `invited` | `consented` | `playing` | `finished` | `expired`.
- Linguaggi (id): python, javascript, typescript, java, csharp, cpp, c, go, rust, php, kotlin, swift, ruby, dart, scala.
- Errori: `404 not_found`, `410 invite_expired`

### POST `/play/:token/consent`
Invariato: body `{ accepted: true, version }`, `204`; errori `400`, `404`, `409 conflict` (partita iniziata), `410 invite_expired`.

### POST `/play/:token/start`
Avvia la partita (non il cronometro delle stanze). Se è già in corso restituisce la stessa sessione e ignora `language`.
- Body: `{ language }` (uno di `languages`)
- Risposta `200`: `{ sessionId, startedAt, currentRoomId }`
- Errori: `400 validation_error` (linguaggio), `403 consent_required`, `404`, `410 invite_expired`, `410 session_closed`

### GET `/play/:token/rooms/:roomId`
Solo stanze `available` o `playing`. La prima richiesta avvia il cronometro della stanza e sceglie gli enigmi.
- Risposta `200`: `{ id, title, level, timeLimitSec, remainingSec, paused, pauseLeftSec, role, skills, scene: { layout, props }, puzzles }`; enigmi nel linguaggio scelto, senza soluzioni né aiuti.
- Errori: `403 consent_required`, `404`, `409 conflict` (partita non avviata), `409 room_locked`, `410 room_closed` (risolta o tempo scaduto), `410 session_closed`

### POST `/play/:token/rooms/:roomId/answers`
- Body: `{ puzzleId, answer }` (formati in docs/room-schema.md; `code-fix` anche `{ code: string[] }`, max 200 righe / 10 KB)
- Risposta `200`: `{ correct, attempts, puzzleSolved, solvedCount, totalPuzzles, roomSolved, nextRoomId }` (`nextRoomId` è la stanza sbloccata quando `roomSolved`, `null` altrimenti o all'ultima)
- Errori: `400`, `403`, `404`, `409 conflict` (enigma risolto o partita in pausa), `409 room_locked`, `410 room_closed`, `410 session_closed`, `429 rate_limited`

### POST `/play/:token/rooms/:roomId/hint`
- Body `{ puzzleId }` → `200 { hint, hintNumber, hintsLeft }`
- Errori: `404`, `409 conflict` (aiuti finiti, enigma risolto o in pausa), `410 room_closed`, `410 session_closed`

### POST `/play/:token/rooms/:roomId/pause` e `/resume`
Il cronometro della stanza si ferma durante la pausa. Massimo 5 minuti di pausa in tutta la partita: finiti quelli il server riprende da solo.
- Body: nessuno → `200 { remainingSec, pauseLeftSec }`
- Errori: `409 conflict` (già in pausa / non in pausa / pausa esaurita / stanza non aperta), `410 room_closed`, `410 session_closed`

### POST `/play/:token/events`
Invariato (vedi "Eventi"). `roomId` è l'id di una delle stanze del ruolo; `room_enter` e `room_exit` una volta per stanza.

### POST `/play/:token/finish`
Chiude tutta la partita. Il candidato **non** vede il punteggio.
- Risposta `200`: `{ roomsSolved, roomsTotal, solvedCount, totalPuzzles, durationSec, message }`
- Errori: `403 consent_required`, `404`, `409 conflict` (partita non avviata)

---

## Eventi
Campi comuni: `id` (uuid v4 generato dal client), `t` (intero, ms dall'avvio della sessione, ≥ 0), `type`, `roomId` e `puzzleId` quando hanno senso. Il server aggiunge l'ora di ricezione. Nessun altro campo è accettato.

| `type` | `data` |
| --- | --- |
| `room_enter` | `{}` |
| `room_exit` | `{ reason: "solved" \| "timeout" \| "exit" }` |
| `object_interact` | `{ objectId: string, durationMs: int }` |
| `puzzle_open` / `puzzle_close` | `{}` (con `puzzleId`) |
| `answer_submit` | `{ attempt: int, msSinceOpen: int, correct: boolean }` (con `puzzleId`; per il punteggio il server usa solo le proprie risposte) |
| `answer_change` | `{ changes: int }` (modifiche prima dell'invio) |
| `hint_request` | `{ hintNumber: int }` (con `puzzleId`) |
| `position_sample` | `{ x: number, z: number }` (ogni 2 secondi nella stanza) |
| `focus_lost` | `{}` |
| `focus_gained` | `{ msAway: int }` |
| `paste` | `{ field: string, chars: int }` (mai il contenuto) |
| `session_meta` | `{ device: "desktop" \| "mobile", screenBand: "<768" \| "768-1279" \| "1280-1919" \| ">=1920", avgFps: int }` |

### Eventi della versione 3 (22/12/2026)
Accettati solo se `consentVersion` della sessione è `2026-12-22-v3` o successiva, altrimenti scartati (`discarded`), senza errore.

| `type` | `data` |
| --- | --- |
| `mode_change` | `{ mode: "desktop" \| "mobile" \| "vr" }`: una volta all'inizio e a ogni cambio |
| `first_action` | `{ msSinceOpen: int }` (con `puzzleId`; una volta per apertura) |
| `fullscreen_exit` | `{}` |
| `fullscreen_enter` | `{ msAway: int }` |
| `tech_issue` | `{ kind: "low_fps" \| "network" \| "xr_exit" }`: al massimo uno al minuto per tipo |

`session_meta.device` non cambia (`desktop` | `mobile`): la modalità si legge da `mode_change`.

### POST `/play/:token/feedback`
Questionario facoltativo, solo a partita finita, una volta sola.
- Body: `{ clarity: 1-5, difficulty: 1-5, controls: 1-5 }` (interi, nessun testo libero)
- Risposta `204`; errori `400 validation_error`, `403 consent_required` (consenso precedente alla v3), `404`, `409 conflict` (partita non finita o già inviato), `410`
- Non cambia il punteggio e non compare in nessuna risposta all'azienda.

### Aggiunte della versione 3 al dettaglio e all'elenco
- `GET /candidates` e `session` in `GET /candidates/:id`: `mode: "desktop" | "mobile" | "vr" | null`, la modalità usata per più tempo (`null` se sconosciuta). Nel dettaglio anche `modesUsed: string[]`.
- `session.closedOutside` nel dettaglio: `true` se il candidato è uscito dallo schermo intero, non è rientrato e la prova è finita prima della fine. Si ricava alla lettura dagli eventi già raccolti.
- `metrics.process`: `{ avgFirstActionMs, reopenedPuzzles, avgRecoveryMs, solvedAfterHint }`, ogni campo `null` se il dato manca (mai 0 al posto di "non disponibile").
- `metrics.anomalies`: anche `fullscreenExitCount` e `fullscreenAwayMs` (`null` se non raccolti). `metrics.techIssues`: `{ lowFps, network, xrExit }` o `null`.
- Nessuno di questi campi entra nel punteggio.

### VR
Si gioca dal browser del visore con WebXR. Il joystick su secondo telefono (`/play/:token/pad`, `/api/pad`) era una proposta temporanea ed è annullato.

## Regole
- Il tempo lo misura il server, per stanza, dal primo `GET` della stanza, escluse le pause. Allo scadere la stanza va in `timeout` e si sblocca la successiva; alla fine dell'ultima (o con `finish`) la partita si chiude.
- L'invito scade dopo 7 giorni se la partita non è iniziata. Una partita per invito.
- Gli enigmi di una stanza sono tutti apribili; la porta si apre quando sono tutti risolti. Almeno metà degli enigmi estratti ha codice e almeno uno è di logica.
- Codice libero: valutato confrontando il testo normalizzato con le soluzioni accettate, mai eseguito. L'indentazione conta dove cambia il significato (Python). Il codice inviato non viene salvato.
- Punteggio calcolato solo dal server: per enigma `maxPoints` ridotto per errori e aiuti; mai inviato al candidato.
- L'azienda vede punteggi, metriche e la timeline della partita (vedi docs/dati.md), mai i `position_sample`, gli oggetti toccati o il contenuto delle risposte.
- Conservazione: 180 giorni dalla fine della sessione, poi cancellazione automatica (docs/dati.md).
- Rate limit: login 5/minuto per email; endpoint candidato 60/minuto per token.

## Chiusura di un'azienda (23/12/2026)
La decide solo l'amministratore. Non cancella nulla e si può annullare; i dati dei candidati seguono la scadenza normale di 180 giorni.
Nel database non c'è un campo nuovo: `Company.passwordHash` prende un `!` davanti (server/src/auth/password.ts). Chi riscrive quell'hash deve conservarlo.

| Metodo e percorso | Chi | Cosa |
| --- | --- | --- |
| POST `/admin/companies/:id/close` | admin | chiude l'azienda: `200 { closed: true }`, anche se era già chiusa. `403 forbidden` per l'azienda della demo pubblica, `404`, `409 conflict` se la password cambia in quel momento |
| POST `/admin/companies/:id/reopen` | admin | la riapre: `200 { closed: false }`, `404`, `409` |

Con l'azienda chiusa:
- `POST /login`: chi ha anche l'account utente riceve solo il token `candidate`; altrimenti `403 company_closed`, solo con la password giusta. I token azienda già emessi danno `401`.
- `POST /candidate/company/session`: `403 company_closed`. `GET /candidate/company`: `company` ha anche `closed`.
- `/play/:token` e le sue rotte: `403 company_closed` se la partita non è iniziata; una partita già iniziata continua fino alla fine.
- Inviti del portale: stato `company_closed`, `playUrl: null`.
- `DELETE /candidate/me`: permesso a chi gestiva l'azienda, che resta chiusa con i suoi dati.
- `GET /admin/companies` e `/admin/companies/:id`: ogni azienda ha `closed` e `demo` (`true` = ospita la demo pubblica, non si può chiudere).

## Abbonamenti e limiti (24/12/2026)
Regole e numeri dei piani: docs/proposte/abbonamenti.md. Unica fonte: `server/src/services/plans.ts`. Nessun pagamento e nessun dato di pagamento.
- Contano gli inviti creati nel mese, i giochi attivi, le stanze non archiviate (non le versioni) e le creazioni con la nostra IA nel mese. Il mese è quello solare, in ora italiana.
- `limit.resource`: `invites` | `games` | `rooms` | `aiCreations`. `resetsOn`: giorno (`"2027-01-01"`) in cui il conto mensile riparte, `null` per giochi e stanze.
- Al limite o con l'abbonamento sospeso l'azienda legge, modifica e cancella come prima, e chi è già invitato gioca. La demo pubblica non ha limiti.
- Rotte: docs/api-sito.md, "Abbonamenti".

## Agentic Web (23/12/2026)
Pubblicazione di SkillEscape come "agent site" per la Open Agentic Web Challenge. Dettagli, formati e limiti in docs/agentic-web.md.

| Metodo e percorso | Chi | Cosa |
| --- | --- | --- |
| GET `/agent-manifest.json`, `/links.json`, `/agents/skillescape_guide.network.json` (fuori da `/api`) | chiunque, CORS aperto | manifest, rete di due agenti e collegamenti pubblici |
| POST `/api/agentic/mcp` | chiunque, CORS aperto | MCP in sola lettura: `list_roles`, `list_rooms` (mai domande né soluzioni) |
| POST `/api/agentic/llm/chat/completions` | il nostro sito | router predefinito, chiave del sito, limiti di richieste e di spesa |
| POST `/api/agentic/byok/chat/completions` | il nostro sito | proxy verso un router permesso con la chiave del visitatore, mai la nostra |

Errori nuovi: 503 `llm_not_configured`, 429 `budget_exhausted`, 502 `upstream_error`, 504 `upstream_timeout`. La guida crea giochi solo con l'endpoint esistente `POST /company/custom-games`, dopo la conferma dell'azienda.

## Versione 4: decisione, richieste, registro, tempo in più (24/12/2026)

Tutte le rotte `/candidates/...` richiedono l'accesso azienda e rispondono `404 not_found` per un candidato di un'altra azienda. Le partite demo (`@demo.invalid`) sono escluse: `409 conflict`.

### Decisione umana
- PUT `/candidates/:id/decision` `{ outcome: "advance" | "hold" | "stop", reason }` (motivo obbligatorio, 3-500 caratteri) → `200 { decision }`. `409 conflict` se la prova non è conclusa. Sovrascrive la precedente.
- DELETE `/candidates/:id/decision` → `204`.
- `decision: { outcome, reason, decidedBy, decidedAt } | null` nel dettaglio (dentro `candidate`); nell'elenco `decision: outcome | null`.
- Il server non propone mai un esito e il candidato non la vede nel portale.

### Richieste del candidato
- `CandidateRequest = { kind: "review" | "deletion", status: "open" | "done", createdAt, closedAt }`, al massimo una aperta per tipo.
- POST `/play/:token/requests` `{ kind }` → `201 { request }`; già aperta: `200` con quella. Serve il consenso dato; `review` solo a prova conclusa (`409`). GET `/play/:token/requests` → `{ requests }`. Funzionano anche a prova conclusa, con invito scaduto o azienda chiusa: chi ha dato il consenso può sempre chiedere la cancellazione. La GET dà anche `companyName`, chi segue le richieste (`SkillEscape` ad azienda chiusa). Senza consenso `403 consent_required`, demo `409`.
- Amministratore: GET `/admin/candidates` ha `companyClosed` e `deletionRequested`, e il filtro `deletion=1`. DELETE `/admin/candidates/:id` → `204`, solo ad azienda chiusa (altrimenti `409 conflict`: la fa l'azienda).
- Dal portale: POST `/candidate/invites/:id/requests`, stesse regole; ogni invito ha `requests`.
- Azienda: `requests` nell'elenco e nel dettaglio (dentro `candidate`). POST `/candidates/:id/requests/review/close` → `200 { request }`. Quella di cancellazione si chiude solo cancellando il candidato (`DELETE /candidates/:id`), che resta un'azione di una persona.

### Registro degli accessi
- GET `/candidates/:id/access` → `{ entries: [{ actor, action, at }] }`, dalla più recente, max 200.
- `action`: `view` (una volta all'ora per persona), `decision`, `decision_removed`, `request_closed`, `extra_time`, `renew`, `send`. Lo scrive il server, mai il client. Un errore nel registro non blocca la richiesta ma finisce nei log.

### Tempo in più
- `extraTimePct: 0 | 25 | 50` in POST `/candidates` (di partenza 0) e PATCH `/candidates/:id` `{ extraTimePct }` → `200` come la creazione; `409` se la prova è iniziata.
- Allunga il tempo di ogni stanza e della partita. Tutti i tempi dati al client (`timeSec`, `timeLimitSec`, `remainingSec`) lo comprendono già. Non cambia il punteggio.
- `extraTimePct` nell'elenco, nel dettaglio (dentro `candidate`) e nel CSV, accanto al risultato. Il motivo non si chiede mai.

## Report di fine demo (25/12/2026)
GET `/play/:token/report` → `200 { role, timeLimitSec, durationSec, rooms, puzzles, score: { total, max, bySkill } }`, con `rooms` e `score` come nel dettaglio per l'azienda e `puzzles: [{ puzzleId, roomId, solvedAt, points, maxPoints }]`. Mai testi degli enigmi, soluzioni, risposte o aiuti.
- Solo per una partita demo **conclusa**: email `@demo.invalid` **e** azienda della demo. In ogni altro caso `404 not_found`: il candidato di un invito vero non vede mai il risultato.
- Stessi limiti di richieste delle altre letture `/play`.

## Posizioni (25/12/2026)
`Position = { id, title, role, customGameId, customGameName, closesAt, status: "open" | "closed", createdAt, counts: { invited, completed } }`. `closesAt` è un giorno (`"2027-01-31"`, ora italiana) o `null`.
- GET `/company/positions` → `{ positions }`, prima le aperte. POST `{ title, role?, customGameId?, closesAt? }` → `201 { position }`; gioco come in `POST /candidates`. PATCH `/company/positions/:id` `{ title?, closesAt?, status? }` → `200`. Il gioco non si cambia: i candidati devono fare la stessa prova. DELETE → `204`: i candidati restano, senza posizione. `404` per un'altra azienda; titolo 1-80 caratteri; al massimo 200 posizioni aperte (`409`).
- `positionId?` in POST `/candidates`: gioco e ruolo vengono dalla posizione (se indicati e diversi, `400`). L'invito scade al più tardi alla fine di `closesAt`. Posizione chiusa o con `closesAt` passato: `409 conflict`, anche per il rinnovo.
- `position: { id, title } | null` nell'elenco e nel dettaglio (dentro `candidate`).

## Numeri per stanza nei report (25/12/2026)
GET `/company/reports`: ogni gioco ha `rooms: [{ roomId, level, title, opened, solved, medianSec }]`, dove `opened` conta le prove concluse che hanno aperto la stanza e `medianSec` è il tempo mediano di chi l'ha superata. Con meno di 5 prove concluse che l'hanno aperta `solved` è `null`; con meno di 5 tempi `medianSec` è `null`. Le prove con tempo in più non entrano in `medianSec`.

## Team dell'azienda (25/12/2026)
Ruoli: `owner` (l'account dell'azienda), `recruiter`, `viewer`. Ogni account appartiene al massimo a un'azienda. I permessi li applica il server su **ogni** richiesta, leggendo il ruolo dal database: chi viene tolto perde l'accesso subito.
| Permesso | owner | recruiter | viewer |
| --- | --- | --- | --- |
| leggere candidati, giochi, report | sì | sì | sì |
| inviti, decisioni, richieste, posizioni, giochi, stanze, IA | sì | sì | no |
| team, dati e password dell'azienda, piano, recensione, cancellare un candidato | sì | no | no |

- Chi non ha il permesso riceve `403 forbidden`. Una rotta nuova senza regola è vietata a `viewer`, non permessa. Il link d'invito e il QR code (con cui si può giocare) non si danno a `viewer`: `inviteUrl` è `null`.
- GET `/auth/me` ha anche `member: { email, role }`. GET `/company/members` → `{ members: [{ id, email, role, status: "invited" | "active", invitedAt, joinedAt, inviteExpiresAt }] }`, per tutti i ruoli.
- Solo `owner`: POST `/company/members` `{ email, role }` → `201 { member, inviteUrl, emailSent }` (link valido 7 giorni, mostrato solo qui; `409` se già nel team o è l'email dell'azienda; al massimo 50). POST `/company/members/:id/renew` → come la creazione. PATCH `/company/members/:id` `{ role }`. DELETE → `204`.
- Link: `/candidate/team?token=...`. POST `/candidate/team/preview` `{ token }` → `{ companyName, role, email }`. POST `/candidate/team/accept` `{ token }` → `200 { token }` (accesso azienda). Servono l'accesso con l'account utente e la stessa email dell'invito (`403` altrimenti); `409` se l'account è già in un'azienda; `404` token sconosciuto, `410 invite_expired` scaduto o già usato. Il token viaggia solo nel corpo della richiesta, mai nei log.
- `POST /login` e `POST /candidate/company/session` aprono l'azienda anche ai membri attivi. Il token azienda di un membro smette di valere se cambia la **sua** password, se è tolto o se l'azienda è chiusa.
- GET `/candidate/company` ha anche `team: { companyName, role, closed } | null`: serve a mostrare a un membro "Apri l'area aziende". Piano e recensione sono solo di `owner`, anche in lettura; registro degli accessi, dettaglio delle stanze, modelli e IA non si danno a `viewer`.
- L'attore di decisioni e registro è l'email del membro. Un membro può lasciare il team: DELETE `/candidate/team` → `204`.

## Giochi completi in inglese (25/12/2026)
- Stesso meccanismo della demo: accanto all'italiano, `GET /play/:token`, `GET` della stanza e aiuti danno `en` (dizionario con chiave il testo italiano). Id, ordine dei dati, soluzioni e punteggio non cambiano. La lingua la sceglie il candidato.
- I dizionari stanno in `server/src/rooms/role-<ruolo>/en.ts`, solo sul server: `export const EN: Record<string, string>`. Contengono anche gli aiuti, quindi mai nel web.
- Vale per i giochi standard e composti di sole stanze nostre di `elettricista`, `sviluppatore`, `sistemista`. Se anche una sola stanza del gioco non ha l'inglese (stanze scritte dall'azienda), `en` non c'è per tutta la partita.
- **Spento** con `ENGLISH_GAMES` assente: si accende con `ENGLISH_GAMES=1` solo dopo che una persona del mestiere ha riletto i termini. Le demo in inglese restano sempre accese.
- Consenso in inglese: `consent.en` con il testo tradotto e la stessa `version`; si salva la versione, come oggi. La traduzione segue `CONSENT_VERSION`: un test fallisce se cambia il testo italiano e non quello inglese.
