// Inviti a più candidati insieme: si incollano le righe, si controllano, si creano uno alla volta.
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api, getToken } from "./api";
import { parseBulk, waitMs, type BulkRow } from "./invite";
import { copyText } from "./InviteCard";
import { downloadCsv, formatCell, toCsv } from "./reports/csv";
import { useLeaveGuard } from "./router";
import { ExtraTimeField } from "./ExtraTime";
import { useInviteTarget } from "./InviteTarget";
import type { CandidateListItem, CustomGame, ExtraTime, Game, Position } from "./types";
import { focusOnMount } from "./ui";

type Result = BulkRow & { link?: string; skipped: boolean };

// Momenti degli ultimi inviti: valgono anche per un secondo elenco fatto subito dopo
const sent: number[] = [];
// L'orologio si legge qui, fuori dal componente (regola react-hooks/purity)
const nextSlotMs = () => waitMs(sent, Date.now());
const recordSent = () => { sent.push(Date.now()); };
async function pause(ms: number, stopped: () => boolean): Promise<void> {
  for (const end = Date.now() + ms; Date.now() < end && !stopped(); ) await new Promise((r) => setTimeout(r, 250));
}

export function BulkInvite({ existing, games, customGames, gamesError, positions, initialGame, initialPosition, onDone, onToast }: {
  existing: CandidateListItem[]; games: Game[] | null; customGames: CustomGame[]; gamesError: string | null;
  positions: Position[]; initialGame: string; initialPosition: string; onDone: () => void; onToast: (m: string) => void;
}) {
  const [text, setText] = useState("");
  const [extraTime, setExtraTime] = useState<ExtraTime>(0);
  const { target, fields } = useInviteTarget({ games, customGames, failed: !!gamesError, positions, initialGame, initialPosition });
  const { role, customGameId, positionId } = target;
  const [results, setResults] = useState<Result[] | null>(null);
  const [running, setRunning] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);

  const canLeave = useCallback(() => !getToken() || window.confirm("Gli inviti sono ancora in creazione. Uscire e fermarsi qui?"), []);
  useLeaveGuard(running, canLeave);

  // Chi ha un invito scaduto (non iniziato e senza link) si può invitare di nuovo
  const invited = new Set(
    existing.filter((c) => c.inviteUrl || (c.status !== "invited" && c.status !== "consented")).filter((c) => (customGameId ? c.customGame?.id === customGameId : !c.customGame && c.role === role)).map((c) => c.email.toLowerCase()),
  );
  const preview = parseBulk(text, invited);
  const ready = preview.filter((r) => !r.error);
  const bad = preview.filter((r) => r.error);
  const rows = results ?? [];
  const done = rows.filter((r) => r.link);
  const todo = rows.filter((r) => !r.error && !r.link);

  async function sleep(ms: number) {
    setWaiting(true);
    await pause(ms, () => stop.current);
    setWaiting(false);
  }

  async function start() {
    if (!role || ready.length === 0) return;
    const list: Result[] = preview.map((r) => ({ ...r, skipped: !!r.error }));
    setResults([...list]);
    setRunning(true);
    setLimitError(null);
    let overLimit = false;
    stop.current = false;
    for (const row of list) {
      if (row.error) continue;
      for (let retry = 0; ; retry++) {
        await sleep(nextSlotMs());
        if (stop.current) break;
        try {
          // finché non ne è passato uno il server controlla che ci stia tutto il gruppo
          const groupSize = list.some((r) => r.link) ? undefined : list.filter((r) => !r.error).length;
          row.link = (await api.createCandidate({ name: row.name, email: row.email, role, customGameId, positionId, groupSize, extraTimePct: extraTime })).inviteUrl;
          recordSent();
        } catch (e) {
          // il limite può essere già in parte usato (altri inviti, un'altra scheda): si aspetta e si riprova
          if (e instanceof ApiError && e.status === 429 && retry < 2) {
            await sleep(60_000);
            continue;
          }
          // posizione chiusa intanto: anche gli altri inviti fallirebbero
          if (e instanceof ApiError && (e.code.startsWith("plan_") || (positionId && e.code === "conflict"))) {
            setLimitError(e.message);
            overLimit = stop.current = true;
            break;
          }
          if (e instanceof ApiError && e.status === 401) stop.current = true;
          row.error = e instanceof Error ? e.message : "Errore imprevisto.";
        }
        break;
      }
      if (stop.current) break;
      setResults([...list]);
    }
    // non ci stava tutto il gruppo: si torna all'elenco scritto, da accorciare
    setResults(overLimit && !list.some((r) => r.link) ? null : [...list]);
    setRunning(false);
    onDone();
  }

  const table = () => ({
    headers: ["Nome", "Email", "Gioco", "Link d'invito", "Esito"],
    rows: rows.map((r) => [r.name, r.email, target.name, r.link, r.link ? "creato" : (r.error ?? "non creato")]),
  });

  async function copyLinks() {
    const ok = await copyText(done.map((r) => [r.name, r.email, r.link].map(formatCell).join("\t")).join("\n"));
    onToast(ok ? "Link copiati negli appunti." : "Copia non riuscita: scarica il CSV.");
  }

  return (
    <details className="co-bulk co-top">
      <summary>Invita più candidati insieme</summary>
      {limitError && <p className="co-alert co-alert-err co-top" role="alert">{limitError}</p>}
      {!results ? (
        <div className="co-stack co-top">
          {fields}
          <ExtraTimeField value={extraTime} onChange={setExtraTime} label="Tempo in più, uguale per tutto l'elenco" />
          <label className="co-field">
            <span>Un candidato per riga: nome, email (anche copiati da un foglio di calcolo)</span>
            <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Nome Cognome, nome@esempio.it"} />
          </label>
          {preview.length > 0 && (
            <p role="status">{ready.length === 1 ? "1 invito da creare" : `${ready.length} inviti da creare`}{bad.length > 0 && `, ${bad.length === 1 ? "1 riga saltata" : `${bad.length} righe saltate`}`}.</p>
          )}
          {bad.length > 0 && (
            <ul className="co-list">
              {bad.map((r) => <li key={r.line} className="co-list-row">Riga {r.line} ({r.name || r.email}): {r.error}</li>)}
            </ul>
          )}
          <div>
            <button type="button" className="co-btn co-btn-primary" disabled={!role || ready.length === 0} onClick={() => void start()}>Crea gli inviti</button>
          </div>
        </div>
      ) : (
        <div className="co-stack co-top">
          <p role="status" tabIndex={-1} ref={focusOnMount}>
            Inviti creati: {done.length} su {rows.filter((r) => !r.skipped).length}.
            {waiting && " Pausa di circa un minuto: il limite è di 30 inviti al minuto."}
            {!running && todo.length > 0 && ` Interrotto: ${todo.length} non creati.`}
          </p>
          {running && <progress max={rows.filter((r) => !r.skipped).length || 1} value={rows.filter((r) => !r.skipped && (r.link || r.error)).length} aria-label="Avanzamento degli inviti" />}
          <ul className="co-list">
            {rows.filter((r) => r.error).map((r) => <li key={r.line} className="co-list-row">Riga {r.line} ({r.name || r.email}): {r.error}</li>)}
          </ul>
          <div className="co-actions">
            {running ? (
              <button type="button" className="co-btn co-btn-secondary" onClick={() => { stop.current = true; }}>Interrompi</button>
            ) : (
              <>
                <button type="button" className="co-btn co-btn-primary" disabled={done.length === 0} onClick={() => void copyLinks()}>Copia i link</button>
                <button type="button" className="co-btn co-btn-secondary" onClick={() => downloadCsv("inviti.csv", toCsv(table()))}>Scarica CSV</button>
                <button type="button" className="co-btn co-btn-secondary" onClick={() => { setResults(null); setText(""); setExtraTime(0); }}>Nuovo elenco</button>
              </>
            )}
          </div>
        </div>
      )}
    </details>
  );
}
