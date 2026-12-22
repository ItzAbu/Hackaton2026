# Direzione visiva: "Il quadro"

Vale per sito, area aziende, candidato e admin. Token in `web/src/styles/design-tokens.css` (prefisso `--se-`).
Oggi è applicata al sito pubblico (`web/src/company/landing/`); le altre aree vanno portate qui un blocco alla volta.

## L'idea
Un quadro elettrico: lamiera grigio chiaro, piastre avvitate, interruttori, nastro da etichettatrice, fogli di carta.
È l'oggetto che i due giochi hanno in comune: la lamiera RAL 7035 è il colore degli armadi elettrici del cantiere e somiglia
alla plastica dei computer dell'ufficio anni '90. Il blu del marchio diventa il nastro delle etichette, il navy l'inchiostro.

L'elemento da ricordare è uno solo: il **quadro delle stanze** in home, dieci interruttori che accendono dieci schermate vere.
Tutto il resto sta zitto.

## Colore
| Token | Valore | Uso |
| --- | --- | --- |
| `--se-cabinet` | #d5d9d5 | lamiera: fondo di ogni pagina |
| `--se-plate` | #e8ebe8 | piastra: comandi, pulsanti secondari, barra laterale |
| `--se-sheet` | #ffffff | foglio: ciò che si legge o si compila (tabelle, moduli, report) |
| `--se-seam` | #a3aba6 | giunto: linee tra sezioni e righe |
| `--se-edge` | #747d78 | bordo di campi, pulsanti e interruttori |
| `--se-ink` / `--se-ink-2` | #0b1f4d / #3c4860 | testo / testo secondario |
| `--se-blue` / `--se-blue-deep` | #1565c0 / #0d4a94 | azione principale e nastro / link e focus |
| `--se-lamp` | #f5c400 | spia: solo "acceso", "adesso", "selezionato", sempre con testo navy |
| `--se-ok` / `--se-err` | #1c6841 / #a3261b | esito, sempre insieme a una parola |

Il giallo non decora mai. Il blu pieno su un'intera fascia si usa una volta per pagina, al massimo.

## Caratteri
- **Insegne** (`--se-font-sign`): Bahnschrift, cioè il DIN delle targhe tecniche; su Apple DIN Condensed/Alternate. Titoli h1 e h2
  al 75% di larghezza, peso 700, interlinea 1; voci, pulsanti e nastri a larghezza piena.
- **Testo** (`--se-font-text`): Verdana, il carattere da schermo degli anni '90. 15 px, interlinea 1,65, righe sotto gli 80 caratteri.
- Sono caratteri di sistema: su Android si ripiega su Roboto. Per avere titoli uguali ovunque la proposta è **Barlow** (licenza OFL),
  da ospitare in locale come Outfit. Non è stato scaricato: serve un ok.

## Griglia
- Pagina larga 1200 px, margini 24 px (16 sotto i 640 px). Tutto allineato a sinistra, niente sezioni centrate.
- Due impianti che si alternano: titolo a sinistra (4 parti) con contenuto a destra (8), oppure titolo sopra e contenuto a tutta larghezza.
- Tra due sezioni c'è un giunto (linea scura e linea chiara) e 72 px sopra e sotto (52 su telefono).

## Forme
- Il materiale dice la funzione: **foglio** = si legge o si compila, angoli vivi; **piastra** = si aziona, angoli da 3 px.
- **Nastro** (`.lp-tape`): etichetta una cosa sola, come il ruolo, "Esempio" o "Consigliato". Mai sopra un titolo per riempire.
- **Interruttore**: scelta tra poche alternative visibili. Sotto c'è sempre un `input` nativo.
- **Spia**: tonda, vuota o accesa. Con la spia c'è sempre scritto cosa significa.
- **Cartellino** con l'asola: solo per l'identità (accesso, scheda della persona).
- Pulsante: bordo inferiore da 3 px che si schiaccia al clic. Ombre: nessuna, a parte lo spessore della piastra.

## Dati
Prima la tabella, poi il grafico. Le barre hanno una tacca ogni 10 punti e il numero accanto. Un punteggio non sta mai da solo:
vicino si dice che è un supporto alla decisione. I dati finti portano il nastro "Esempio".

## Movimento
Si muove solo ciò che una persona ha azionato: scatto dell'interruttore (140 ms), schermo che si accende (280 ms), tasto che scende.
Niente comparse allo scorrimento. Con `prefers-reduced-motion` non si muove nulla.

## Testi
- Frasi brevi, "tu", verbi concreti. Si dice cosa succede: "Scegli Pro", "Gioca la demo", non "Scopri di più".
- Si scrive ciò che c'è: due ruoli pronti, cinque stanze, 50 minuti al massimo. I limiti si dicono in pagina.
- Un pulsante e il risultato usano la stessa parola.

## Per area
- **Aziende e admin**: lamiera di fondo, barra laterale a piastra, tabelle su fogli. Righe fitte, un solo pulsante blu per schermata.
- **Candidato**: un foglio alla volta (informativa, istruzioni, esito) e i cinque interruttori come avanzamento delle stanze.
  Durante la partita comanda il gioco: l'HUD resta com'è.

## Da non fare
- Sfumature, bagliori, vetro sfocato, paesaggi di sfondo.
- File di schede uguali con icona e tre righe di testo; iniziali in un cerchio al posto delle foto.
- Etichette maiuscole sopra i titoli, frecce dopo i pulsanti, una parola del titolo in un altro colore.
- Promesse non dimostrate: "oggettiva", "senza bias", "per qualsiasi settore". Clienti, numeri o recensioni inventati.
- Viti, nastri e giallo sparsi per decorare: il quadro è uno.
- Immagini di repertorio o generate al posto delle schermate del gioco.

## Accessibilità
Contrasto AA (4,5:1 per i testi, 3:1 per bordi dei comandi), focus blu di 3 px, bersagli da 44 px, link di salto, pagina `inert` col menu aperto,
nessuno scorrimento orizzontale a 360 px. Il colore non è mai l'unico segnale.
