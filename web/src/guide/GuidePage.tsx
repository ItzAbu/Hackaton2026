// "Guida": la rete di agenti di SkillEscape eseguita nel browser (docs/agentic-web.md, "Interfaccia").
// Il testo di modelli e reti non è mai HTML: risposte in Markdown.tsx, il resto come testo semplice.
import { Fragment, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createGameAction } from "../agentic/actions";
import { createBridgeOpener } from "../agentic/bridge";
import { loadByok } from "../agentic/byok";
import { createConsent } from "../agentic/consent";
import { limitsFromManifest, runNetwork } from "../agentic/engine";
import { createLlmClient } from "../agentic/llm";
import { createMcpClient } from "../agentic/mcp";
import { createPeerLoader, loadOwnNetwork } from "../agentic/peers";
import { AgenticError, type LoadedNetwork, type Manifest, type McpClient, type PeerLoader, type RunClock, type RunOptions, type TraceEvent } from "../agentic/types";
import { getToken } from "../company/api";
import { PRODUCT_NAME } from "../company/brand";
import { PublicLayout } from "../company/landing/PublicPage";
import { usePageLang } from "../lang";
import { AskDialog, CLOSE_MS, type Ask } from "./Dialogs";
import { LangContext, TEXT, useGuideLang, useT, type Lang } from "./i18n";
import { Markdown } from "./Markdown";
import { ModelPanel, NetworkPanel, ProblemBox, type Problem } from "./Panels";
import { readRooms, RoomsLine, type CatalogRooms } from "./Rooms";
import { Trace } from "./Trace";
import { addEvent, liveSteps } from "./traceEvents";
import "./guide.css";

type Turn = {
  id: number;
  question: string;
  /** Nome della rete collegata; null: la nostra guida */
  network: string | null;
  answer: string;
  state: "running" | "done" | "failed" | "stopped";
  events: TraceEvent[];
  /** Ruoli chiesti al catalogo e stanze ricevute: la traccia non porta argomenti e risultati */
  roles: string[];
  rooms: CatalogRooms[];
  /** Errore che ha fermato la risposta, o scrittura dall'esito sconosciuto */
  problem?: Problem;
};

const MAX_QUESTION = 2000;
// Rete degli organizzatori della gara, prima riga del loro elenco dei siti agentici.
// shortcut: l'indirizzo contiene la versione, da aggiornare quando la cambiano (la prova ELENCO=1 lo controlla)
export const EXAMPLE_NETWORK = "https://worldwideagenticweb.org/wp-content/plugins/wwaw-agent-widget/assets/worldwide_agentic_web_widget/v1.0.9/worldwide_agentic_web_widget";

function toProblem(e: unknown): Problem {
  if (e instanceof AgenticError) return { code: e.code, detail: e.message };
  return {};
}

export default function GuidePage() {
  const [lang] = usePageLang();
  const t = TEXT[lang];
  // /guida?q=...: la domanda si trova nel campo, la invia solo chi legge
  const [question] = useState(() => (new URLSearchParams(location.search).get("q") ?? "").slice(0, MAX_QUESTION));

  useEffect(() => {
    document.title = `${t.title} · ${PRODUCT_NAME}`;
  }, [t]);

  return (
    <PublicLayout title={t.title} sub={t.sub}>
      <GuideApp question={question} languages={false} />
    </PublicLayout>
  );
}

const LANGS: [Lang, string][] = [["en", "English"], ["it", "Italiano"]];

/** Tutta la guida senza la veste della pagina: in /guida e nella finestra del launcher */
export function GuideApp({ autoFocus = false, active = true, question = "", languages = true }: {
  autoFocus?: boolean;
  /** Domanda già scritta nel campo, da inviare */
  question?: string;
  /** Scelta della lingua: nella pagina intera c'è già quella della barra del sito */
  languages?: boolean;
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
        {languages && (
          <div className="gd-lang" role="group" aria-label={t.language}>
            {LANGS.map(([code, name], i) => (
              <Fragment key={code}>
                {i > 0 && <span aria-hidden="true">·</span>}
                <button type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>{name}</button>
              </Fragment>
            ))}
          </div>
        )}
        {site ? (
          <Guide manifest={site.manifest} own={site.network} autoFocus={autoFocus} shown={active} question={question} />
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

function Guide({ manifest, own, autoFocus, shown, question: prepared }: {
  manifest: Manifest;
  own: LoadedNetwork;
  autoFocus: boolean;
  shown: boolean;
  question: string;
}) {
  const lang = useContext(LangContext);
  const t = TEXT[lang];
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState(prepared);
  const [running, setRunning] = useState(false);
  const [connected, setConnected] = useState<LoadedNetwork[]>([]);
  const [activeUrl, setActiveUrl] = useState(own.url);
  const [connecting, setConnecting] = useState(false);
  const [connectProblem, setConnectProblem] = useState<Problem | null>(null);
  const [connectEvents, setConnectEvents] = useState<TraceEvent[]>([]);
  const [saved, setSaved] = useState(loadByok);
  const [useOwn, setUseOwn] = useState(true);
  const [asks, setAsks] = useState<Ask[]>([]);
  // Aperte da sole quando servono: senza modello la guida non può rispondere
  const [advanced, setAdvanced] = useState(!saved && !manifest.llm_router?.available);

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
        // Resta il tempo di uscire dallo schermo; la risposta è già data
        setAsks((list) => list.map((a) => (a.id === id ? { ...a, closing: true } : a)));
        setTimeout(() => setAsks((list) => list.filter((a) => a.id !== id)), CLOSE_MS);
        resolve(ok);
      };
      pending.current.add(answer);
      setAsks((list) => [...list, { id, kind, req, answer } as Ask]);
    }), []);
  const closeAsks = useCallback(() => [...pending.current].forEach((answer) => answer(false)), []);

  // Uno solo per tutta la vita della pagina (consensi compresi): nasce alla prima domanda o al primo collegamento
  const runtimeRef = useRef<{ onTrace(e: TraceEvent): void; mcp: McpClient; peers: PeerLoader; openBridge: RunOptions["openBridge"] } | null>(null);
  const getRuntime = () => {
    if (runtimeRef.current) return runtimeRef.current;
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
    return (runtimeRef.current = {
      onTrace,
      mcp: createMcpClient({ consent, onTrace }),
      peers: createPeerLoader({ consent, onTrace }),
      openBridge: createBridgeOpener({ consent, onTrace }),
    });
  };

  useEffect(() => () => { abort.current?.abort(); closeAsks(); }, [closeAsks]);
  useEffect(() => {
    visible.current = shown;
    if (!shown) {
      abort.current?.abort();
      closeAsks();
      // Sui telefoni il focus aprirebbe la tastiera sopra la finestra
    } else if (autoFocus && !matchMedia("(pointer: coarse)").matches) inputRef.current?.focus();
  }, [shown, autoFocus, closeAsks]);

  const active = connected.find((n) => n.url === activeUrl) ?? own;
  const activeName = active === own ? t.ownName : active.name;
  const published: unknown = active.def.metadata?.sample_queries;
  // Le domande di un'altra rete le scrive il suo sito: poche, e solo testo
  const samples = active === own ? t.samples : Array.isArray(published) ? published.filter((q) => typeof q === "string").slice(0, 4) : [];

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
    if (!question || abort.current || connecting) return;
    const controller = new AbortController();
    abort.current = controller;
    const id = ++seq.current;
    const update = (change: (t: Turn) => Partial<Turn>) =>
      setTurns((list) => list.map((t) => (t.id === id ? { ...t, ...change(t) } : t)));
    const fail = (problem: Problem) => {
      update(() => ({ problem }));
      if (problem.code === "LLM_NOT_CONFIGURED") setAdvanced(true);
    };
    // Fermare una scrittura già inviata non la annulla: l'avviso va mostrato anche se la risposta è fermata
    let unknown: Problem | undefined;
    sink.current = (e) => {
      // Il testo scritto prima di chiamare uno strumento non è la risposta
      update((t) => ({ events: addEvent(t.events, e), answer: e.type === "tool" ? "" : t.answer }));
      if (e.type !== "error" || e.code !== "ACTION_UNKNOWN_OUTCOME") return;
      unknown = { code: e.code, detail: e.message };
      if (controller.signal.aborted) fail(unknown);
    };
    setTurns((list) => [...list, { id, question, network: active === own ? null : active.name, answer: "", state: "running", events: [], roles: [], rooms: [] }]);
    setInput("");
    setRunning(true);
    // La domanda in cima: sotto c'è posto per passi e risposta
    requestAnimationFrame(() => lastTurn.current?.scrollIntoView({ block: "start" }));
    const runtime = getRuntime();
    // Solo le risposte complete della nostra guida: ciò che ha scritto un altro sito resta fuori
    const history = turns.filter((t) => t.state === "done" && !t.network && t.answer);
    const callTool: McpClient["callTool"] = async (url, name, args, signal) => {
      // Solo il nostro catalogo: un altro sito non può disegnare stanze di SkillEscape
      const catalog = name === "list_rooms" && new URL(url, location.origin).origin === location.origin;
      if (catalog) update((t) => ({ roles: [...t.roles, String(args.role)] }));
      const text = await runtime.mcp.callTool(url, name, args, signal);
      const found = catalog && readRooms(text);
      if (found) update((t) => ({ rooms: [...t.rooms.filter((r) => r.role !== found.role), found] }));
      return text;
    };
    try {
      const answer = await runNetwork({
        network: active,
        input: question,
        history,
        selfOrigin: location.origin,
        llm: createLlmClient(byok ? { kind: "byok", ...byok } : { kind: "default" }, { model: router?.model }),
        mcp: { ...runtime.mcp, callTool },
        peers: runtime.peers,
        openBridge: runtime.openBridge,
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
        if (unknown) fail(unknown);
      } else {
        update(() => ({ state: "failed" }));
        fail(toProblem(e));
      }
    } finally {
      // Una finestra rimasta aperta (tempo scaduto) non deve più poter confermare
      closeAsks();
      abort.current = null;
      setRunning(false);
    }
  };

  const restart = () => {
    if (running) return;
    setTurns([]);
    inputRef.current?.focus();
  };

  const connect = async (url: string) => {
    setConnecting(true);
    setConnectProblem(null);
    setConnectEvents([]);
    sink.current = (e) => setConnectEvents((list) => addEvent(list, e));
    try {
      const net = await getRuntime().peers.load(url);
      if (net.url !== own.url) setConnected((list) => [...list.filter((n) => n.url !== net.url), net]);
      return true;
    } catch (e) {
      setConnectProblem(toProblem(e));
      setAdvanced(true);
      return false;
    } finally {
      setConnecting(false);
    }
  };

  /** Collegata, risponde subito lei: le sue domande d'esempio compaiono sotto il campo */
  const connectExample = async () => {
    if (running || connecting || !(await connect(EXAMPLE_NETWORK))) return;
    setActiveUrl(EXAMPLE_NETWORK);
    inputRef.current?.focus();
  };

  const submit = (e: FormEvent | KeyboardEvent) => {
    e.preventDefault();
    void send(input);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  const last = turns[turns.length - 1];
  const waiting = asks.find((a) => !a.closing);
  return (
    <div className="gd">
      <Announcer text={!last ? "" : last.state === "running" ? turnSteps(last, lang).pop() ?? "" : last.state === "done" ? t.ready : last.state === "stopped" ? t.stopped : t.failed} />
      <section className="gd-chat" aria-label={t.chat}>
        {turns.length > 0 && (
          <ol className="gd-turns">
            {turns.map((turn) => (
              <li key={turn.id} ref={turn === last ? lastTurn : undefined}>
                <TurnView turn={turn} />
              </li>
            ))}
          </ol>
        )}
        {turns.length > 0 && <button type="button" className="co-btn gd-new" aria-disabled={running} onClick={restart}>{t.newChat}</button>}
        <form className="gd-composer" onSubmit={submit}>
          <label className="co-field">
            <span>{t.yourQuestion}</span>
            <textarea data-agent-check="input" ref={inputRef} rows={2} maxLength={MAX_QUESTION} enterKeyHint="send" aria-describedby="gd-notice" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} />
          </label>
          <div className="gd-send">
            {/* Un pulsante solo: chi lo preme da tastiera non perde il focus */}
            {running ? (
              // preventDefault: fermata la risposta il pulsante torna "Invia" prima della fine del clic
              <button type="button" className="co-btn co-btn-danger" onClick={(e) => { e.preventDefault(); abort.current?.abort(); }}>{t.stop}</button>
            ) : (
              <button type="submit" data-agent-check="send" className="co-btn co-btn-primary" aria-disabled={connecting}>{t.send}</button>
            )}
            <p id="gd-notice">{t.notice}</p>
          </div>
        </form>
        {samples.length > 0 && (
          <div className="gd-samples">
            <p id="gd-samples">{turns.length ? t.moreQuestions : t.tryAsking}</p>
            <ul aria-labelledby="gd-samples">
              {samples.map((q, i) => (
                <li key={i}>
                  {/* aria-disabled e non disabled: il focus resta qui mentre la guida risponde */}
                  <button type="button" aria-disabled={running || connecting} onClick={() => void send(q)}>{q}</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <aside className="gd-side" aria-label={t.about}>
        <dl className="gd-status">
          <div><dt>{t.answering}</dt><dd><b>{activeName}</b></dd><dd>{t.agents(active.def.tools.filter((a) => !("toolbox" in a)).map((a) => a.name))}</dd></div>
          <div><dt>{t.model}</dt><dd>{modelStatus}</dd></div>
          <div><dt>{t.data}</dt><dd>{t.dataNotice}</dd></div>
        </dl>
        <details className="gd-advanced" open={advanced} onToggle={(e) => setAdvanced(e.currentTarget.open)}>
          <summary>{t.advanced}</summary>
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
          {!connected.some((n) => n.url === EXAMPLE_NETWORK) && (
            <div className="gd-samples">
              <p>{t.orExample}</p>
              <button type="button" aria-disabled={running || connecting} onClick={() => void connectExample()}>{t.exampleNetwork}</button>
            </div>
          )}
          <ModelPanel status={modelStatus} saved={saved} useOwn={useOwn} busy={running} onSaved={setSaved} onUseOwn={setUseOwn} />
        </details>
      </aside>
      {asks.map((a) => (a === waiting || a.closing) && <AskDialog key={a.id} ask={a} />)}
    </div>
  );
}

const turnSteps = (turn: Turn, lang: Lang) => [
  ...liveSteps(turn.events, turn.roles, lang),
  ...(turn.answer ? [TEXT[lang].step.writes] : []),
];

/** Per i lettori di schermo: solo l'ultimo passo, quando resta fermo un momento */
function Announcer({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setSaid(text), 600);
    return () => clearTimeout(id);
  }, [text]);
  return <p className="co-sr" role="status">{said}</p>;
}

function TurnView({ turn }: { turn: Turn }) {
  const lang = useContext(LangContext);
  const t = TEXT[lang];
  const running = turn.state === "running";
  // L'errore che ha fermato la risposta sta già nel suo avviso
  const errors = turn.events.filter((e) => e.type === "error");
  const fatalAt = errors.map((e) => e.code as string).lastIndexOf(turn.problem?.code ?? "");
  const steps = running ? turnSteps(turn, lang) : [];
  return (
    <article className="gd-turn">
      <h2 className={`gd-question${turn.question.length > 120 ? " is-long" : ""}`}><span className="co-sr">{t.question}</span>{turn.question}</h2>
      {turn.network && <p className="gd-who">{t.answering} <b>{turn.network}</b></p>}
      <div className="gd-answer" aria-busy={running}>
        {turn.answer && <Markdown text={turn.answer} streaming={running} />}
        {turn.state === "stopped" && <p className="gd-wait">{t.stopped}</p>}
        {turn.state === "failed" && <p className="gd-wait">{t.failed}</p>}
      </div>
      {turn.problem && <ProblemBox problem={turn.problem} />}
      {turn.events.map((e, i) => e.type === "receipt" && <Receipt key={i} event={e} />)}
      {!running && turn.rooms.map((r) => <RoomsLine key={r.role} {...r} />)}
      {errors.length > (turn.problem ? 1 : 0) && (
        <ul className="gd-errors" aria-label={t.errorList}>
          {errors.map((e, i) => i !== fatalAt && <li key={i}>{t.errors[e.code]} {t.code(e.code)}.</li>)}
        </ul>
      )}
      {running ? (
        <ol className="gd-steps" aria-label={t.steps}>{steps.map((s, i) => <li key={i} aria-current={i === steps.length - 1 ? "step" : undefined}>{s}</li>)}</ol>
      ) : (
        <Trace events={turn.events} />
      )}
    </article>
  );
}

/** Cosa ha fatto l'azione, a parole; i dati esatti restano sotto */
function Receipt({ event: { action, requestId, receipt } }: { event: Extract<TraceEvent, { type: "receipt" }> }) {
  const t = useT();
  const made = receipt as { id?: unknown; name?: unknown } | null;
  const game = action === "create_game" && typeof made?.name === "string" && typeof made.id === "string" ? { name: made.name, id: made.id } : null;
  return (
    <div className="co-alert co-alert-ok gd-receipt">
      <p><b>{game ? t.gameCreated(game.name) : t.receiptOf(action)}</b></p>
      {game && <p>{t.gameWhere}</p>}
      <details>
        <summary>{t.technical}</summary>
        <dl className="gd-facts">
          {game && <><dt>{t.gameId}</dt><dd>{game.id}</dd></>}
          <dt>{t.requestId}</dt><dd>{requestId}</dd>
        </dl>
        <pre className="gd-pre" tabIndex={0}>{JSON.stringify(receipt, null, 2)}</pre>
      </details>
    </div>
  );
}
