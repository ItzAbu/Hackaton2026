# Come si lavora

L'installazione l'ha già fatta `installa-pc-frontend.ps1` o `installa-pc-backend.ps1`: programmi, repository, branch del team, configurazione di GPT e scorciatoie. Se qualcosa non va, rilanciate l'installer: rifà solo quello che manca.

## Cos'è il progetto
Una piattaforma in cui le aziende valutano i candidati con escape room 3D, una per ruolo. Leggete `docs/prodotto.md` e `docs/roadmap.md`: la roadmap dice cosa fa ogni team in ogni fase.

## Prima volta

1. Aprite `avvia-claude.cmd` e accedete con il vostro account Claude Pro.
2. Scrivete il contratto API, una volta sola. Sul PC frontend, in un terminale nella cartella del progetto:

   ```
   git switch main
   ```

   Aprite `avvia-claude.cmd`, passate in modalità plan (Shift+Tab) e fate scrivere `docs/api-contract.md` descrivendo l'app. Poi:

   ```
   git add docs/api-contract.md
   git commit -m "Contratto API"
   git push
   git switch frontend
   git merge main
   git push
   ```

3. Sul PC backend:

   ```
   git fetch
   git merge origin/main
   git push
   ```

## Ogni giorno

| Finestra | A cosa serve | Cosa scrivere dentro |
| --- | --- | --- |
| `avvia-claude.cmd` | Capo team Claude con i sotto-agenti | `/team-frontend <obiettivo>` oppure `/team-backend <obiettivo>` |
| `avvia-gpt.cmd` | GPT per i task ripetitivi, senza consumare il Pro | `/gpt frontend` oppure `/gpt backend` |
| `avvia-tunnel-mac.cmd` (solo frontend) | Collegamento al Mac per le immagini | Niente: lasciatela aperta |

Quando GPT ha finito la coda, dite al capo Claude di controllarla.

## Unire il lavoro, ogni ora circa

Una persona:

```
git switch main
git pull
git merge origin/frontend
git merge origin/backend
git push
```

Poi ognuno, sul proprio branch:

```
git fetch
git merge origin/main
git push
```

I due team toccano cartelle diverse, quindi i conflitti dovrebbero essere rari.

## Storico

Ogni modifica va in `docs/log/<team>.md` con `node tools/log.mjs`. Le decisioni comuni vanno in `docs/log/decisioni.md`.

## Grafiche dal Mac

1. Sul Mac: Draw Things con il modello Z Image Turbo, API Server attivo in HTTP sulla porta 7860, app aperta.
2. Sul Mac: Impostazioni di Sistema > Generali > Condivisione > Login remoto.
3. Sul PC frontend: aprite `avvia-tunnel-mac.cmd` e lasciatelo aperto.
4. Le grafiche sono elencate in `docs/assets.json`, con uno stile comune. Prova: `node tools/genera_asset.mjs`
5. Normalmente le chiede da solo l'agente `fe-immagini`. Genera immagini 2D (texture, sfondi, poster), non modelli 3D.

## Quota Claude Pro

Controllate con `/usage`. Se un account sta per finire, usate meno agenti in parallelo, mandate più task a GPT e rimandate il revisore.
