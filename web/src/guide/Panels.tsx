// Riquadri di fianco alla chat: rete attiva, collegamento di un'altra rete, modello (BYOK).
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BYOK_ROUTERS, clearByok, saveByok, type ByokSettings } from "../agentic/byok";
import { BUDGET_EXHAUSTED } from "../agentic/llm";
import type { ErrorCode, LoadedNetwork, TraceEvent } from "../agentic/types";
import { useT, type Texts } from "./i18n";
import { Detail, Trace } from "./Trace";

/** Senza testo: si scrive al momento, nella lingua scelta. loading: la guida non è partita */
export type Problem = { code?: ErrorCode; detail?: string; loading?: boolean };

/** Apre le impostazioni intorno al campo della chiave, nella stessa guida */
function revealKey(from: HTMLElement | null) {
  const key = from?.closest(".gd-root")?.querySelector<HTMLElement>('[data-agent-check="key"]');
  const settings = key?.closest("details");
  if (settings) settings.open = true;
  return key;
}

export function ProblemBox({ problem }: { problem: Problem }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const budget = problem.detail === BUDGET_EXHAUSTED;
  useEffect(() => {
    if (budget) revealKey(box.current);
  }, [budget]);
  const message = budget ? t.budget : problem.code ? t.errors[problem.code] : t.generic;
  return (
    <div ref={box} className="co-alert co-alert-err" role="alert">
      <p>{problem.loading ? `${t.loadFailed} ${message}` : message}</p>
      {/* Il campo sta in fondo alla pagina sul telefono: il pulsante ci porta */}
      {budget && <button type="button" className="co-btn" onClick={() => revealKey(box.current)?.focus()}>{t.useYourKey}</button>}
      {problem.code && <p className="gd-code">{t.code(problem.code)}{problem.detail ? <>: <Detail text={problem.detail} /></> : ""}</p>}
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
  const t = useT();
  const [url, setUrl] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || connecting || !url.trim()) return;
    if (await onConnect(url.trim())) setUrl("");
  };
  return (
    <section className="gd-panel" aria-labelledby="gd-net">
      <h2 id="gd-net">{t.activeNetwork}</h2>
      <fieldset className="gd-nets" disabled={busy}>
        <legend className="co-sr">{t.talkToNetwork}</legend>
        {[own, ...connected].map((n) => (
          <div key={n.url} className="gd-net">
            <label>
              <input type="radio" name="gd-net" checked={active === n.url} onChange={() => onSelect(n.url)} />
              <span>
                <b>{n === own ? t.ownName : n.name}</b>
                <small>{n === own ? t.ownCaption : n.origin}</small>
              </span>
            </label>
            {n !== own && (
              <button type="button" className="co-btn gd-small" onClick={() => onRemove(n.url)} aria-label={t.removeNetwork(n.name)}>
                {t.remove}
              </button>
            )}
          </div>
        ))}
      </fieldset>
      <p className="co-caption">{t.canCall}</p>
      <form onSubmit={submit} noValidate className="gd-form">
        <label className="co-field">
          <span>{t.connectOther}</span>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t.urlExample} spellCheck={false} />
        </label>
        {/* aria-disabled e non disabled: il focus resta qui mentre carica */}
        <button type="submit" className="co-btn" aria-disabled={busy || connecting}>{connecting ? t.connecting : t.connect}</button>
      </form>
      {problem && <ProblemBox problem={problem} />}
      <Trace events={events} label={t.connectTrace} />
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
  const t = useT();
  const listed = !saved || BYOK_ROUTERS.some((r) => r.url === saved.router);
  const [choice, setChoice] = useState(saved ? (listed ? saved.router : OTHER) : BYOK_ROUTERS[0].url);
  const [other, setOther] = useState(listed ? "" : saved!.router);
  const [model, setModel] = useState(saved ? saved.model : BYOK_ROUTERS[0].model ?? "");
  const [key, setKey] = useState(saved?.key ?? "");
  const [note, setNote] = useState<keyof Texts["notes"] | null>(null);

  // Il nome di un modello vale solo per il suo servizio
  const pickRouter = (url: string) => {
    setChoice(url);
    setModel((saved?.router === url ? saved.model : BYOK_ROUTERS.find((r) => r.url === url)?.model) ?? "");
  };
  const typeKey = (value: string) => {
    setKey(value);
    const router = BYOK_ROUTERS.find((r) => r.prefix && value.trim().startsWith(r.prefix));
    if (router && choice !== OTHER && router.url !== choice) pickRouter(router.url);
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const value = { router: (choice === OTHER ? other : choice).trim(), model: model.trim(), key: key.trim() };
    if (!value.router || !value.model || !value.key) return setNote("missing");
    try {
      saveByok(value);
    } catch {
      return setNote("noSave");
    }
    onSaved(value);
    onUseOwn(true);
    setNote("saved");
  };
  const forget = () => {
    try {
      clearByok();
    } catch {
      return setNote("noForget");
    }
    setKey("");
    onSaved(null);
    setNote("forgotten");
  };

  return (
    <section className="gd-panel" aria-labelledby="gd-model">
      <h2 id="gd-model">{t.model}</h2>
      <p>{status}</p>
      {/* Mai dentro un altro riquadro chiuso: il controllo della gara ne apre uno solo per cercare il campo della chiave */}
      <h3>{t.useYourKey}</h3>
      <form onSubmit={save} noValidate className="gd-form">
        <p className="co-caption">
          {t.keyInfo}
        </p>
        <label className="co-field">
          <span>{t.router}</span>
          <select value={choice} onChange={(e) => pickRouter(e.target.value)}>
            {BYOK_ROUTERS.map((r) => <option key={r.url} value={r.url}>{r.label}</option>)}
            <option value={OTHER}>{t.otherUrl}</option>
          </select>
        </label>
        {choice === OTHER && (
          <label className="co-field">
            <span>{t.routerAddress}</span>
            <input type="url" value={other} onChange={(e) => setOther(e.target.value)} spellCheck={false} />
            <span className="co-caption">{t.routerList}</span>
          </label>
        )}
        <label className="co-field">
          <span>{t.model}</span>
          <input type="text" value={model} onChange={(e) => setModel(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        <label className="co-field">
          <span>{t.key}</span>
          <input type="password" data-agent-check="key" value={key} onChange={(e) => typeKey(e.target.value)} autoComplete="off" />
        </label>
        <button type="submit" data-agent-check="key-save" className="co-btn" aria-disabled={busy}>{t.saveHere}</button>
        {saved && (
          <>
            <button type="button" className="co-btn co-btn-danger" disabled={busy} onClick={forget}>{t.forgetKey}</button>
            <button type="button" className="co-btn" disabled={busy} onClick={() => onUseOwn(!useOwn)}>{useOwn ? t.useSiteRouter : t.useMyKey}</button>
          </>
        )}
        <p className="co-caption" role="status">{note && t.notes[note]}</p>
      </form>
    </section>
  );
}
