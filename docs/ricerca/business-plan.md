# Business plan

Aggiornato il 2026-12-22. Con il listino attuale nessuno dei tre scenari va in pari entro il 2029: servono da 187.929 € a 279.110 € per coprire le perdite. Il motivo è il prezzo: un cliente porta in media 1.090 € l'anno. Raddoppiando i prezzi, a parità di clienti, lo scenario base chiude il 2029 in attivo di 23.129 €. Sono ipotesi da verificare con i primi clienti paganti.

Tipo: dato = letto in una fonte, ipotesi = scelto da noi, calcolo = ottenuto con un conto. Data: quella del dato o della pagina; se manca, il giorno in cui è stata letta.

## Clienti

Chi paga: responsabili del personale e titolari di imprese italiane che assumono sviluppatori o elettricisti. Si parte da chi assume spesso lo stesso ruolo: 1) software house e società di consulenza informatica; 2) imprese di impianti elettrici e costruzioni; 3) agenzie per il lavoro, che valutano molte persone per più aziende; 4) scuole tecniche e ITS, utili per provare i giochi e far conoscere il prodotto. Il candidato non paga mai. Il mercato raggiungibile è un tetto teorico: tutte le 29.139 imprese con almeno 50 addetti al ricavo medio base. I 169 clienti del 2029 nello scenario base sarebbero circa lo 0,6% di queste.

| Voce | Valore | Unità | Tipo | Fonte | Data | Affidabilità |
| --- | --- | --- | --- | --- | --- | --- |
| Imprese italiane con almeno 50 addetti | 29.139 | imprese | calcolo | Istat 2022: 24.796 + 4.343 (vedi mercato) | 2026-12-22 | alta |
| Mercato raggiungibile in Italia | 31.761.510 | EUR l'anno | calcolo | 29.139 imprese x 1.090 euro; tetto teorico | 2026-12-22 | bassa |
| Quota di imprese clienti nel 2029, base | 0,58 | % | calcolo | 169 / 29.139 | 2026-12-22 | bassa |

## Proposta di valore

Per l'azienda: vedere come una persona affronta un problema del mestiere prima del colloquio, con un punteggio per competenza che si può spiegare. Per il candidato: una prova breve e concreta al posto dell'ennesimo questionario, senza webcam e gratis. Frase da provare con i clienti: 'Fai provare il lavoro prima di assumere'. Da non promettere ancora: previsione del rendimento, eliminazione dei pregiudizi, riduzione dei tempi. Non abbiamo dati per dimostrarlo.

## Canali

In ordine di priorità: 1) contatto diretto con 100 imprese scelte a mano; 2) associazioni degli installatori e di categoria; 3) agenzie per il lavoro come rivenditori; 4) scuole tecniche e ITS; 5) dimostrazione giocabile sul sito, senza registrazione; 6) fiere del lavoro con un visore VR. Pubblicità a pagamento solo dopo aver misurato quanto costa un cliente con i canali diretti: con un piano da 490 euro c'è poco margine per comprarli.

## Prezzi

Listino attuale, IVA esclusa per ipotesi. Chi pubblica i prezzi chiede circa 16-24 dollari o euro per prova; noi meno di 1 euro se il piano è usato tutto. Proposta da decidere, non applicata: provare un listino più alto con i primi clienti (per esempio il doppio) e vendere anche pacchetti a candidato. Attenzione a due promesse: 'giochi illimitati' e 'candidati illimitati' in Enterprise, e 3 o 8 giochi quando i ruoli pronti sono 2.

| Prodotto | Piano | Prezzo l'anno | Prove incluse | Costo per prova |
| --- | --- | --- | --- | --- |
| SkillEscape | Starter | 490 EUR | 600 | 0,82 EUR |
| SkillEscape | Pro | 1.490 EUR | 3.000 | 0,50 EUR |
| SkillEscape | Enterprise | 3.990 EUR | illimitate | - |
| CoderPad | Starter | 960 EUR | 60 | 16,00 EUR |
| HackerRank | Starter | 948 USD | 60 | 15,80 USD |
| Codility | Online | 4.800 USD | 200 | 24,00 USD |
| TestGorilla | Core | 2.580 USD | a crediti | non confrontabile |

| Voce | Valore | Unità | Tipo | Fonte | Data | Affidabilità |
| --- | --- | --- | --- | --- | --- | --- |
| Prezzo Starter | 490 | EUR l'anno | dato | Listino del prodotto, web/src/company/plans.ts | 2026-12-22 | alta |
| Prezzo Pro | 1.490 | EUR l'anno | dato | Listino del prodotto, web/src/company/plans.ts | 2026-12-22 | alta |
| Prezzo Enterprise | 3.990 | EUR l'anno | dato | Listino del prodotto, web/src/company/plans.ts | 2026-12-22 | alta |

## Ipotesi (non sono dati)

Tutto ciò che segue è scelto da noi per fare i conti e si cambia in scenari.mjs. Le più incerte sono i nuovi clienti l'anno e il costo per trovarli: non abbiamo ancora vendite. Il conto non comprende tasse, IVA, interessi e il lavoro non pagato dei fondatori.

| Voce | Valore | Unità | Tipo | Fonte | Data | Affidabilità |
| --- | --- | --- | --- | --- | --- | --- |
| Nuovi clienti 2027, prudente | 10 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2028, prudente | 20 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2029, prudente | 35 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2027, base | 25 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2028, base | 60 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2029, base | 110 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2027, ottimista | 50 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2028, ottimista | 130 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Nuovi clienti 2029, ottimista | 260 | clienti | ipotesi | Scelta nostra, nessuna vendita da cui partire | 2026-12-22 | bassa |
| Clienti persi ogni anno, prudente | 35 | % | ipotesi | Scelta nostra attorno al 31% riportato per i piccoli clienti da Visionary Marketing (38 aziende, dati poco coerenti) | 2026-12-22 | bassa |
| Clienti persi ogni anno, base | 25 | % | ipotesi | Scelta nostra attorno al 31% riportato per i piccoli clienti da Visionary Marketing (38 aziende, dati poco coerenti) | 2026-12-22 | bassa |
| Clienti persi ogni anno, ottimista | 15 | % | ipotesi | Scelta nostra attorno al 31% riportato per i piccoli clienti da Visionary Marketing (38 aziende, dati poco coerenti) | 2026-12-22 | bassa |
| Quota Starter, prudente | 75 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Pro, prudente | 22 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Enterprise, prudente | 3 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Starter, base | 60 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Pro, base | 32 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Enterprise, base | 8 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Starter, ottimista | 50 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Pro, ottimista | 38 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Quota Enterprise, ottimista | 12 | % | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Costo per trovare un cliente, prudente | 900 | EUR | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Costo per trovare un cliente, base | 600 | EUR | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Costo per trovare un cliente, ottimista | 450 | EUR | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2027, prudente | 1 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2028, prudente | 1 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2029, prudente | 1,5 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2027, base | 1,5 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2028, base | 2 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2029, base | 3 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2027, ottimista | 2 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2028, ottimista | 3 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Persone pagate 2029, ottimista | 5 | persone a tempo pieno | ipotesi | Scelta nostra | 2026-12-22 | bassa |
| Costo di una persona | 42.445 | EUR l'anno | ipotesi | RAL media 31.441 x 1,35 (contributi 23,81%, TFR 7,4%, altri oneri circa 4%) | 2026-12-22 | bassa |
| Servizio per cliente | 40 | EUR l'anno | ipotesi | Hosting, email e assistenza: scelta nostra | 2026-12-22 | bassa |
| Costi fissi 2027 | 15.000 | EUR | ipotesi | Cloud, legale, commercialista, assicurazione, strumenti: scelta nostra | 2026-12-22 | bassa |
| Costi fissi 2028 | 18.000 | EUR | ipotesi | Cloud, legale, commercialista, assicurazione, strumenti: scelta nostra | 2026-12-22 | bassa |
| Costi fissi 2029 | 22.000 | EUR | ipotesi | Cloud, legale, commercialista, assicurazione, strumenti: scelta nostra | 2026-12-22 | bassa |
| Conformità AI Act, una tantum 2027 | 10.000 | EUR | ipotesi | Scelta nostra; può salire molto se il sistema risulta ad alto rischio | 2026-12-22 | bassa |
| Due visori Meta Quest 3 | 1.240 | EUR | ipotesi | 2 x 620, prezzo di negozio arrotondato | 2026-12-22 | bassa |
| Peso dei nuovi clienti nel primo anno | 50 | % | ipotesi | Arrivano in media a metà anno | 2026-12-22 | bassa |

## Costi

La voce più grande sono le persone, poi il costo per trovare i clienti. Il server costa poco. Il costo da tenere d'occhio è la conformità: se il punteggio usasse un modello che impara servirebbe tutta la documentazione prevista per l'alto rischio. La fonte sul costo del lavoro indica un moltiplicatore di 1,50, ma sembra contare di nuovo tredicesima e quattordicesima, già dentro la RAL: per questo usiamo 1,35.

| Voce | Valore | Unità | Tipo | Fonte | Data | Affidabilità |
| --- | --- | --- | --- | --- | --- | --- |
| RAL media sviluppatore in Italia | 31.441 | EUR | dato | [Indeed, 834 stipendi dichiarati o da annunci](https://it.indeed.com/career/developer/salaries) | 2026-12-14 | media |
| Contributi a carico dell'azienda | 23,81 | % della RAL | dato | [Fiscoinvestimenti, guida 2026; da confermare con un consulente del lavoro](https://fiscoinvestimenti.it/assumere-dipendente-costi-2026-tabella-completa/) | 2026-12-22 | bassa |
| Commissione Stripe, carte europee | 1,5 | % + 0,25 EUR | dato | [Listino Stripe Italia](https://stripe.com/it/pricing) | 2026-12-22 | alta |
| Commissione Stripe Billing | 0,7 | % | dato | [Listino Stripe Italia](https://stripe.com/it/pricing) | 2026-12-22 | alta |
| Meta Quest 3 512 GB | 619 | EUR | dato | [Unieuro, prezzo di negozio IVA inclusa](https://www.unieuro.it/online/Visori-VR/Quest-3-512-GB--Visore-VR---30-in-pi-di-risoluzione---Elaborazione-grafica-2-volte-pi-potente---Realt-virtuale-senza-cavi---Accesso-a-oltre-40-giochi-con-una-prova-di-3-mesi-inclusa-per-Meta-Horizon-pidMMT8990058601) | 2026-12-22 | media |
| Clienti piccoli persi ogni anno | 31 | % | dato | [Visionary Marketing, 38 aziende; la pagina riporta anche valori in contrasto](https://visionary-marketing.co.uk/blog/saas-churn-benchmarks-2026) | 2026-04-01 | bassa |
| Costi 2029 in persone, base | 127.335 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2029 per trovare clienti, base | 66.000 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2029 fissi, base | 22.000 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2029 legati ai clienti, base | 7.322 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |

## Tre scenari a 3 anni

Risultato vuol dire ricavi meno costi. In tutti e tre gli scenari il 2029 è ancora in perdita. Lo scenario ottimista ci arriva vicino (-12.906 €). Quello prudente dice una cosa semplice: con meno di 60 clienti in tre anni il prodotto non regge nemmeno una persona pagata.

| Scenario | Clienti 2027 / 2028 / 2029 | Ricavi 2027 / 2028 / 2029 | Risultato 2027 / 2028 / 2029 | Totale 3 anni |
| --- | --- | --- | --- | --- |
| prudente | 10 / 27 / 53 | 4.075 / 13.855 / 28.933 | -73.901 / -65.579 / -90.300 | -229.780 € |
| base | 25 / 79 / 169 | 13.625 / 53.410 / 124.260 | -92.086 / -88.627 / -98.397 | -279.110 € |
| ottimista | 50 / 173 / 407 | 32.250 / 139.320 / 357.330 | -103.096 / -71.927 / -12.906 | -187.929 € |

| Voce | Valore | Unità | Tipo | Fonte | Data | Affidabilità |
| --- | --- | --- | --- | --- | --- | --- |
| Ricavo medio per cliente, prudente | 815 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2027, prudente | 10 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2027, prudente | 4.075 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2027, prudente | 77.976 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2027, prudente | -73.901 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2028, prudente | 27 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2028, prudente | 13.855 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2028, prudente | 79.434 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2028, prudente | -65.579 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2029, prudente | 53 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2029, prudente | 28.933 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2029, prudente | 119.233 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2029, prudente | -90.300 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato dei 3 anni, prudente | -229.780 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Denaro necessario, prudente | 229.780 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio con i costi del 2029, prudente | 194 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio minimo con una persona, prudente | 137 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavo medio per cliente, base | 1.090 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2027, base | 25 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2027, base | 13.625 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2027, base | 105.711 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2027, base | -92.086 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2028, base | 79 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2028, base | 53.410 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2028, base | 142.037 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2028, base | -88.627 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2029, base | 169 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2029, base | 124.260 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2029, base | 222.657 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2029, base | -98.397 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato dei 3 anni, base | -279.110 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Denaro necessario, base | 279.110 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio con i costi del 2029, base | 171 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio minimo con una persona, base | 70 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavo medio per cliente, ottimista | 1.290 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2027, ottimista | 50 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2027, ottimista | 32.250 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2027, ottimista | 135.346 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2027, ottimista | -103.096 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2028, ottimista | 173 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2028, ottimista | 139.320 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2028, ottimista | 211.247 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2028, ottimista | -71.927 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2029, ottimista | 407 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2029, ottimista | 357.330 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2029, ottimista | 370.236 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2029, ottimista | -12.906 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato dei 3 anni, ottimista | -187.929 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Denaro necessario, ottimista | 187.929 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio con i costi del 2029, ottimista | 203 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio minimo con una persona, ottimista | 53 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |

## Punto di pareggio

Nello scenario base, con i costi del 2029, servono 171 clienti stabili tutto l'anno; a fine 2029 ce ne sarebbero 169, quindi il pareggio è vicino ma cade dopo il terzo anno. Lo scenario ottimista ne chiede di più (203) perché paga più persone. La versione minima, una persona sola e 18.000 euro di costi fissi, va in pari con 70 clienti. Con il doppio del prezzo ne bastano 77, ma l'ipotesi che i clienti restino gli stessi è forte: va provata, non data per buona.

| Voce | Valore | Unità | Tipo | Fonte | Data | Affidabilità |
| --- | --- | --- | --- | --- | --- | --- |
| Ricavo medio per cliente, base con prezzi doppi | 2.180 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2027, base con prezzi doppi | 25 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2027, base con prezzi doppi | 27.250 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2027, base con prezzi doppi | 106.011 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2027, base con prezzi doppi | -78.761 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2028, base con prezzi doppi | 79 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2028, base con prezzi doppi | 106.820 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2028, base con prezzi doppi | 143.212 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2028, base con prezzi doppi | -36.392 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Clienti a fine 2029, base con prezzi doppi | 169 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Ricavi 2029, base con prezzi doppi | 248.520 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Costi 2029, base con prezzi doppi | 225.391 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato 2029, base con prezzi doppi | 23.129 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Risultato dei 3 anni, base con prezzi doppi | -92.024 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Denaro necessario, base con prezzi doppi | 115.153 | EUR | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio con i costi del 2029, base con prezzi doppi | 77 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |
| Pareggio minimo con una persona, base con prezzi doppi | 32 | clienti | calcolo | Calcolato da docs/ricerca/scenari.mjs | 2026-12-22 | bassa |

## Come coprire le perdite

Prima strada: clienti che pagano in anticipo un progetto pilota. Seconda: Smart&Start Italia, un prestito a tasso zero sull'80% delle spese (90% per gruppi tutti under 35 o tutti femminili), con una parte a fondo perduto nel Sud. Richiede di essere startup innovativa e un progetto da almeno 100.000 euro. È un debito: va restituito. Terza: investitori, dopo i primi clienti paganti.

| Voce | Valore | Unità | Tipo | Fonte | Data | Affidabilità |
| --- | --- | --- | --- | --- | --- | --- |
| Smart&Start Italia, progetto minimo | 100.000 | EUR | dato | [Ministero delle Imprese, pagina aggiornata il 2 dicembre 2026](https://www.mimit.gov.it/it/incentivi/sostegno-alle-startup-innovative-smart-start-italia) | 2026-12-02 | alta |
| Smart&Start Italia, copertura a tasso zero | 80 | % delle spese | dato | [Ministero delle Imprese](https://www.mimit.gov.it/it/incentivi/sostegno-alle-startup-innovative-smart-start-italia) | 2026-12-02 | alta |

## Rischi

In ordine di gravità.

| Rischio | Perché conta | Cosa fare |
| --- | --- | --- |
| Il punteggio non è validato | Un cliente serio lo chiede subito | Studio pilota: punteggio confrontato con il giudizio del responsabile dopo 3-6 mesi |
| Prezzo troppo basso | Nessuno scenario va in pari entro il 2029 | Provare un listino più alto con i primi 10 clienti |
| Listino che promette più del prodotto | 3 o 8 giochi e VR, ma 2 ruoli pronti e VR da completare | Allineare il listino o segnare cosa è in arrivo |
| Norme (AI Act, GDPR) | Multe e clienti che rinunciano | Parere legale sul punteggio a regole fisse; decisione umana registrata |
| Discriminazione | Il 3D e la VR possono penalizzare età, disabilità, computer lenti | Prova equivalente senza 3D, nessun confronto tra modalità diverse |
| Soluzioni copiate o IA che risponde | Punteggi falsati | Varianti degli enigmi, breve verifica dal vivo dopo la prova |
| Concorrenti finanziati | Skillvue ha raccolto 5,5 milioni di euro nel 2025 | Restare sui mestieri tecnici, dove ci sono meno prodotti |
| Clienti che assumono poco | Pagano un anno e non rinnovano | Pacchetti a candidato, agenzie per il lavoro |

## Prime 10 azioni

I tempi sono indicativi.

| N. | Azione | Entro | Come si capisce che è fatta |
| --- | --- | --- | --- |
| 1 | Correggere le cifre di mercato nel documento aziendale | Gennaio 2027 | Le tre cifre sono come nella ricerca di mercato |
| 2 | Allineare il listino a ciò che esiste (2 ruoli, VR) | Gennaio 2027 | Nessuna promessa non mantenuta sul sito |
| 3 | Parlare con 20 responsabili del personale | Febbraio 2027 | 20 schede con problema, spesa attuale, prezzo accettato |
| 4 | Chiedere un parere legale su AI Act e GDPR | Febbraio 2027 | Parere scritto sul punteggio a regole fisse |
| 5 | Vendere 3 progetti pilota a pagamento | Marzo 2027 | 3 contratti firmati |
| 6 | Provare due listini diversi | Aprile 2027 | Almeno 10 offerte per listino |
| 7 | Avviare lo studio di validità con i clienti pilota | Aprile 2027 | Protocollo scritto e consenso dei partecipanti |
| 8 | Creare la prova equivalente senza 3D | Maggio 2027 | Un candidato la completa solo da tastiera |
| 9 | Completare la VR su Meta Quest e provarla in fiera | Maggio 2027 | Partita intera completata con il visore |
| 10 | Decidere se chiedere Smart&Start Italia | Giugno 2027 | Decisione scritta con preventivo delle spese |

Stessi contenuti in business-plan.json. Per rifare i conti: `node docs/ricerca/scenari.mjs`.
