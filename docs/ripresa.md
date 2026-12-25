# Riprendere il lavoro (anche da una sessione in cloud)

Aggiornato il 25/12/2026. Qui c'è lo stato; i dettagli sono nei file collegati. Il repository è pubblico: qui non si scrivono segreti, dati personali o difetti di sicurezza ancora aperti.

## Stato
- Tutto il lavoro è su `main`. Funzioni previste per la gara finite; restano la consegna e una parte facoltativa ("qualsiasi mestiere", si decide il 4 gennaio).
- Dopo un `git pull` dal 24/12 in poi: `npm ci` in `server/` e `web/`, poi in `server/` `npx prisma generate` e `npx prisma db push` (tabelle nuove).
- Notte del 25/12 in cloud: decisione, richieste, registro, tempo in più, posizioni, team, report della demo, "Impara giocando", Project manager e giochi in inglese (gli ultimi due spenti). Elenco in [backlog.md](backlog.md), F54-F63; punti da far controllare in [riletture.md](riletture.md).
- Controlli del 25/12 (mattina, sul PC): web 995 test, server 2393 su SQLite (due erano andati oltre i 5 secondi col PC sotto carico, da soli passano), tipi, lint e build ok, prova nel browser 7 su 7, solo in locale con un modello finto. A ogni push GitHub ripete i test, anche su Postgres.
- Il controllo ufficiale della gara (`check_site.mjs`, versione del 24/12) è PASS il 25/12 da `/guida`, dall'URL della rete e dalla home, in locale. Va rilanciato sul sito pubblico prima della consegna; nel cloud lo script non c'è.
- Le voci del backlog che si potevano fare senza l'utente sono chiuse (F64-F68): resta ciò che aspetta l'utente o una persona del mestiere.
- Interruttori del server, spenti: `NETWORK_ENABLED` (idraulico, sistemista), `ENGLISH_GAMES` (giochi interi in inglese).
- Mai provati: modello vero, sito in HTTPS, telefono, Quest, Safari.
- Pacchetto per il PC di casa pronto (Docker, tunnel, copie giornaliere): [pc-casa.md](pc-casa.md). Le email non partono: i messaggi arrivano all'amministratore, in Richieste.
- Il sito è spento.

## Prossimi passi
1. Consegna della gara: [agentic-web/cosa-resta.md](agentic-web/cosa-resta.md). Funzioni nuove chiuse il 5 gennaio, invio il 9, scadenza l'11 alle 17:00.
2. Con la chiave del modello: `tools/prova-ia.mjs`, le 20 domande ([agentic-web/valutazione.md](agentic-web/valutazione.md)), 5 stanze create e rilette a mano.
3. "Impara giocando" è fatta (due lezioni di prova): una persona del mestiere le deve rileggere.

## Aspettano l'utente
PC di casa e dominio per il tunnel ([pc-casa.md](pc-casa.md)), o Railway per i giorni della giuria ([deploy.md](deploy.md)); chiave del modello, solo nelle variabili del server; titolare e contatti per l'informativa; autori presenti nella storia del repository e team su Devpost; licenza degli strumenti.

## Da non fare senza l'utente
Mettere online il sito o collegare un hosting, inviare su Devpost, raccogliere dati nuovi ([dati.md](dati.md)), spendere per servizi esterni, invitare candidati veri.

## Ambiente
- Node 24 come nel Dockerfile (in cloud c'è Node 22: va bene). Lo script di setup dell'ambiente cloud funziona: dipendenze e client Prisma sono già pronti all'avvio.
- In cloud non c'è `server/.env`: per test e prove serve `JWT_SECRET` (una stringa casuale qualsiasi, mai una chiave vera), per esempio `export JWT_SECRET=prova-$(openssl rand -hex 24)`; vale anche per `web/scripts/prova-agentic.mjs`. `npm ci` in `server/` e `web/`, poi `npx prisma generate` in `server/`.
- Test del server, sempre su un database temporaneo: `export DATABASE_URL=file:/tmp/prova.db; npx prisma db push --skip-generate; npx vitest run`. Più veloce in due parti insieme, `--shard=1/2` e `--shard=2/2`, ognuna con il suo database.
- Web: `npx tsc -p tsconfig.json --noEmit`, `npx eslint src`, `npx vitest run`, `npm run build`.
- Browser e controllo ufficiale: [agentic-web/prove.md](agentic-web/prove.md).
- Impianti e gioco di rete si vedono solo con `NETWORK_ENABLED=1`.

La memoria completa del cervello (`.team/`) resta sul PC dell'utente: contiene note riservate e non va in questo repository.
