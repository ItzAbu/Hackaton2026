# Come si lavora

L'installazione l'ha già fatta `installa-pc-frontend.ps1` o `installa-pc-backend.ps1`: programmi, repository, branch del team, configurazione di GPT e scorciatoie. Se qualcosa non va, rilanciate l'installer: rifà solo quello che manca.

## Cos'è il progetto
Una piattaforma in cui le aziende valutano i candidati con escape room 3D, una per ruolo. Leggete `docs/prodotto.md` e `docs/roadmap.md`: la roadmap dice cosa fa ogni team in ogni fase.

## Chi fa cosa

- **Cervello**: la sessione principale di Claude. Divide l'obiettivo, fissa il contratto tra i team, controlla i risultati, fa i commit.
- **Team frontend**: `capo-frontend` con gli operatori `fe-*`.
- **Team backend**: `capo-backend` con gli operatori `be-*`.
- **Ruflo** (plugin): uno swarm e una memoria per ogni team. Se `/mcp` lo dà come non connesso, riconnettetelo da lì; i comandi `npx` funzionano comunque.

## Ogni giorno

| Finestra | A cosa serve | Cosa scrivere dentro |
| --- | --- | --- |
| `avvia-claude.cmd` | Il cervello, con i due team | `/cervello <obiettivo>` |
| `avvia-gpt.cmd` | GPT per i task ripetitivi, senza consumare il Pro | `/gpt frontend` oppure `/gpt backend` |
| `avvia-tunnel-mac.cmd` (solo frontend) | Collegamento al Mac per le immagini | Niente: lasciatela aperta |

Quando GPT ha finito la coda, dite al cervello di controllarla.

## Branch

Si lavora tutti su `main` (GitHub, `origin`): i vecchi branch `frontend` e `backend` sono già uniti lì. Prima di iniziare fate `git pull`. Se lavorate da due computer, datevi obiettivi di team diversi.

## Storico

Ogni modifica va in `docs/log/<team>.md` (o `cervello.md`) con `node tools/log.mjs`. Le decisioni comuni vanno in `docs/log/decisioni.md`.

## Grafiche dal Mac

1. Sul Mac: Draw Things con il modello Z Image Turbo, API Server attivo in HTTP sulla porta 7860, app aperta.
2. Sul Mac: Impostazioni di Sistema > Generali > Condivisione > Login remoto.
3. Sul PC frontend: aprite `avvia-tunnel-mac.cmd` e lasciatelo aperto.
4. Le grafiche sono elencate in `docs/assets.json`, con uno stile comune. Prova: `node tools/genera_asset.mjs`
5. Normalmente le chiede da solo l'agente `fe-immagini`. Genera immagini 2D (texture, sfondi, poster), non modelli 3D.

## Quota Claude Pro

Controllate con `/usage`. Se un account sta per finire, usate meno agenti in parallelo, mandate più task a GPT e rimandate il revisore.
