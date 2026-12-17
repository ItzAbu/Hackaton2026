# Contratto API (MVP)

MVP: **una stanza** di informatica (`dev-1`, "Sala server") con **5 enigmi** di difficoltà crescente, aziende con account, pagina admin con i risultati.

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
| 403 | `consent_required` | il candidato non ha ancora dato il consenso |
| 404 | `not_found` | risorsa, invito o enigma inesistente |
| 409 | `conflict` | stato non compatibile (dettaglio in `message`) |
| 410 | `invite_expired` | invito scaduto (7 giorni) o dati cancellati |
| 410 | `session_closed` | sessione già finita o tempo scaduto |
| 413 | `too_many_events` | più di 100 eventi in una chiamata |
| 429 | `rate_limited` | troppe richieste (header `Retry-After` in secondi) |

---

## Aziende

### POST `/auth/register`
Crea un'azienda e il suo account.
- Body: `{ company: string 2-80, email: string, password: string 8-128 }`
- Risposta `201`: `{ token, company: { id, name, email } }`
- Errori: `400 validation_error`, `409 conflict` (email già registrata), `429 rate_limited`

```json
// richiesta
{ "company": "Acme Srl", "email": "hr@acme.it", "password": "una-password-lunga" }
// risposta 201
{ "token": "eyJhbGciOiJIUzI1NiJ9...", "company": { "id": "clx1a2b3c", "name": "Acme Srl", "email": "hr@acme.it" } }
```

### POST `/auth/login`
- Body: `{ email, password }`
- Risposta `200`: come `register`
- Errori: `400 validation_error`, `401 unauthorized` (credenziali errate, messaggio generico), `429 rate_limited` (5 tentativi al minuto per email)

```json
{ "email": "hr@acme.it", "password": "una-password-lunga" }
```

### GET `/auth/me`
- Risposta `200`: `{ company: { id, name, email } }`
- Errori: `401 unauthorized`

### POST `/candidates`
Crea un candidato e il suo link d'invito (uno per candidato, una sola partita).
- Body: `{ name: string 1-80, email: string }`
- Risposta `201`: `{ id, name, email, status: "invited", inviteUrl, expiresAt }`
- Errori: `400 validation_error`, `401 unauthorized`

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
- `score`, `solvedCount`, `durationSec` sono `null` finché la sessione non è chiusa.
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
Dettaglio del candidato: punteggio, enigmi, metriche, timeline per enigma. **Niente eventi grezzi** (regola di docs/dati.md): la timeline contiene solo tappe aggregate, i `position_sample` diventano solo la metrica di esplorazione.
- Risposta `200`: vedi esempio. `session` e i campi calcolati sono `null` se la partita non è iniziata.
- Tempi in millisecondi. `timeMs` = dalla prima apertura dell'enigma alla risposta corretta (o alla fine sessione se non risolto); `activeMs` = somma dei periodi con l'enigma aperto.
- Errori: `401 unauthorized`, `403 forbidden`, `404 not_found`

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

### DELETE `/candidates/:id`
Cancella candidato, invito, sessione, risposte, eventi e metriche. Il link d'invito smette di funzionare (`410`).
- Risposta `204` senza corpo
- Errori: `401 unauthorized`, `403 forbidden`, `404 not_found`

---

## Candidato

Flusso: `GET /play/:token` → `consent` → `start` → `GET room` → (`answers`, `hint`, `events`)* → `finish`.

### GET `/play/:token`
Dati per la schermata iniziale e l'informativa.
- Risposta `200`: `{ candidateName, companyName, status, room: { id, title, timeLimitSec, puzzleCount }, consent: { version, text } }`
- Se la partita è in corso, `status` è `"playing"` e c'è anche `session: { sessionId, remainingSec }`, per riprendere dopo un ricaricamento.
- Errori: `404 not_found`, `410 invite_expired`

```json
{
  "candidateName": "Giulia Rossi",
  "companyName": "Acme Srl",
  "status": "invited",
  "room": { "id": "dev-1", "title": "Sala server", "timeLimitSec": 1200, "puzzleCount": 5 },
  "consent": {
    "version": "2026-12-17",
    "text": "Durante il gioco misuriamo tempi, tentativi, aiuti usati, oggetti toccati, percorso nella stanza e uscite dalla finestra. ..."
  }
}
```

### POST `/play/:token/consent`
- Body: `{ accepted: true, version: string }` (`version` deve essere quella ricevuta)
- Risposta `204`. Ripetere la chiamata non è un errore.
- Errori: `400 validation_error` (`accepted` diverso da `true` o versione sbagliata), `404`, `410 invite_expired`, `409 conflict` (partita già iniziata)

```json
{ "accepted": true, "version": "2026-12-17" }
```

### POST `/play/:token/start`
Avvia la partita e il cronometro del server. Se la partita è già in corso restituisce la stessa sessione (ripresa).
- Body: nessuno
- Risposta `200`: `{ sessionId, startedAt, timeLimitSec, remainingSec }`
- Errori: `403 consent_required`, `404`, `410 invite_expired`, `410 session_closed`

```json
{ "sessionId": "clxs3ss10n", "startedAt": "2026-12-17T15:02:11.000Z", "timeLimitSec": 1200, "remainingSec": 1200 }
```

### GET `/play/:token/rooms/:roomId`
La stanza come in docs/room-schema.md, **senza** `solution` e `hints`, con lo stato degli enigmi.
- Risposta `200`: stanza + `remainingSec`; ogni enigma ha `hintsAvailable`, `hintsUsed`, `solved`, `attempts`.
- Errori: `403 consent_required`, `404`, `409 conflict` (partita non avviata), `410 session_closed`

```json
{
  "id": "dev-1",
  "title": "Sala server",
  "timeLimitSec": 1200,
  "remainingSec": 1131,
  "scene": {
    "layout": "sala-server",
    "props": [
      { "id": "terminale-1", "type": "terminal", "position": [2, 0, -3], "puzzleId": "p1" },
      { "id": "porta", "type": "door", "position": [0, 0, -6], "locked": true }
    ]
  },
  "puzzles": [
    {
      "id": "p1", "level": 1, "type": "choice", "skill": "lettura-codice",
      "title": "Cosa stampa?",
      "prompt": "Cosa stampa questo codice?",
      "data": {
        "code": ["let x = 2", "x = x * 3 + 1", "console.log(x)"],
        "options": [ { "id": "a", "text": "7" }, { "id": "b", "text": "8" }, { "id": "c", "text": "9" } ]
      },
      "hintsAvailable": 2, "hintsUsed": 0, "solved": false, "attempts": 0
    }
  ]
}
```

### POST `/play/:token/rooms/:roomId/answers`
Tentativi **illimitati**. Formato di `answer` per tipo: docs/room-schema.md.
- Body: `{ puzzleId, answer }`
- Risposta `200`: `{ correct, attempts, puzzleSolved, solvedCount, totalPuzzles, roomSolved }`
- Errori: `400 validation_error` (formato di `answer` sbagliato per il tipo), `403 consent_required`, `404`, `409 conflict` (enigma già risolto), `410 session_closed`, `429 rate_limited` (minimo 1 secondo tra due risposte allo stesso enigma)

```json
// richiesta
{ "puzzleId": "p2", "answer": { "line": 3, "text": "i--" } }
// risposta 200
{ "correct": false, "attempts": 2, "puzzleSolved": false, "solvedCount": 1, "totalPuzzles": 5, "roomSolved": false }
```

### POST `/play/:token/rooms/:roomId/hint`
Restituisce l'aiuto successivo dell'enigma. Il punteggio cala (il client non sa di quanto).
- Body: `{ puzzleId }`
- Risposta `200`: `{ hint, hintNumber, hintsLeft }`
- Errori: `404`, `409 conflict` (aiuti finiti o enigma risolto), `410 session_closed`

```json
{ "hint": "Guarda cosa cambia a ogni giro del ciclo.", "hintNumber": 1, "hintsLeft": 1 }
```

### POST `/play/:token/events`
Eventi di gioco a gruppi. Tipi e campi: sezione "Eventi" qui sotto, scopo in docs/dati.md.
- Body: `{ sessionId, events: [ { id, t, type, roomId?, puzzleId?, data? } ] }`, da 1 a 100 eventi, corpo massimo 64 KB.
- Risposta `200`: `{ accepted, duplicates, discarded }` (contatori)
- Eventi con `id` già ricevuto: ignorati (`duplicates`). Tipo sconosciuto o campi non validi: scartati (`discarded`), senza far fallire il gruppo.
- Accettati anche nei 60 secondi dopo la chiusura della sessione (per l'ultimo invio).
- Errori: `400 validation_error` (corpo non valido o `sessionId` diverso), `403 consent_required`, `413 too_many_events`, `410 session_closed` (oltre i 60 secondi), `429 rate_limited` (più di 2 chiamate al secondo)

```json
{
  "sessionId": "clxs3ss10n",
  "events": [
    { "id": "6f1c2a1e-6a43-4a5e-9b52-0d6f8e1b7a10", "t": 5200, "type": "puzzle_open", "roomId": "dev-1", "puzzleId": "p1" },
    { "id": "0b7d3e55-2c1f-4d8a-a3c9-5e2f9a7b1c44", "t": 6000, "type": "position_sample", "roomId": "dev-1", "data": { "x": 1.5, "z": -2.25 } }
  ]
}
```

### POST `/play/:token/finish`
Chiude la partita. Il candidato **non** vede il punteggio.
- Body: nessuno
- Risposta `200`: `{ solvedCount, totalPuzzles, durationSec, message }`
- Se il tempo è già scaduto il server ha chiuso la sessione: `finish` restituisce comunque il riepilogo (non è un errore).
- Errori: `403 consent_required`, `404`, `409 conflict` (partita non avviata)

```json
{ "solvedCount": 4, "totalPuzzles": 5, "durationSec": 869, "message": "Grazie Giulia! Hai risolto 4 enigmi su 5. L'azienda ti contatterà." }
```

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

## Regole
- Il tempo lo misura il server da `start`. Allo scadere di `timeLimitSec` la sessione si chiude da sola (`endReason: "timeout"`).
- L'invito scade dopo 7 giorni se la partita non è iniziata. Una partita per invito.
- Gli enigmi sono tutti apribili dall'inizio, in ordine di livello; la porta si apre quando sono tutti risolti.
- Punteggio calcolato solo dal server: per enigma `maxPoints` ridotto per errori e aiuti; mai inviato al candidato.
- L'azienda vede punteggi, metriche e timeline aggregata, mai gli eventi grezzi né i `position_sample`.
- Conservazione: 180 giorni dalla fine della sessione, poi cancellazione automatica (docs/dati.md).
- Rate limit: login 5/minuto per email; endpoint candidato 60/minuto per token.
