# Contratto API

Base: `/api`. Risposte in JSON. Errori: `{ "error": "codice", "message": "testo" }` con status HTTP corretto.

## Aziende (richiedono accesso)
| Metodo | Percorso | Cosa fa |
| --- | --- | --- |
| POST | `/auth/register` | crea azienda: `{ company, email, password }` |
| POST | `/auth/login` | `{ email, password }` → `{ token }` |
| GET | `/roles` | ruoli disponibili con descrizione e numero di stanze |
| POST | `/positions` | `{ title, role }` → posizione |
| GET | `/positions` | elenco delle posizioni dell'azienda |
| POST | `/positions/:id/invites` | `{ name, email }` → `{ inviteId, url }` |
| GET | `/positions/:id/results` | classifica candidati con punteggio totale e per competenza |
| GET | `/candidates/:sessionId/report` | dettaglio: stanze, tempi, tentativi, competenze |
| GET | `/candidates/:sessionId/metrics` | metriche derivate per competenza (vedi docs/dati.md) |
| DELETE | `/candidates/:sessionId` | cancella tutti i dati della sessione |

## Candidato (token d'invito nell'URL, nessun account)
| Metodo | Percorso | Cosa fa |
| --- | --- | --- |
| GET | `/play/:token` | `{ candidateName, role, rooms: [{ id, level, title, locked }], consentText }` |
| POST | `/play/:token/consent` | `{ accepted: true, textVersion }`; obbligatorio prima di `start` |
| POST | `/play/:token/start` | avvia la sessione → `{ sessionId }`; una sola volta per invito; senza consenso risponde 403 |
| POST | `/play/:token/events` | `{ sessionId, events: [{ id, t, type, roomId?, puzzleId?, data? }] }`, massimo 100 per chiamata → 204. Tipi e campi: docs/dati.md |
| GET | `/play/:token/rooms/:roomId` | stanza **senza soluzioni**, solo se sbloccata |
| POST | `/play/:token/rooms/:roomId/answers` | `{ puzzleId, answer }` → `{ correct, attemptsLeft, roomSolved }` |
| POST | `/play/:token/rooms/:roomId/hint` | `{ puzzleId }` → `{ hint }`, riduce il punteggio |
| POST | `/play/:token/finish` | chiude la sessione → `{ totalScore, bySkill, message }` |

## Regole
- Il tempo della stanza lo misura il server dal momento in cui la stanza viene richiesta.
- Il token d'invito scade dopo 7 giorni. Dopo `finish` non accetta altre risposte.
- Nessuna risposta al candidato contiene un campo `solution`.
- Gli eventi con `id` già ricevuto si ignorano. Gli eventi di tipo non previsto si scartano.
- L'azienda riceve punteggi e metriche, non gli eventi grezzi.
