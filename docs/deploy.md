# Mettere online il sito (Railway)

Risultato: un indirizzo pubblico `https://<nome>.up.railway.app`, raggiungibile da qualsiasi dispositivo e rete. A ogni push su `main` Railway ricompila e rimette online da solo (1-3 minuti).

Come funziona: il `Dockerfile` alla radice compila `web/` e avvia `server/`, che serve sia il sito sia le API `/api` dallo stesso indirizzo. Il database SQLite sta su un volume persistente, quindi non si perde tra un aggiornamento e l'altro.

## Una volta sola (dal browser)

1. Vai su https://railway.com e accedi con GitHub.
2. **New Project → Deploy from GitHub repo** e scegli questa repository. Se non compare, clicca "Configure GitHub App" e dai accesso alla repository.
3. Nel servizio creato, apri **Settings**:
   - **Source → Branch**: `backend` finché il lavoro non è unito su `main`, poi `main`.
   - **Networking → Generate Domain**: crea l'indirizzo pubblico. Copialo.
4. **Volume**: clic destro sul servizio (o `Ctrl+K` → "Volume") → **Add Volume**, mount path `/data`.
5. **Variables** (i segreti stanno solo qui, mai nel codice):

   | Variabile | Valore |
   | --- | --- |
   | `DATABASE_URL` | `file:/data/app.db` |
   | `NETWORK_ENABLED` | `1` accende gli impianti da montare e il gioco Sistemista di rete; vuota = spenti. Non toglierla con partite in corso |
   | `JWT_SECRET` | una stringa lunga e casuale (es. generata con un password manager) |
   | `WEB_URL` | facoltativa: senza, si usa il dominio generato al punto 3 |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` | account amministratore creato o aggiornato a ogni avvio |
   | `RAILWAY_RUN_UID` | `0` (evita "permission denied" sul volume `/data`) |
   | `SEED_DEMO` | `1` solo se volete i dati demo inventati per la presentazione; altrimenti non metterla |
   | `SEED_PASSWORD` | obbligatoria se `SEED_DEMO=1`: password dell'azienda demo `demo@example.com` (non usare quella di sviluppo) |

   Per la guida agentica e i limiti servono anche le variabili di "Guida agentica e limiti per visitatore", qui sotto.

6. Railway fa il primo deploy. Quando il controllo `/api/health` è verde, apri l'indirizzo: `/company` per l'area aziende, `/play/<token>` per i candidati.

7. **Regione europea**: nelle impostazioni del servizio, regione **EU West (Amsterdam)**. Meglio prima di avere dati: con un volume collegato il cambio sposta il volume e ferma il sito nel frattempo.
8. **Sempre acceso**: nelle impostazioni del servizio la voce **Serverless** deve essere spenta. Se è accesa, dopo 5-10 minuti senza traffico il sito si addormenta e la prima richiesta può essere lenta o fallire (502). La modifica vale dal deploy successivo.

## Guida agentica e limiti per visitatore

Tutte facoltative. Senza le prime tre la guida dice che il modello non è configurato, ma si può usare con una propria chiave.

| Variabile | Valore consigliato online | A che serve |
| --- | --- | --- |
| `AGENTIC_LLM_BASE_URL` | l'indirizzo del fornitore, per esempio `https://eu.api.otari.ai/api/v1` | dove il server manda le domande. Mai `mock` online: è un modello finto |
| `AGENTIC_LLM_API_KEY` | la chiave del fornitore, scritta solo in Railway | la paga il sito: metti un tetto di spesa anche nel conto del fornitore |
| `AGENTIC_LLM_MODEL` | per esempio `alibaba/qwen3.8-flash` | il modello che risponde |
| `AGENTIC_LLM_REASONING` | vuota; `minimal` con GPT-5 mini | solo per i modelli che ragionano: `minimal`, `low`, `medium` o `high` |
| `AGENTIC_LLM_REASONING_ROOMS` | vuota (`low`) | lo stesso per le stanze scritte con lo schema JSON; conta solo se quella sopra è impostata |
| `AGENTIC_LLM_MAX_TOKENS` | vuota (1024) | lunghezza massima di una risposta; il ragionamento ha un margine a parte |
| `AGENTIC_LLM_DAILY_REQUESTS` | vuota (1000) | richieste al modello al giorno, in tutto |
| `AGENTIC_LLM_DAILY_TOKENS` | vuota (1000000) | token al giorno, in tutto: è il vero tetto di spesa. Alzala solo se il credito del fornitore basta: quando finisce, la guida si ferma |
| `AGENTIC_LLM_DAILY_TOKENS_PER_IP` | vuota (200000) | token al giorno per visitatore |
| `AGENTIC_BYOK_ROUTERS` | vuota | servizi ammessi per chi usa la propria chiave; vuota = elenco già pronto |
| `AGENTIC_PEER_TRAINING_URL` | vuota, se non c'è un partner vero | rete di un altro sito collegata come `training_advisor` |
| `AGENTIC_DENY_ORIGINS` | vuota | siti che la guida non deve mai contattare |
| `AGENTIC_ROUTER_ORIGINS` | l'indirizzo della bacheca d'esempio, se è online (`tools/bacheca-lavoro/README.md`); altrimenti vuota | altri siti che dal browser usano il nostro modello, **pagato da noi**, con gli stessi limiti per visitatore e al giorno. Origini esatte `https://...`, separate da virgola, senza percorso né `*`: con un valore sbagliato il server non parte. Ferma le pagine degli altri siti, non gli script: il tetto di spesa resta quello qui sopra |
| `CLIENT_IP_HEADER` | `x-real-ip` su Railway, dopo la prova qui sotto | l'header con l'IP del visitatore. Senza, su Railway tutti contano come una persona sola e le domande finiscono presto |

I conteggi ripartono a mezzanotte UTC e a ogni riavvio. A budget finito la guida lo dice e apre il campo per usare una propria chiave.

### GPT-5 mini su Azure OpenAI

| Variabile | Valore |
| --- | --- |
| `AGENTIC_LLM_BASE_URL` | `https://<risorsa>.openai.azure.com/openai/v1` |
| `AGENTIC_LLM_API_KEY` | una delle due chiavi della risorsa, dalla pagina "Chiavi ed endpoint" |
| `AGENTIC_LLM_MODEL` | il **nome del deployment**, non del modello |
| `AGENTIC_LLM_REASONING` | `minimal`: basta alla guida ed è la più veloce. Con `minimal` il modello chiama uno strumento alla volta, e alla guida va bene. Le stanze usano `low` da sole |

**Dati nella UE.** Conta il tipo di deployment, non solo la regione della risorsa: con "Global Standard" Azure può elaborare i dati in qualsiasi regione del mondo. Per restare nella UE serve un deployment "Data Zone Standard" o regionale ([tipi di deployment](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/deployment-types)). Per `gpt-5-mini` in Italy North è confermato solo Global Standard: gli altri tipi vanno controllati nel portale.

**Credito.** Se il credito dell'abbonamento finisce, Azure disattiva la risorsa e la guida smette di rispondere. Per questo vanno lasciati i limiti giornalieri predefiniti.

Prova, dalla cartella `server/`: `npx tsx ../tools/prova-ia.mjs`. Manda una richiesta sola, dice che cosa non va e non mostra mai la chiave.

I token di ragionamento si pagano e contano nel budget: ogni richiesta ne prenota da 1024 (`minimal`) a 16384 (`high`) in più, poi restano solo quelli usati davvero. GPT-5 mini su Azure si ritira il 13/07/2027.

### Quando NON usare `CLIENT_IP_HEADER`

Il server crede a quell'header. Se il visitatore può scriverlo da sé, si inventa un IP nuovo a ogni chiamata e tutti i limiti per IP (accesso, registrazione, demo, guida) non valgono più. Lasciala vuota:

- in locale, in rete locale o se il server si raggiunge anche senza passare dal proxy;
- su Netlify: l'IP arriva già dalla funzione;
- con un tunnel Cloudflare sullo stesso PC: lì si usa `TRUST_PROXY=loopback`. `X-Real-IP` lo scriverebbe il visitatore;
- con `x-forwarded-for`: può contenere valori scritti dal visitatore. Per quello c'è `TRUST_PROXY`;
- su Railway se davanti c'è un altro proxy, per esempio Cloudflare: l'header può contenere l'IP di quel proxy.

La documentazione di Railway dice che `X-Real-IP` contiene l'IP del visitatore, ma non dice che un valore inventato viene sempre sostituito. Va provato online, una volta. Queste 21 richieste vuote non arrivano al modello e non costano nulla:

```
for i in $(seq 1 21); do curl -s -o /dev/null -w "%{http_code} " -X POST -H "Content-Type: application/json" -H "X-Real-IP: 203.0.113.$i" -d "{}" https://<sito>/api/agentic/llm/chat/completions; done
```

Deve finire con `429`: l'IP inventato non conta. Se l'ultimo è `400` ripeti subito il comando (il minuto può essere scattato a metà); se resta `400` l'header si può falsificare: togli `CLIENT_IP_HEADER`. Poi, entro lo stesso minuto, apri la guida da un'altra rete (per esempio il telefono senza wifi): deve rispondere. Se dà "troppe richieste", l'header non arriva e tutti contano ancora come uno.

## Durante la gara (9-19 gennaio)

Il sito deve restare quello del video e del testo consegnato, anche se qualcuno fa un push.

1. **Staccare la pubblicazione automatica**: nelle impostazioni del servizio, alla parte sul collegamento con GitHub, premi **Disable** per i deploy automatici. Da quel momento un push su `main` non cambia più il sito.
2. Serve una correzione urgente? `Ctrl+K` → **Deploy Latest Commit**: pubblica l'ultimo commit del branch collegato. I conteggi del giorno ripartono da zero.
3. Dopo il 19 gennaio si riaccende dallo stesso punto.

Come indirizzo della guida si dà `https://<sito>/guida`. Se il modello del sito non risponde o il budget è finito, il controllo automatico della gara passa solo da lì, perché trova il campo per la chiave. Da `/` e da `/skillescape_guide` (che per il controllo apre la home) in quel caso fallisce.

Mattina e sera, da qualsiasi computer con Node:

```
node tools/controllo-gara.mjs https://<sito>
```

Controlla server, file pubblici, MCP e una domanda vera al modello (conta nel budget). Se una riga dice `ERRORE` qualcosa non va, e il comando esce con 1.

## Ogni giorno

Niente, tranne nei giorni della gara (sopra): quando una persona fa il giro di unione su `main` (vedi LEGGIMI.md) e il push, il sito online si aggiorna da solo. Lo stato del deploy e i log sono nella scheda **Deployments** di Railway.

## Attenzione

- In produzione il server **non parte** se `JWT_SECRET` ha meno di 32 caratteri o se manca `WEB_URL`: è voluto.
- Il container gira come utente `node`, non root. Se il provider monta il volume `/data` di proprietà di root e il log dice "permission denied" sul database, su Railway aggiungi la variabile `RAILWAY_RUN_UID=0`; su altri provider imposta i permessi del disco per l'utente 1000.
- Senza `SEED_DEMO=1` l'azienda demo (`demo@example.com`) viene cancellata all'avvio, così non resta un account con password nota.

- Il sito è **pubblico**: chiunque abbia l'indirizzo può registrare un'azienda. Va bene per la demo; prima di usarlo con candidati veri serve la revisione di sicurezza (docs/todo.md).
- Con `SEED_DEMO=1` i dati demo vengono ricreati a ogni avvio (sono persone e partite inventate). Toglietela dopo la presentazione.
- Se un deploy fallisce, il sito resta alla versione precedente: guardate i log del build in Railway.

## Prova in locale (facoltativa, serve Docker Desktop avviato)

```
docker build -t escape-hiring .
docker run --rm -p 3000:3000 -e JWT_SECRET=prova-locale-lunga -e DATABASE_URL=file:/tmp/app.db escape-hiring
```
Poi apri http://localhost:3000/company.
