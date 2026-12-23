// "Chiedi alla guida": la rete di agenti di SkillEscape eseguita nel browser (docs/agentic-web.md, "Interfaccia").
// Il testo di modelli e reti è sempre mostrato come testo semplice.
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createGameAction } from "../agentic/actions";
import { loadByok } from "../agentic/byok";
import { createConsent } from "../agentic/consent";
import { limitsFromManifest, runNetwork } from "../agentic/engine";
import { createLlmClient } from "../agentic/llm";
import { createMcpClient } from "../agentic/mcp";
import { createPeerLoader, loadOwnNetwork } from "../agentic/peers";
import { AgenticError, type ErrorCode, type LoadedNetwork, type Manifest, type RunClock, type TraceEvent } from "../agentic/types";
import { getToken } from "../company/api";
import { PRODUCT_NAME } from "../company/brand";
import { PublicLayout } from "../company/landing/PublicPage";
import { AskDialog, type Ask } from "./Dialogs";
import { LangContext, TEXT, useGuideLang, useT, type Lang } from "./i18n";
import { ModelPanel, NetworkPanel, ProblemBox, type Problem } from "./Panels";
import { Trace } from "./Trace";
import { addEvent } from "./traceEvents";
import "./guide.css";

type Turn = {
  id: number;
  question: string;
  /** Nome della rete collegata; null: la nostra guida */
  network: string | null;
  answer: string;
  state: "running" | "done" | "failed" | "stopped";
  events: TraceEvent[];
  /** Codice dell'errore che ha fermato la risposta: sta già nell'avviso sopra la chat */
  fatal?: ErrorCode;
};

function toProblem(e: unknown): Problem {
  if (e instanceof AgenticError) return { code: e.code, detail: e.message };
  return {};
}

export default function GuidePage() {
  const [lang] = useGuideLang();
  const t = TEXT[lang];

  useEffect(() => {
    document.title = `${t.title} · ${PRODUCT_NAME}`;
  }, [t]);

  return (
    <PublicLayout title={<span lang={lang}>{t.title}</span>} sub={<span lang={lang}>{t.sub}</span>}>
      <GuideApp />
    </PublicLayout>
  );
}

const LANGS: [Lang, string][] = [["en", "English"], ["it", "Italiano"]];

/** Tutta la guida senza la veste della pagina: in /guida e nella finestra del launcher */
export function GuideApp({ autoFocus = false, active = true }: {
  autoFocus?: boolean;
  /** false quando è nascosta (finestra del launcher chiusa): si ferma la risposta e non si aprono finestre */
  active?: boolean;
}) {
  const [lang, setLang] = useGuideLang();
  const t = TEXT[lang];
  const [site, setSite] = useState<{ manifest: Manifest; network: LoadedNetwork } | null>(null);
  const [loadProblem, setLoadProblem] = useState<Problem | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    loadOwnNetwork().then(
      (s) => { if (!gone) setSite(s); },
      (e) => { if (!gone) setLoadProblem({ ...toProblem(e), loading: true }); },
    );
    return () => { gone = true; };
  }, [attempt]);

  return (
    <LangContext value={lang}>
      <div className="gd-root" lang={lang}>
        <div className="gd-lang" role="group" aria-label={t.language}>
          {LANGS.map(([code, name], i) => (
            <Fragment key={code}>
              {i > 0 && <span aria-hidden="true">·</span>}
              <button type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>{name}</button>
            </Fragment>
          ))}
        </div>
        {site ? (
          <Guide manifest={site.manifest} own={site.network} autoFocus={autoFocus} shown={active} />
        ) : loadProblem ? (
          <div className="gd-loading">
            <ProblemBox problem={loadProblem} />
            <button type="button" className="co-btn co-btn-primary" onClick={() => { setLoadProblem(null); setAttempt((n) => n + 1); }}>{t.retry}</button>
          </div>
        ) : (
          <p className="gd-loading" role="status">{t.loading}</p>
        )}
      </div>
    </LangContext>
  );
}

function Guide({ manifest, own, autoFocus, shown }: { manifest: Manifest; own: LoadedNetwork; autoFocus: boolean; shown: boolean }) {
  const t = useT();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [connected, setConnected] = useState<LoadedNetwork[]>([]);
  const [activeUrl, setActiveUrl] = useState(own.url);
  const [connecting, setConnecting] = useState(false);
  const [connectProblem, setConnectProblem] = useState<Problem | null>(null);
  const [connectEvents, setConnectEvents] = useState<TraceEvent[]>([]);
  const [saved, setSaved] = useState(loadByok);
  const [useOwn, setUseOwn] = useState(true);
  const [asks, setAsks] = useState<Ask[]>([]);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastTurn = useRef<HTMLLIElement>(null);
  const abort = useRef<AbortController | null>(null);
  const sink = useRef<(e: TraceEvent) => void>(() => {});
  const clock = useRef<RunClock | null>(null);
  const seq = useRef(0);
  const pending = useRef(new Set<(ok: boolean) => void>());
  const visible = useRef(shown);

  /** Apre una finestra e aspetta la risposta; più richieste insieme si mettono in coda */
  const ask = useCallback(<K extends Ask["kind"]>(kind: K, req: Extract<Ask, { kind: K }>["req"]) =>
    new Promise<boolean>((resolve) => {
      // showModal dentro una <dialog> chiusa bloccherebbe la pagina senza mostrare nulla
      if (!visible.current) return resolve(false);
      const id = ++seq.current;
      const answer = (ok: boolean) => {
        if (!pending.current.delete(answer)) return;
        setAsks((list) => list.filter((a) => a.id !== id));
        resolve(ok);
      };
      pending.current.add(answer);
      setAsks((list) => [...list, { id, kind, req, answer } as Ask]);
    }), []);
  const closeAsks = useCallback(() => [...pending.current].forEach((answer) => answer(false)), []);

  // Un solo consenso per tutta la vita della pagina
  const [runtime] = useState(() => {
    const onTrace = (e: TraceEvent) => sink.current(e);
    const consent = createConsent({
      // Il tempo della risposta non scorre mentre si legge la finestra
      ask: async (req) => {
        const running = clock.current;
        running?.pause();
        try {
          return await ask("consent", req);
        } finally {
          running?.resume();
        }
      },
      denyOrigins: manifest.peer_policy?.deny_origins ?? [],
      selfOrigin: location.origin,
      onTrace,
    });
    return { onTrace, mcp: createMcpClient({ consent, onTrace }), peers: createPeerLoader({ consent, onTrace }) };
  });

  useEffect(() => () => { abort.current?.abort(); closeAsks(); }, [closeAsks]);
  useEffect(() => {
    visible.current = shown;
    if (!shown) {
      abort.current?.abort();
      closeAsks();
    } else if (autoFocus) inputRef.current?.focus();
  }, [shown, autoFocus, closeAsks]);

  const active = connected.find((n) => n.url === activeUrl) ?? own;
  const activeName = active === own ? t.ownName : active.name;
  const samples =
    (active === own ? manifest.networks.find((n) => n.name === own.name)?.sample_queries : undefined) ??
    active.def.metadata?.sample_queries ?? [];

  const byok = useOwn ? saved : null;
  const router = manifest.llm_router;
  const modelStatus = byok
    ? t.modelByok(byok.model, byok.router)
    : !router?.available
      ? t.modelMissing
      : router.mock
        ? t.modelMock
        : t.modelSite(router.model);

  const send = async (text: string) => {
    const question = text.trim();
    inputRef.current?.focus();
    if (!question || abort.current || connecting) return;
    const controller = new AbortController();
    abort.current = controller;
    const id = ++seq.current;
    const update = (change: (t: Turn) => Partial<Turn>) =>
      setTurns((list) => list.map((t) => (t.id === id ? { ...t, ...change(t) } : t)));
    // Fermare una scrittura già inviata non la annulla: l'avviso va mostrato anche se la risposta è fermata
    let unknown: Problem | undefined;
    sink.current = (e) => {
      update((t) => ({ events: addEvent(t.events, e) }));
      if (e.type !== "error" || e.code !== "ACTION_UNKNOWN_OUTCOME") return;
      unknown = { code: e.code, detail: e.message };
      if (controller.signal.aborted) setProblem(unknown);
    };
    setTurns((list) => [...list, { id, question, network: active === own ? null : active.name, answer: "", state: "running", events: [] }]);
    setInput("");
    setProblem(null);
    setRunning(true);
    requestAnimationFrame(() => lastTurn.current?.scrollIntoView({ block: "nearest" }));
    try {
      const answer = await runNetwork({
        network: active,
        input: question,
        selfOrigin: location.origin,
        llm: createLlmClient(byok ? { kind: "byok", ...byok } : { kind: "default" }, { model: router?.model }),
        mcp: runtime.mcp,
        peers: runtime.peers,
        actions: active === own ? [createGameAction()] : [],
        connected: active === own ? connected : [],
        confirm: (req) => ask("confirm", req),
        slyData: { companyLoggedIn: !!getToken(), page: "/guida" },
        limits: limitsFromManifest(manifest),
        onTrace: runtime.onTrace,
        onClock: (c) => { clock.current = c; },
        onDelta: (piece) => update((t) => ({ answer: t.answer + piece })),
        signal: controller.signal,
      });
      update(() => ({ answer, state: "done" }));
    } catch (e) {
      // Fermata da chi legge: non è un errore
      if (controller.signal.aborted) {
        update(() => ({ state: "stopped" }));
        if (unknown) setProblem(unknown);
      } else {
        update(() => ({ state: "failed", fatal: e instanceof AgenticError ? e.code : undefined }));
        setProblem(toProblem(e));
      }
    } finally {
      // Una finestra rimasta aperta (tempo scaduto) non deve più poter confermare
      closeAsks();
      abort.current = null;
      setRunning(false);
    }
  };

  const connect = async (url: string) => {
    setConnecting(true);
    setProblem(null);
    setConnectProblem(null);
    setConnectEvents([]);
    sink.current = (e) => setConnectEvents((list) => addEvent(list, e));
    try {
      const net = await runtime.peers.load(url);
      if (net.url !== own.url) setConnected((list) => [...list.filter((n) => n.url !== net.url), net]);
      return true;
    } catch (e) {
      setConnectProblem(toProblem(e));
      return false;
    } finally {
      setConnecting(false);
    }
  };

  const submit = (e: FormEvent | KeyboardEvent) => {
    e.preventDefault();
    void send(input);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <div className="gd">
      <div className="gd-main">
        {problem && <ProblemBox problem={problem} />}
        <section className="gd-chat" aria-label={t.chat}>
          <p className="gd-status">{t.talkingTo} <b>{activeName}</b>. {modelStatus}</p>
          {turns.length > 0 && (
            <ol className="gd-turns">
              {turns.map((t, i) => (
                <li key={t.id} ref={i === turns.length - 1 ? lastTurn : undefined}>
                  <TurnView turn={t} />
                </li>
              ))}
            </ol>
          )}
          {samples.length > 0 && (
            <div className="gd-samples">
              <p id="gd-samples">{turns.length ? t.moreQuestions : t.tryAsking}</p>
              <ul aria-labelledby="gd-samples">
                {samples.map((q) => (
                  <li key={q}>
                    <button type="button" className="co-btn" disabled={running || connecting} onClick={() => void send(q)}>{q}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <form className="gd-composer" onSubmit={submit}>
            <label className="co-field">
              <span>{t.yourQuestion}</span>
              <textarea data-agent-check="input" ref={inputRef} rows={3} maxLength={2000} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} />
            </label>
            {running ? (
              <button key="stop" type="button" className="co-btn co-btn-danger" onClick={() => { abort.current?.abort(); inputRef.current?.focus(); }}>
                {t.stop}
              </button>
            ) : (
              <button key="send" type="submit" data-agent-check="send" className="co-btn co-btn-primary" aria-disabled={connecting}>{t.send}</button>
            )}
          </form>
          <p className="gd-notice">
            {t.notice}
          </p>
        </section>
      </div>
      <aside className="gd-side" aria-label={t.settings}>
        <NetworkPanel
          own={own}
          connected={connected}
          active={active.url}
          busy={running}
          connecting={connecting}
          problem={connectProblem}
          events={connectEvents}
          onSelect={setActiveUrl}
          onRemove={(url) => setConnected((list) => list.filter((n) => n.url !== url))}
          onConnect={connect}
        />
        <ModelPanel status={modelStatus} saved={saved} useOwn={useOwn} busy={running} onSaved={setSaved} onUseOwn={setUseOwn} />
      </aside>
      {asks[0] && <AskDialog key={asks[0].id} ask={asks[0]} />}
    </div>
  );
}

function TurnView({ turn }: { turn: Turn }) {
  const t = useT();
  const errors = turn.events.filter((e) => e.type === "error");
  const fatalAt = errors.map((e) => e.code as string).lastIndexOf(turn.fatal ?? "");
  const shown = errors.filter((_, i) => i !== fatalAt);
  const receipts = turn.events.filter((e) => e.type === "receipt");
  return (
    <article className="gd-turn">
      <h2 className="gd-question"><span className="co-sr">{t.question}</span>{turn.question}</h2>
      <p className="gd-who">{turn.network ?? t.ownName}</p>
      <div className="gd-answer" aria-live="polite" aria-busy={turn.state === "running"}>
        {turn.answer && <p>{turn.answer}</p>}
        {turn.state === "running" && !turn.answer && <p className="gd-wait">{t.preparing}</p>}
        {turn.state === "stopped" && <p className="gd-wait">{t.stopped}</p>}
        {turn.state === "failed" && <p className="gd-wait">{t.failed}</p>}
      </div>
      {receipts.map((r, i) => (
        <div key={i} className="co-alert co-alert-ok" role="status">
          <p>{t.done(r.action, r.requestId)}</p>
          <pre className="gd-pre" tabIndex={0}>{JSON.stringify(r.receipt, null, 2)}</pre>
        </div>
      ))}
      {shown.length > 0 && (
        <ul className="gd-errors" aria-label={t.errorList}>
          {shown.map((e, i) => (
            <li key={i}>{t.errors[e.code]} {t.code(e.code)}.</li>
          ))}
        </ul>
      )}
      <Trace events={turn.events} />
    </article>
  );
}
