# Apertura della home: tre bozze

| Bozza | Apertura | Logo |
| --- | --- | --- |
| [a.html](a.html) (scelta) | Il titolo parla della stanza che si vede, con la porta ancora chiusa | La linea delle cinque stanze piegata: tratti lunghi 6, 8, 10, 12 e 14, si legge S e 5 |
| [b.html](b.html) | Solo la porta, da vicino, con un titolo enorme | Una porta socchiusa nel suo vano |
| [c.html](c.html) | La linea dei minuti attraversa lo schermo | Le cinque tacche della linea, sempre più distanti |

Perché la A:
1. Il titolo ha senso solo sopra questa foto: su un altro sito non direbbe niente.
2. La stanza di notte è scura di suo: il testo si legge sul pavimento senza veli sopra l'immagine.
3. Il segno nasce dai minuti veri delle stanze e a 16 px resta una S; la porta della B sembra l'icona di un'uscita, le tacche della C sembrano un righello.
4. Su telefono la porta resta intera al centro, con il titolo sopra e il pulsante sotto.
5. La B regge peggio con il cantiere chiaro (va scurita molto) e la C anticipa la linea, che nella pagina arriva più forte con la partita.

Per cambiare idea: la home è in `web/src/company/landing/LandingPage.tsx` (sezione `lp-hero`), i testi in `landing/texts.ts`, il segno in `web/src/company/brand/Logo.tsx` e `web/public/favicon.svg`.
