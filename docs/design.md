# Direzione visiva: "La linea"

Vale per sito, area aziende, area utente, admin e gioco. Token in `web/src/styles/design-tokens.css` (prefisso `--se-`),
componenti in `web/src/company/company.css` (`co-*`), pagine pubbliche in `web/src/company/landing/landing.css` (`lp-*`).

## L'idea
Una partita è tempo che passa stanza dopo stanza. La si disegna com'è: **una linea blu in scala con i minuti**, in cui ogni
stanza è lunga quanto il suo tempo massimo (6, 8, 10, 12 e 14 minuti). Tutto il resto è foglio chiaro, titoli leggeri e respiro.
Sito e aree con accesso stanno nello stesso luogo: il corridoio del gioco a luci spente (`company/SiteBackdrop.tsx`, una sola
istanza in `routes.tsx`). I contenuti sono fogli chiari e pieni appoggiati davanti.

L'elemento da ricordare è uno solo e torna dove il tempo o l'ordine contano:
- **Dettaglio candidato**: quando ogni enigma è stato risolto e dove la partita si è fermata (`RoomsPath`, calcolo in `line.ts`).
  Il report di esempio della home usa la stessa linea.
- **Passi, roadmap, timeline, caricamento**: la stessa linea, in forma più semplice.

## Logo
La linea delle cinque stanze piegata su sé stessa: cinque tratti lunghi 6, 8, 10, 12 e 14, da cui si leggono una S e un 5.
- Un tracciato solo, un colore solo (`currentColor`): navy sul chiaro, bianco sullo scuro. Mai blu, giallo, ombre o contorni.
- `BrandLogo` (segno e nome in Barlow 600) e `BrandMark` (solo segno) in `web/src/company/brand/Logo.tsx`; icona della scheda in
  `web/public/favicon.svg`. Regge a 16 px.
- Le proposte scartate sono in `docs/proposte/apertura/`.

## Colore
| Token | Valore | Uso |
| --- | --- | --- |
| `--se-cabinet` | #f3f5f3 | foglio grande delle aree con accesso e delle pagine pubbliche |
| `--se-sheet` | #ffffff | foglio: tabelle, moduli, la linea della partita |
| `--se-plate` | #e4e8e5 | avvisi, comandi spenti |
| `--se-metal` | #d5d9d5 | fondo delle barre e delle immagini |
| `--se-seam` / `--se-track` | #c3cac5 / #a7b0aa | filetto tra righe / linea non percorsa |
| `--se-edge` | #6d7671 | bordo di campi e pulsanti |
| `--se-ink` / `--se-ink-2` | #0b1f4d / #3c4860 | testo e tacche / testo secondario |
| `--se-blue` / `--se-blue-deep` | #1565c0 / #0d4a94 | azione e linea percorsa / link e focus |
| `--se-lamp` | #f5c400 | solo "adesso" e "selezionato", sempre con bordo o testo navy |
| `--se-ok` / `--se-err` | #1c6841 / #a3261b | messaggi di esito, sempre con una parola |

Il giallo non decora mai. Niente fasce di colore pieno: il blu è della linea e del pulsante principale. Il fondo scuro
(#05080f e #0b0f16) è quello delle stanze a luci spente: corridoio, barra e menu del sito e
delle aree, enigma della home. Mai sotto tabelle, moduli e testi lunghi.

Sul corridoio il testo è sempre bianco pieno, mai grigio: il punto più chiaro (la lampada accesa) dà 4,8:1 e la foto di riserva
5,7:1. Chi cambia le tinte in `NIGHT` (`OfficeCorridorBackdrop.tsx`) rimisura.

## Caratteri
Un carattere solo, **Barlow** (licenza OFL, in locale). Titoli h1 e h2 a 400, grandi e stretti di spaziatura; h3, pulsanti ed
etichette a 600; testo a 400, 16 px nelle aree con accesso e 17 px sul sito, righe sotto gli 80 caratteri. Numeri tabellari.

## Griglia
- Sito largo 1240 px, foglio delle aree al massimo 1160 px, margini 32-40 px (18 su telefono). Tutto a sinistra.
- Tra due sezioni c'è solo spazio: circa 104-120 px sul sito (80 su telefono), 24-32 nelle aree.
- Nella home ogni sezione ha la composizione che serve al suo contenuto e nessuna si ripete. Vietato lo schema "titolo a sinistra,
  testo a destra" applicato a tutto, come i gruppi "titolo in grassetto più una frase" e i passi numerati nei cerchi.
- Su telefono i fogli bianchi arrivano ai bordi dello schermo e la linea diventa verticale.

## Forme
- **Foglio**: bianco, angoli vivi, senza bordo né ombra. Una sezione che si legge e basta sta sul fondo, senza foglio.
- **Tacca** navy: inizio di una stanza, valore su una barra. **Segno** tondo: pieno se risolto, vuoto se no. Se due segni
  cadono vicini si impilano, non si spostano nel tempo.
- **Pulsante**: bordo sottile, angoli da 4 px; uno solo pieno e blu per schermata. Il pulsante "Chat con la guida" è sempre
  chiaro, così non fa concorrenza a quello della pagina.
- **Voce attiva** (menu, schede): un tratto blu di 4 px.
- **Etichetta** (`.lp-tag`): solo "Esempio".
- **Stato**: un tondo e sempre una parola.

## Dati
- Le barre sono fili da 4 px con la tacca sul valore e il numero accanto. Prima la tabella, poi il grafico.
- La linea usa solo dati ricevuti: tempi delle stanze, enigmi, durata. Se i tempi massimi non tornano con il limite della
  partita i tratti sono uguali e la nota sulla scala sparisce; se manca il momento di un enigma, manca il suo segno.
- Un punteggio non sta mai da solo: vicino si dice che è un supporto alla decisione. I dati finti portano "Esempio".
- In stampa restano la linea, le barre e tutte le schede del dettaglio.

## Movimento
Si muove solo ciò che una persona ha azionato: il pulsante premuto (scala .97, 160 ms ease-out), l'interruttore, la luce che
torna nella stanza. L'hover esiste solo con un puntatore fine.
Fanno eccezione il caricamento e il corridoio della home: scorrendo si avanza, e ogni sezione con `data-door` ha la sua porta, con
la lampada accesa quando ci si arriva. Un inseguimento breve dello scorrimento, poi fermo: da fermo non disegna fotogrammi.
Niente comparse allo scorrimento. Con `prefers-reduced-motion` non si muove nulla, nemmeno il corridoio.

## Testi
- Frasi brevi, "tu", verbi concreti. Si dice cosa succede: "Scegli Pro", "Gioca la demo", non "Scopri di più".
- Si scrive ciò che c'è: due ruoli pronti, cinque stanze, 60 minuti al massimo. I limiti si dicono in pagina.
- Un pulsante dice cosa succede dopo: "Crea l'account azienda", non "Richiedi una demo".
- Prova a logo coperto: se un titolo va bene anche sul sito di un altro, si riscrive.
- Italiano e inglese dicono le stesse cose (testi della home in `landing/texts.ts`). Gioco e aree con accesso sono solo in
  italiano, e la versione inglese lo scrive.

## Per area
- **Home**: si cammina nel corridoio, una sezione per porta: apertura, come funziona, report di esempio, giochi, prezzi, domande,
  invito finale. Titoli e frasi brevi in bianco sul corridoio, il resto su un foglio pieno dal lato opposto alla porta; tra due
  fogli circa mezzo schermo di corridoio. Il blu pieno è uno: in apertura "Prepara la prova" (l'annuncio da incollare), in fondo "Prova un gioco". Il report usa i componenti
  veri dell'area aziende con dati segnati "Esempio"; l'enigma è scritto per la pagina e non viene mai dalle stanze vere.
- **Altre pagine pubbliche** (demo, guida, aiuto, privacy, roadmap, accesso, 404): corridoio fermo davanti alla prima porta, titolo
  bianco sul corridoio, contenuto su un foglio pieno, piè di pagina bianco sul corridoio. Senza WebGL c'è una foto scurita.
- **Menu pubblico**: a sinistra Come funziona, Giochi, Prezzi e Guida; a destra lingua, "Ho un invito", accesso (o la propria area)
  e "Inizia", con il bordo e mai pieno, che sparisce a chi è collegato. Sotto i 1080 px diventa il menu a tutto schermo. Sempre scuro
  e pieno. La demo e il resto stanno nel piè di pagina.
- **Aziende e admin**: menu di solo testo a sinistra, scuro e pieno; titolo grande in bianco sul corridoio fermo; tabelle e moduli
  su fogli bianchi dentro un foglio grande. Il corridoio si vede solo ai bordi, sparisce in stampa e nell'editor delle stanze lascia
  il posto alla foto, perché lì c'è già l'anteprima 3D.
- **Menu dell'azienda**: cinque voci (Inizio, Candidati, Giochi, Impostazioni, Aiuto) e "Invita candidato" sempre in vista. Le altre
  pagine sono schede in alto nella sezione. Titolo, briciole e voce attiva di ogni indirizzo stanno in `company/nav.ts`. I gruppi
  del menu admin usano `co-nav-group`.
- **Inizio dell'azienda**: prima "Da fare adesso" (report da leggere, inviti fermi o scaduti), poi numeri e grafici.
- **Area utente**: menu in alto, scuro; un foglio alla volta davanti allo stesso corridoio.
- **Gioco**: barra chiara in alto con la linea e il tempo; l'enigma è agganciato a destra, al centro sui telefoni in
  orizzontale. La stanza 3D resta visibile e senza velature.

## Da non fare
- Etichette maiuscole sopra i titoli, sfumature, bagliori, vetro sfocato, ombre, viola.
- Velature sopra le foto: si sceglie una stanza buia o si sposta il testo dove l'immagine è scura. Sola eccezione la foto di
  riserva del corridoio.
- File di schede uguali con icona; iniziali in un cerchio al posto delle foto; frecce dopo i pulsanti.
- La linea usata come decorazione, dove non c'è un tempo o una sequenza.
- Promesse non dimostrate: "oggettiva", "senza bias", "per qualsiasi settore". Clienti, numeri o recensioni inventati.
- Immagini di repertorio o generate al posto delle schermate del gioco.

## Accessibilità
Contrasto AA (4,5:1 per i testi, 3:1 per bordi dei comandi), focus blu di 3 px (bianco sul corridoio), bersagli da 44 px, link di salto, pagina `inert`
col menu aperto, nessuno scorrimento orizzontale a 360 px. Il colore non è mai l'unico segnale: i segni della linea hanno
anche il testo per i lettori di schermo.
