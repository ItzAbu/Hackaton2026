# Proposta: le aziende creano i propri giochi

Stato (22/12/2026): l'utente ha scelto di partire dalle stanze già pronte. Poi vuole che le aziende creino anche le stanze, con attività interattive e non solo domande.

**Passo 1, in corso:** l'azienda sceglie e ordina da 1 a 5 stanze già pronte dello stesso ruolo. L'invito salva una copia dell'elenco, quindi le versioni descritte sotto non servono ancora.
**Passo 2, da progettare e rivedere con l'utente:** stanze create dall'azienda: ambiente, arredi in posizioni sicure, prove scritte da lei e attività interattive compilabili (fili da collegare, quadro, multimetro, registro, documenti, calcolatrice: nel motore ci sono già).

## Idea
L'azienda non disegna stanze 3D: sceglie ambienti già pronti e ci mette dentro le prove. Il sistema appoggia da solo ogni prova su un oggetto della stanza (gli `slot` esistono già). Così il gioco è sempre giocabile, anche da telefono e visore.

## Percorso per l'azienda (/company/games/new)
1. **Base:** partire da un gioco esistente o da zero. Nome, mansione, descrizione per il candidato.
2. **Stanze:** da 1 a 5, scelte tra gli ambienti pronti (ufficio, cantiere, archivio), con titolo e tempo.
3. **Prove:** per ogni stanza, dal nostro archivio oppure scritte dall'azienda.
4. **Anteprima:** l'azienda gioca la partita, senza salvare un candidato né un punteggio.
5. **Pubblica:** da quel momento si può usare negli inviti.

## Prove scrivibili dall'azienda
| Tipo | Cosa compila l'azienda |
| --- | --- |
| Scelta | domanda, da 2 a 6 risposte, quella giusta |
| Ordine | passaggi nell'ordine giusto (li mescola il server) |
| Abbinamento | coppie (le mescola il server) |
| Numero | risultato, tolleranza, unità |

Per tutte: competenza, tempo previsto, fino a 2 aiuti. Non nella prima versione: codice da correggere (serve una variante per ogni linguaggio), viste pratiche, immagini caricate, testo libero (andrebbe corretto a mano).

## Regole
- Le soluzioni restano sul server. Chi crea il gioco vede solo quelle scritte dalla sua azienda; delle prove del nostro archivio vede testo e competenza, non la risposta.
- Un gioco pubblicato non cambia più: ogni modifica crea una nuova versione. Le partite già iniziate e i risultati vecchi restano sulla loro, e il confronto avvisa se le versioni sono diverse.
- Punteggio uguale agli altri giochi. Il report segnala che le prove sono state scritte dall'azienda e non verificate da noi.
- Alla pubblicazione l'azienda conferma che le prove riguardano la mansione e non chiedono dati personali, salute, opinioni, famiglia o origine. Il candidato può segnalare una prova.
- Solo testo semplice, con limiti di lunghezza e di numero. Ogni gioco è visibile solo all'azienda che l'ha creato.
- Un gioco con partite si archivia, non si cancella.

## Come si costruisce
- **Ostacolo principale:** oggi il catalogo sta nel codice e si legge in modo immediato (`registry.ts`: `ROOMS_BY_ID`, `findPuzzle`), anche da punteggio, risposte e tempi. Il primo passo è far passare tutti da una funzione unica che, data la partita, restituisce il suo gioco. I tre giochi attuali devono comportarsi in modo identico.
- **Dati nuovi:** `Game` (azienda, nome, stato bozza, pubblicato o archiviato) e `GameVersion` (numero, contenuto controllato con zod, data). `Candidate` e `Session` ricordano la versione. Nessun dato personale in più, tranne chi ha creato il gioco, se lo vogliamo.
- **API:** `/api/company/custom-games`: elenco, creazione, modifica della bozza, anteprima, pubblicazione, archivio. Va aggiunta al contratto.
- **Web:** la procedura al posto di "Crea gioco" e "Modifica gioco"; scelta del gioco in inviti, filtri, report e CSV.
- **Controlli prima di pubblicare:** ogni stanza ha abbastanza prove e oggetti, tempi realistici, una sola risposta giusta, nessun doppione.

## Tappe
| Tappa | Risultato | Chi |
| --- | --- | --- |
| A | il server legge i giochi da un punto solo, senza cambiare nulla per chi gioca | Opus |
| B | comporre un gioco con stanze e prove del nostro archivio, anteprima, pubblicazione, inviti | Opus, poi Sonnet |
| C | prove scritte dall'azienda, con i quattro tipi | Sonnet |
| D | facoltativa: bozza delle prove con l'IA a partire dall'annuncio, sempre rivista da una persona | serve ok su costi e fornitore |

La tappa A viene dopo gli enigmi solo per la demo (P4), perché tocca gli stessi file.

## Da decidere insieme
1. Prima versione: solo comporre (A e B) o anche scrivere le prove (A, B e C)? Consiglio: A, B e C, perché scrivere le proprie prove è il motivo per cui un'azienda la userebbe.
2. In quali piani: tutti o solo Pro ed Enterprise? Consiglio: Pro ed Enterprise. Va deciso anche se i giochi creati contano nel limite di 3 e 8 giochi.
3. Controllo dei contenuti: basta la conferma dell'azienda o li approva l'admin? Consiglio: conferma dell'azienda più segnalazione del candidato.
4. Punteggio minimo o esclusione automatica: no, decide sempre una persona.
5. IA per le bozze: sì o no, e con quale spesa.
