// Riquadri di fianco alla chat: rete attiva, collegamento di un'altra rete, modello (BYOK).
import { useState, type FormEvent } from "react";
import { BYOK_ROUTERS, clearByok, saveByok, type ByokSettings } from "../agentic/byok";
import type { LoadedNetwork, TraceEvent } from "../agentic/types";
import { Trace } from "./Trace";

export type Problem = { code?: string; message: string; detail?: string };

export function ProblemBox({ problem }: { problem: Problem }) {
  return (
    <div className="co-alert co-alert-err" role="alert">
      <p>{problem.message}</p>
      {problem.code && <p className="gd-code">Codice {problem.code}{problem.detail ? `: ${problem.detail}` : ""}</p>}
    </div>
  );
}

export function NetworkPanel({ own, connected, active, busy, connecting, problem, events, onSelect, onRemove, onConnect }: {
  own: LoadedNetwork;
  connected: LoadedNetwork[];
  active: string;
  busy: boolean;
  connecting: boolean;
  problem: Problem | null;
  events: TraceEvent[];
  onSelect(url: string): void;
  onRemove(url: string): void;
  /** true se la rete è stata aggiunta */
  onConnect(url: string): Promise<boolean>;
}) {
  const [url, setUrl] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || connecting || !url.trim()) return;
    if (await onConnect(url.trim())) setUrl("");
  };
  return (
    <section className="gd-panel" aria-labelledby="gd-net">
      <h2 id="gd-net">Rete attiva</h2>
      <fieldset className="gd-nets" disabled={busy}>
        <legend className="co-sr">Rete a cui parli</legend>
        {[own, ...connected].map((n) => (
          <div key={n.url} className="gd-net">
            <label>
              <input type="radio" name="gd-net" checked={active === n.url} onChange={() => onSelect(n.url)} />
              <span>
                <b>{n === own ? "Guida SkillEscape" : n.name}</b>
                <small>{n === own ? "La nostra rete di agenti" : n.origin}</small>
              </span>
            </label>
            {n !== own && (
              <button type="button" className="co-btn gd-small" onClick={() => onRemove(n.url)} aria-label={`Rimuovi la rete ${n.name}`}>
                Rimuovi
              </button>
            )}
          </div>
        ))}
      </fieldset>
      <p className="co-caption">Con la guida attiva, può chiamare anche le reti che colleghi.</p>
      <form onSubmit={submit} noValidate className="gd-form">
        <label className="co-field">
          <span>Collega un'altra rete</span>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://esempio.it/nome_rete" spellCheck={false} />
        </label>
        {/* aria-disabled e non disabled: il focus resta qui mentre carica */}
        <button type="submit" className="co-btn" aria-disabled={busy || connecting}>{connecting ? "Collego…" : "Collega"}</button>
      </form>
      {problem && <ProblemBox problem={problem} />}
      <Trace events={events} label="Traccia del collegamento" />
    </section>
  );
}

const OTHER = "altro";

export function ModelPanel({ status, saved, useOwn, busy, onSaved, onUseOwn }: {
  status: string;
  saved: ByokSettings | null;
  useOwn: boolean;
  busy: boolean;
  onSaved(value: ByokSettings | null): void;
  onUseOwn(value: boolean): void;
}) {
  const listed = !saved || BYOK_ROUTERS.some((r) => r.url === saved.router);
  const [choice, setChoice] = useState(saved ? (listed ? saved.router : OTHER) : BYOK_ROUTERS[0].url);
  const [other, setOther] = useState(listed ? "" : saved!.router);
  const [model, setModel] = useState(saved?.model ?? "");
  const [key, setKey] = useState(saved?.key ?? "");
  const [note, setNote] = useState("");

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const value = { router: (choice === OTHER ? other : choice).trim(), model: model.trim(), key: key.trim() };
    if (!value.router || !value.model || !value.key) return setNote("Servono router, modello e chiave.");
    try {
      saveByok(value);
    } catch {
      return setNote("Il browser non permette di salvare la chiave (navigazione privata?).");
    }
    onSaved(value);
    onUseOwn(true);
    setNote("Chiave salvata. Le prossime domande usano il router scelto.");
  };
  const forget = () => {
    try {
      clearByok();
    } catch {
      return setNote("Il browser non permette di cancellare la chiave.");
    }
    setKey("");
    onSaved(null);
    setNote("Chiave cancellata da questo browser.");
  };

  return (
    <section className="gd-panel" aria-labelledby="gd-model">
      <h2 id="gd-model">Modello</h2>
      <p>{status}</p>
      <details>
        <summary>Usa la tua chiave</summary>
        <form onSubmit={save} noValidate className="gd-form">
          <p className="co-caption">
            La chiave resta in questo browser e passa dal server di SkillEscape solo per raggiungere il router scelto, senza essere salvata. Non va mai ad altri siti.
          </p>
          <label className="co-field">
            <span>Router</span>
            <select value={choice} onChange={(e) => setChoice(e.target.value)}>
              {BYOK_ROUTERS.map((r) => <option key={r.url} value={r.url}>{r.label}</option>)}
              <option value={OTHER}>Altro (URL)</option>
            </select>
          </label>
          {choice === OTHER && (
            <label className="co-field">
              <span>Indirizzo del router</span>
              <input type="url" value={other} onChange={(e) => setOther(e.target.value)} spellCheck={false} />
              <span className="co-caption">Il server inoltra solo ai router che ha in elenco.</span>
            </label>
          )}
          <label className="co-field">
            <span>Modello</span>
            <input type="text" value={model} onChange={(e) => setModel(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
          <label className="co-field">
            <span>Chiave</span>
            <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
          </label>
          <button type="submit" className="co-btn" aria-disabled={busy}>Salva in questo browser</button>
          <button type="button" className="co-btn co-btn-danger" disabled={!saved || busy} onClick={forget}>Cancella chiave</button>
          <button type="button" className="co-btn" disabled={!saved || busy} onClick={() => onUseOwn(!useOwn)}>
            {saved && !useOwn ? "Usa la mia chiave" : "Usa il router del sito"}
          </button>
          <p className="co-caption" role="status">{note}</p>
        </form>
      </details>
    </section>
  );
}
