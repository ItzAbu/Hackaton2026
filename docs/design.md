# Direzione visiva: "La linea"

Vale per sito, area aziende, area utente, admin e gioco. Token in `web/src/styles/design-tokens.css` (prefisso `--se-`),
componenti in `web/src/company/company.css` (`co-*`), pagine pubbliche in `web/src/company/landing/landing.css` (`lp-*`).

## L'idea
Una partita è tempo che passa stanza dopo stanza. La si disegna com'è: **una linea blu in scala con i minuti**, in cui ogni
stanza è lunga quanto il suo tempo massimo (6, 8, 10, 12 e 14 minuti). Tutto il resto è fondo chiaro, titoli leggeri e respiro.

L'elemento da ricordare è uno solo e torna dove il tempo o l'ordine contano:
- **Home**: sotto l'immagine grande. Scegliere una stanza accende la linea fin lì e mostra la schermata vera.
- **Dettaglio candidato**: quando ogni enigma è stato risolto e dove la partita si è fermata (`RoomsPath`, calcolo in `line.ts`).
- **Passi, roadmap, timeline, caricamento**: la stessa linea, in forma più semplice.

## Colore
| Token | Valore | Uso |
| --- | --- | --- |
| `--se-cabinet` | #f3f5f3 | fondo di ogni pagina |
| `--se-sheet` | #ffffff | foglio: tabelle, moduli, la linea della partita |
| `--se-plate` | #e4e8e5 | avvisi, comandi spenti |
| `--se-metal` | #d5d9d5 | fondo delle barre e delle immagini |
| `--se-seam` / `--se-track` | #c3cac5 / #a7b0aa | filetto tra righe / linea non percorsa |
| `--se-edge` | #6d7671 | bordo di campi e pulsanti |
| `--se-ink` / `--se-ink-2` | #0b1f4d / #3c4860 | testo e tacche / testo secondario |
| `--se-blue` / `--se-blue-deep` | #1565c0 / #0d4a94 | azione e linea percorsa / link e focus |
| `--se-lamp` | #f5c400 | solo "adesso" e "selezionato", sempre con bordo o testo navy |
| `--se-ok` / `--se-err` | #1c6841 / #a3261b | messaggi di esito, sempre con una parola |

Il giallo non decora mai. Niente fasce di colore pieno: il blu è della linea e del pulsante principale.

## Caratteri
Un carattere solo, **Barlow** (licenza OFL, in locale). Titoli h1 e h2 a 400, grandi e stretti di spaziatura; h3, pulsanti ed
etichette a 600; testo a 400, 16 px nelle aree con accesso e 17 px sul sito, righe sotto gli 80 caratteri. Numeri tabellari.

## Griglia
- Sito largo 1240 px, area con menu 1120 px, margini 32-40 px (18 su telefono). Tutto a sinistra.
- Tra due sezioni c'è solo spazio: 104 px sul sito (72 su telefono), 24-32 nelle aree.
- Titolo a sinistra (4 parti) e contenuto a destra (8), oppure titolo sopra e contenuto a tutta larghezza.
- Su telefono i fogli bianchi arrivano ai bordi dello schermo e la linea diventa verticale.

## Forme
- **Foglio**: bianco, angoli vivi, senza bordo né ombra. Una sezione che si legge e basta sta sul fondo, senza foglio.
- **Tacca** navy: inizio di una stanza, valore su una barra. **Segno** tondo: pieno se risolto, vuoto se no. Se due segni
  cadono vicini si impilano, non si spostano nel tempo.
- **Pulsante**: bordo sottile, angoli da 4 px; uno solo pieno e blu per schermata, dove possibile.
- **Voce attiva** (menu, schede): un tratto blu di 4 px.
- **Etichetta** (`.lp-tag`): solo "Esempio" e "Consigliato".
- **Stato**: un tondo e sempre una parola.

## Dati
- Le barre sono fili da 4 px con la tacca sul valore e il numero accanto. Prima la tabella, poi il grafico.
- La linea usa solo dati ricevuti: tempi delle stanze, enigmi, durata. Se i tempi massimi non tornano con il limite della
  partita i tratti sono uguali e la nota sulla scala sparisce; se manca il momento di un enigma, manca il suo segno.
- Un punteggio non sta mai da solo: vicino si dice che è un supporto alla decisione. I dati finti portano "Esempio".
- In stampa restano la linea, le barre e tutte le schede del dettaglio.

## Movimento
Si muove solo ciò che una persona ha azionato: la linea che si accende (160 ms), l'immagine della stanza (300 ms).
Fa eccezione il caricamento. Niente comparse allo scorrimento. Con `prefers-reduced-motion` non si muove nulla.

## Testi
- Frasi brevi, "tu", verbi concreti. Si dice cosa succede: "Scegli Pro", "Gioca la demo", non "Scopri di più".
- Si scrive ciò che c'è: due ruoli pronti, cinque stanze, 50 minuti al massimo. I limiti si dicono in pagina.
- Un pulsante e il risultato usano la stessa parola.

## Per area
- **Aziende e admin**: menu di solo testo a sinistra, titolo grande, tabelle su fogli.
- **Area utente**: menu in alto, un foglio alla volta.
- **Gioco**: barra chiara in alto con la linea e il tempo; l'enigma è agganciato a destra, al centro sui telefoni in
  orizzontale. La stanza 3D resta visibile e senza velature.

## Da non fare
- Etichette maiuscole sopra i titoli, sfumature, bagliori, vetro sfocato, ombre, viola.
- File di schede uguali con icona; iniziali in un cerchio al posto delle foto; frecce dopo i pulsanti.
- La linea usata come decorazione, dove non c'è un tempo o una sequenza.
- Promesse non dimostrate: "oggettiva", "senza bias", "per qualsiasi settore". Clienti, numeri o recensioni inventati.
- Immagini di repertorio o generate al posto delle schermate del gioco.

## Accessibilità
Contrasto AA (4,5:1 per i testi, 3:1 per bordi dei comandi), focus blu di 3 px, bersagli da 44 px, link di salto, pagina `inert`
col menu aperto, nessuno scorrimento orizzontale a 360 px. Il colore non è mai l'unico segnale: i segni della linea hanno
anche il testo per i lettori di schermo.
