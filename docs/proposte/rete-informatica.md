# Gioco "Sistemista di rete": costruire una rete da zero

Richiesta dell'utente (24/12/2026): un gioco come quello dell'elettricista, ma con sistemi e reti: il candidato crea una rete da zero. Formato deciso dal cervello, estende [impianti.md](impianti.md): lo cambia solo il cervello.

## Come si gioca
1. **Collega.** Dalla parete di montaggio (qui è un armadio di rete aperto) prende un cavo e unisce le porte: fibra in arrivo, router, switch, computer, server, access point.
2. **Configura.** Clic su un apparato, non su una porta: si apre la sua scheda con pochi campi (indirizzo, maschera, gateway, DHCP, VLAN delle porte).
3. **Prova.** Il ping parte da un apparato verso un altro e dice se risponde, quante volte si vuole, senza penalità: è quello che fa un tecnico vero.
4. **Consegna.** Il server ricostruisce la rete e controlla le richieste. Solo questo conta come tentativo. Se non va si legge "Non è corretto".

Non c'è una soluzione unica: è giusta qualsiasi rete che soddisfa le richieste scritte nel testo.

## Formato
`NetworkSystem` comprende anche `"lan"`. Tipi in aggiunta a quelli degli impianti:
```ts
interface NetworkField {
  id: string; label: string;
  kind: "ip" | "prefix" | "vlan" | "choice";      // vlan: numero 1-4094 oppure "trunk"
  options?: { id: string; label: string }[];      // solo choice
  value: string;                                  // valore di partenza, anche vuoto
  locked?: true;                                  // già configurato, non si cambia
}
// NetworkNode: fields?: NetworkField[]
/** Una richiesta della prova. to: id di un nodo. ok: deve rispondere (true) o non deve (false) */
interface NetworkTest { id: string; label: string; from: string; to: string; ok: boolean }
// NetworkData: tests?: NetworkTest[]
type NetworkConfig = Record<string, Record<string, string>>;  // nodo -> campo -> valore, solo i campi cambiati
// risposta: { links, config? }
```
`tests` è il testo del compito, non la soluzione: si può mostrare. Una porta tiene **un solo cavo**: il client rifiuta il secondo ("Questa porta è già occupata"), il server risponde "non valida" (400).

Regole in più, solo sul server, sempre dichiarate nel testo: `solution: { rules: Rule[] }`, con `{ kind: "static", node }` (indirizzo fisso, non da DHCP), `{ kind: "material", from: tipo, to: tipo, material }` e `{ kind: "links", max }`.

## Apparati
Porte a distanza di almeno 0,13 m, componente entro 0,60 × 0,60 m.

| Tipo | Porte | Campi |
| --- | --- | --- |
| `internet` "Arrivo fibra" | `out` (fibra) | nessuno |
| `router` | `wan` (fibra), `lan1`, `lan2`, `lan3` | per ogni LAN: `ip.lanN`, `prefix.lanN`, `dhcp.lanN` (si/no), `vlan.lanN` (vuoto = senza etichetta) |
| `firewall` | come il router | come il router, più `rule.lanA.lanB` (consenti/blocca) per ogni coppia ordinata |
| `switch` | `1`-`8` | `vlan.1`-`vlan.8`, di partenza `1` |
| `pc`, `stampante`, `telecamera`, `access-point` | `lan` | `mode` (dhcp/static), `ip`, `prefix`, `gateway` |
| `server` | `lan` | come il PC, di partenza `static` |

Materiali: `cat6` "Cavo di rete Cat 6", `cat6-blu` e `cat6-giallo` stesso cavo di altro colore, `fibra` "Cavo in fibra ottica", `telefono` "Cavo telefonico". Un cavo del tipo sbagliato non entra in servizio: la porta resta giù, come nella realtà.

## Simulazione (`lan.ts`)
Funzione pura, senza dipendenze né tipi importati, **identica** in `server/src/rooms/network/lan.ts` e `web/src/game/puzzles/network/lan.ts`; un test confronta i due file. Non contiene soluzioni.
```ts
export function ping(nodes, links, config, from, to): { ok: boolean; reason: PingReason }
```
- **Collegamento:** serve il cavo giusto tra due porte dello stesso mezzo.
- **Rete locale:** gli switch uniscono le porte con la stessa VLAN; `trunk` le porta tutte. Un anello tra switch non è un errore (si assume STP).
- **Indirizzi:** validi, non di rete né di broadcast, senza doppioni nella stessa rete locale. DHCP: l'apparato prende un indirizzo se nella sua rete locale c'è un'interfaccia con DHCP attivo.
- **Instradamento:** stessa sottorete diretto; altrimenti dal gateway, che deve essere l'indirizzo di un'interfaccia nella stessa rete locale. Vale anche il percorso di ritorno. Il firewall blocca secondo la regola della coppia, le risposte passano.
- **Internet:** risponde se il router ha la WAN collegata all'arrivo fibra e l'apparato lo raggiunge come gateway.
- `reason` serve al messaggio del ping, con parole da tecnico: "porta scollegata", "nessun indirizzo", "indirizzo doppio", "host di destinazione non raggiungibile", "richiesta scaduta". Descrive il sintomo, non che cosa correggere.

## Ruolo
`sistemista`, "Sistemista di rete". Cinque stanze `si-apprendista`, `si-tecnico`, `si-sistemista`, `si-specializzato`, `si-responsabile`; enigmi `si-1-01`...; demo `demo-sistemista`. Competenza nuova `reti` ("Reti"). Usa i layout da ufficio già pronti (`reception`, `open-space`, `sala-riunioni`, `sala-server`, `ufficio-direzione`): nessun layout nuovo. Ogni stanza estrae sempre una rete da costruire.
1. Due computer, uno switch e internet con DHCP.
2. Server con indirizzo fisso, stampante e computer; una maschera o un gateway sbagliato da correggere.
3. Due VLAN, uffici e ospiti: tutte e due vanno su internet, gli ospiti non vedono il server.
4. Due switch con un trunk; telecamere separate dal resto.
5. Firewall con tre zone: uffici, server, ospiti. Regole minime necessarie.

`available: false` finché 3D, pannello e partita intera non sono provati.

## Dati
Nessun dato nuovo: si salva solo l'esito. Collegamenti, configurazione e ping non si registrano.
