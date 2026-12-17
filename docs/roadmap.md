# Roadmap hackathon

Obiettivo: un percorso completo per **un ruolo (sviluppatore) con 3 stanze**. Il resto solo dopo.

## Fase 0 - insieme
- [ ] Controllare e correggere docs/api-contract.md e docs/room-schema.md, poi commit su main
- [ ] Decidere nome del prodotto e stile grafico (compilare `style` in docs/assets.json)

## Fase 1 - fondamenta, in parallelo
| Frontend | Backend |
| --- | --- |
| [ ] Creare web/ (Vite, React, TypeScript, three.js) | [ ] Creare server/ (Fastify, Prisma, SQLite) |
| [ ] Design system e componenti base | [ ] Schema database: aziende, posizioni, inviti, sessioni, risposte |
| [ ] Motore 3D: stanza vuota, camera in prima persona, clic sugli oggetti | [ ] Accesso aziende e token d'invito |
| [ ] Client API e tipi dal contratto | [ ] Catalogo stanze del ruolo sviluppatore (3 stanze) con soluzioni |
| [ ] Schermata di informativa e consenso | [ ] Tabelle consenso, eventi, metriche; endpoint `consent` |

## Fase 2 - il gioco
| Frontend | Backend |
| --- | --- |
| [ ] Stanza 1 giocabile: terminale, puzzle `code-fix`, porta | [ ] Endpoint `/play/...` e valutazione risposte |
| [ ] Puzzle `choice`, `sequence`, `numeric` | [ ] Punteggio per competenza e tempo |
| [ ] Schermate candidato: istruzioni, HUD, timer, riepilogo | [ ] Dashboard azienda: crea posizione, invita |
| [ ] Raccolta eventi di gioco e invio a gruppi | [ ] Ricezione eventi, metriche per competenza, cancellazione automatica |
| [ ] Texture e grafiche delle 3 stanze (Mac) | [ ] Dashboard azienda: classifica, metriche e dettaglio |

## Fase 3 - rifinitura
- [ ] Prova completa: azienda crea posizione, candidato gioca tre stanze, azienda legge il risultato
- [ ] Revisione sicurezza: nessuna soluzione al client, token scaduti, limiti di richieste
- [ ] Controllo dati: l'app raccoglie solo ciò che è in docs/dati.md
- [ ] Seconda stanza tematica (altro ruolo) solo se resta tempo
- [ ] Demo: dati di prova pronti e un candidato di esempio
