# TODO del progetto

Elenco del 17/12, chiuso il 25/12/2026 dopo un controllo sul codice. **La lista di che cosa manca è [backlog.md](backlog.md):** le voci nuove si scrivono solo lì.

## Ancora aperte (con la voce del backlog)

| Voce del 17/12 | Backlog |
| --- | --- |
| Texture della Sala server e poster | G21 |
| Lingua inglese per i candidati (la demo è già in inglese) | A21 |
| Posizioni | G05 |
| Team con più utenti per azienda | G06 |
| Invio vero degli inviti via email | G08 |
| Informativa personalizzabile per azienda | G19 |
| Database Postgres (oggi SQLite; Docker c'è) | T02 |

## Fatte

**Candidato**
- [x] Pagina d'ingresso, passi in alto, informativa con sintesi e consenso.
- [x] Istruzioni e "Prova i comandi" prima di iniziare.
- [x] Tempo, enigmi risolti e uscita con conferma; pannelli degli enigmi.
- [x] Schermata finale senza punteggio, pagine di errore, pagina iniziale.
- [x] Tastiera, focus e movimento ridotto; gioco completo anche senza 3D.
- [x] Comandi per il telefono, al posto dell'avviso "solo computer".

**Azienda**
- [x] Accesso, panoramica, elenco con filtri, dettaglio, stampa e cancellazione.
- [x] Crea e modifica gioco, stanze proprie, report, impostazioni.
- [x] Catalogo dei giochi dal server, esportazione CSV.
- [x] Rinnovo dell'invito; la revoca è "Cancella tutti i dati".

**Qualità**
- [x] Controlli del codice puliti e prova completa nel browser col server vero (ultimo esito in [ripresa.md](ripresa.md)).
- [x] three.js scaricato solo dove serve il 3D.
- [x] Dati di esempio per la presentazione, test dei casi limite, revisione di sicurezza.
- [x] `rotationY` e `label` nelle stanze; altri ruoli oltre allo sviluppatore.

**Lasciata cadere**
- Componenti condivisi in `web/src/shared/`: la grafica comune sta in [design.md](design.md) e nei fogli di stile.
