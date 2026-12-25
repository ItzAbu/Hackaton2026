# Il sito su un PC di casa

Docker avvia il sito, un tunnel Cloudflare lo porta online con HTTPS. Nessuna porta aperta sul router, l'IP di casa non si vede. Bastano 8 GB di memoria. Se manca la corrente o internet il sito è spento: per i giorni della giuria è più sicuro un hosting ([deploy.md](deploy.md)).

## 1. Preparare il PC (una volta)

Ubuntu Server su un PC senza file personali, se possibile sulla rete ospiti del router. Nel BIOS attiva l'accensione automatica quando torna la corrente. Il disco cifrato protegge i dati se rubano il PC, ma a ogni riavvio qualcuno deve scrivere la password: con candidati veri conviene, con soli dati di prova no.

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y git unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades   # aggiornamenti di sicurezza da soli: rispondi Sì
sudo ufw allow OpenSSH && sudo ufw enable
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER                     # poi esci e rientra
```

## 2. Scaricare e configurare (una volta)

```bash
git clone https://github.com/ItzAbu/Hackaton2026.git skillescape && cd skillescape
cp .env.example .env && chmod 600 .env
sed -i "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
mkdir -p copie && sudo chown 1000:1000 copie && sudo chmod 700 copie
nano .env      # WEB_URL, ADMIN_EMAIL, ADMIN_PASSWORD
```

Le chiavi stanno solo in `.env`, che git ignora.

## 3. Avviare in locale

```bash
docker compose up -d --build
```

La prima volta scarica e compila tutto: ci vogliono alcuni minuti. Poi il sito è su http://localhost:3000, solo da quel PC.

## 4. Andare online

Serve un dominio gestito da Cloudflare.

1. Nel pannello Cloudflare crea un tunnel di tipo "Cloudflared" e copia il token in `.env`, alla riga `TUNNEL_TOKEN=`.
2. Nel tunnel aggiungi l'indirizzo pubblico: il tuo dominio, tipo `HTTP`, destinazione `sito:3000`.
3. In `.env` metti lo stesso indirizzo in `WEB_URL`, con `https://` e senza barra finale.
4. Avvia:

```bash
docker compose --profile online up -d --build
```

Controllo, da un altro computer con Node: `node tools/controllo-gara.mjs https://<sito>`.

## Ogni giorno

| Cosa | Comando |
| --- | --- |
| Stato | `docker compose ps` |
| Log | `docker compose logs -f --tail 100` |
| Spegnere | `docker compose --profile online down` |
| Riaccendere | `docker compose --profile online up -d` |
| Aggiornare | `git pull && docker compose --profile online pull tunnel && docker compose --profile online up -d --build --pull always` |

Dopo un riavvio del PC il sito riparte da solo. `down` non cancella i dati; **`down -v` sì**: non usarlo.

## Copie del database

Il server ne fa una al giorno in `copie/` e tiene le ultime 7. Contengono dati personali: portale fuori da quel PC, su un disco cifrato, e cancella quelle più vecchie di 7 giorni. Conserva a parte anche `.env`.

```bash
sudo cp copie/skillescape-*.db /percorso/del/disco/
```

Tornare a una copia (quello che è successo dopo si perde, e ricompare chi nel frattempo si è cancellato: va tolto di nuovo):

```bash
docker compose --profile online down
docker compose run --rm --no-deps --user root --cap-add CHOWN --cap-add DAC_OVERRIDE sito sh -c 'cp /copie/skillescape-2027-01-08.db /data/app.db && rm -f /data/app.db-journal && chown node:node /data/app.db'
docker compose --profile online up -d
```

## Email

L'invio automatico è spento. I messaggi che il sito avrebbe spedito (conferma dell'account, nuova password, inviti, esito delle richieste) arrivano in **Amministrazione → Richieste → Messaggi da mandare**: li apri nella tua posta, li mandi e premi "Fatto, togli". Mandali solo all'indirizzo indicato. Dopo 7 giorni si cancellano da soli.

## Che cosa protegge il sito

- Sito e tunnel girano in contenitori senza privilegi, con limiti di memoria e di processi.
- La porta 3000 risponde solo dal PC stesso; da fuori si passa dal tunnel.
- Limiti per visitatore su accesso, registrazione, demo e guida, con l'IP vero passato da Cloudflare.
- A ogni push GitHub avvia il pacchetto e prova questi punti (`tools/prova-docker.sh`), tranne il tunnel.

Prima di invitare candidati veri servono il titolare dei dati e i contatti nell'informativa.
