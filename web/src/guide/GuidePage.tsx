// "Guida": la rete di agenti di SkillEscape eseguita nel browser (docs/agentic-web.md, "Interfaccia").
// Il testo di modelli e reti non è mai HTML: risposte in Markdown.tsx, il resto come testo semplice.
import { Fragment, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { createGameAction, startPracticeAction } from "../agentic/actions";
import { createBridgeOpener } from "../agentic/bridge";
import { loadByok } from "../agentic/byok";
import { createConsent } from "../agentic/consent";
import { limitsFromManifest, runNetwork } from "../agentic/engine";
import { createLlmClient } from "../agentic/llm";
import { createMcpClient } from "../agentic/mcp";
import { createPeerLoader, loadOwnNetwork } from "../agentic/peers";
import { redact } from "../agentic/redact";
import { AgenticError, type LoadedNetwork, type Manifest, type McpClient, type PeerLoader, type RunClock, type RunOptions, type SiteAction, type TraceEvent } from "../agentic/types";
import { getToken } from "../company/api";
import { PRODUCT_NAME } from "../company/brand";
import { PublicLayout } from "../company/landing/PublicPage";
import { usePageLang } from "../lang";
import { AskDialog, CLOSE_MS, Receipt, type Ask } from "./Dialogs";
import { LangContext, TEXT, useGuideLang, type Lang } from "./i18n";
import { clearJobAd, MAX_QUESTION, readJobAd } from "./jobAd";
import { Markdown } from "./Markdown";
import { ModelPanel, NetworkPanel, ProblemBox, type Problem } from "./Panels";
import { PlanCard, PlanForm, planLine, readPlan, readRoles, type Outcome, type Plan, type Role } from "./Plan";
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
  /** Contatti tolti dalla domanda prima dell'invio */
  removed: { emails: number; phones: number };
  /** Ingresso della partita di prova: solo per la pagina, mai nella traccia o al modello */
  practice?: string;
  /** Errore che ha fermato la risposta, o scrittura dall'esito sconosciuto */
  problem?: Problem;
};

/** Il catalogo del nostro sito */
const MCP_URL = "/api/agentic/mcp";
// Rete degli organizzatori della gara, prima riga del loro elenco dei siti agentici.
// shortcut: l'indirizzo contiene la versione, da aggiornare quando la cambiano (la prova ELENCO=1 lo controlla)
export const EXAMPLE_NETWORK = "https://worldwideagenticweb.org/wp-content/plugins/wwaw-agent-widget/assets/worldwide_agentic_web_widget/v1.0.9/worldwide_agentic_web_widget";

/** Un annuncio incollato non deve spingere il piano fuori dallo schermo */
const SHORT_QUESTION = 240;

function toProblem(e: unknown): Problem {
  if (e instanceof AgenticError) return { code: e.code, detail: e.message };
  return {};
}

export default function GuidePage() {
  const [lang] = usePageLang();
  const t = TEXT[lang];
  // /guida?q=... o l'annuncio incollato nella home: il testo si trova nel campo, lo invia solo chi legge
  // /guida?plan=ruolo.stanza.stanza: il collegamento che dà plan_assessment
  const [{ question, plan }] = useState(() => {
    const params = new URLSearchParams(location.search);
    return { question: params.get("q")?.slice(0, MAX_QUESTION) ?? readJobAd(), plan: params.get("plan") ?? "" };
  });

  // Letto una volta sola: ricaricando la pagina non torna
  useEffect(clearJobAd, []);
  useEffect(() => {
    document.title = `${t.title} · ${PRODUCT_NAME}`;
  }, [t]);

  return (
    <PublicLayout title={t.title} sub={t.sub}>
      <GuideApp question={question} plan={plan} languages={false} />
    </PublicLayout>
  );
}

const LANGS: [Lang, string][] = [["en", "English"], ["it", "Italiano"]];

/** Tutta la guida senza la veste della pagina: in /guida e nella finestra del launcher */
export function GuideApp({ autoFocus = false, active = true, question = "", plan = "", languages = true }: {
  autoFocus?: boolean;
  /** Domanda già scritta nel campo, da inviare */
  question?: string;
  /** Piano da aprire: "ruolo.stanza.stanza", ancora da controllare */
  plan?: string;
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
          <Guide manifest={site.manifest} own={site.network} autoFocus={autoFocus} shown={active} question={question} planLink={plan} />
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

function Guide({ manifest, own, autoFocus, shown, question: prepared, planLink }: {
  manifest: Manifest;
  own: LoadedNetwork;
  autoFocus: boolean;
  shown: boolean;
  question: string;
  planLink: string;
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
  const [roles, setRoles] = useState<Role[]>([]);
  // Uno solo, quello visibile. turn: la risposta che lo ha portato; null: il modulo o il collegamento
  const [plan, setPlan] = useState<(Plan & { key: number; turn: number | null }) | null>(null);
  const [badLink, setBadLink] = useState(false);
  // Aperte da sole quando servono: senza modello la guida non può rispondere
  const [advanced, setAdvanced] = useState(!saved && !manifest.llm_router?.available);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastTurn = useRef<HTMLLIElement>(null);
  const planBox = useRef<HTMLDivElement>(null);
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

  const catalog = (tool: string, args: Record<string, unknown>) => getRuntime().mcp.callTool(MCP_URL, tool, args);
  /** Aggiunge le altre stanze del ruolo, da scegliere al posto di quelle proposte; senza, il piano vale lo stesso */
  const openPlan = async (found: Plan, turn: number | null) => {
    const all = await catalog("list_rooms", { role: found.role }).then(readPlan, () => null);
    const rooms = all?.rooms ?? found.rooms;
    if (!rooms.length) return false;
    setBadLink(false);
    setPlan({ ...found, rooms, key: ++seq.current, turn });
    return true;
  };
  /** Dal collegamento valgono solo il ruolo e le stanze che il catalogo conosce */
  const openLink = async (link: string) => {
    const [role, ...ids] = link.split(".");
    const found = await catalog("list_rooms", { role }).then(readPlan, () => null);
    const chosen = found?.rooms.map((r) => r.id).filter((id) => ids.includes(id));
    if (found && chosen?.length) setPlan({ ...found, chosen, key: ++seq.current, turn: null });
    else setBadLink(true);
  };
  useEffect(() => {
    // Senza ruoli mancano solo il modulo e la prova: la guida risponde lo stesso
    catalog("list_roles", {}).then((text) => setRoles(readRoles(text)), () => {});
    if (planLink) void openLink(planLink);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una volta sola, all'apertura
  }, []);

  const roleIds = roles.map((r) => r.id);
  const roleTitle = (id: string) => {
    const role = roles.find((r) => r.id === id);
    return role ? (lang === "en" ? role.titleEn : role.title) : id;
  };
  const practiceMinutes = (id: string) => roles.find((r) => r.id === id)?.practiceMinutes;

  const planByHand = async (role: string, minutes: number): Promise<Problem | null> => {
    try {
      const found = readPlan(await catalog("plan_assessment", { role, max_minutes: minutes }));
      if (!found || !(await openPlan(found, null))) return {};
      requestAnimationFrame(() => planBox.current?.querySelector("h3")?.focus());
      return null;
    } catch (e) {
      return toProblem(e);
    }
  };

  /** Scrittura chiesta con un pulsante: stessa azione e stessa conferma di quando la propone il modello */
  const perform = async (action: SiteAction, args: Record<string, unknown>): Promise<Outcome | null> => {
    const requestId = crypto.randomUUID();
    const { method, url } = action.target;
    if (!(await ask("confirm", { action: action.name, method, url: new URL(url, location.origin).href, args, requestId }))) return null;
    try {
      const receipt = await action.run(args, new AbortController().signal, requestId);
      return { receipt: { type: "receipt", action: action.name, requestId, receipt } };
    } catch (e) {
      return { problem: toProblem(e) };
    }
  };
  const practice = async (role: string): Promise<Outcome | null> => {
    let link: string | undefined;
    const done = await perform(startPracticeAction({ roles: roleIds, onLink: (l) => { link = l; } }), { role });
    return done && { ...done, link };
  };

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
    // Da qui in poi esiste solo il testo senza contatti: modello, storia e altri siti
    const { text: question, ...removed } = redact(text.trim());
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
    setTurns((list) => [...list, { id, question, network: active === own ? null : active.name, answer: "", state: "running", events: [], removed }]);
    setInput("");
    setRunning(true);
    // La domanda in cima: sotto c'è posto per passi e risposta
    requestAnimationFrame(() => lastTurn.current?.scrollIntoView({ block: "start" }));
    const runtime = getRuntime();
    // Solo le risposte complete della nostra guida: ciò che ha scritto un altro sito resta fuori
    const history = turns.filter((t) => t.state === "done" && !t.network && t.answer).map(({ question, answer }) => ({ question, answer }));
    const callTool: McpClient["callTool"] = async (url, name, args, signal) => {
      const text = await runtime.mcp.callTool(url, name, args, signal);
      // Solo dal nostro catalogo: un altro sito non può disegnare stanze di SkillEscape
      const found = name === "plan_assessment" && new URL(url, location.origin).origin === location.origin && readPlan(text);
      // La scheda compare subito: il modello intanto scrive
      if (found) void openPlan(found, id);
      return text;
    };
    const siteActions = [
      startPracticeAction({ roles: roleIds, onLink: (link) => update(() => ({ practice: link })) }),
      createGameAction({ roles: roleIds }),
    ];
    try {
      const answer = await runNetwork({
        network: active,
        input: plan && active === own ? `${question}\n\n${planLine(plan)}` : question,
        history,
        selfOrigin: location.origin,
        llm: createLlmClient(byok ? { kind: "byok", ...byok } : { kind: "default" }, { model: router?.model }),
        mcp: { ...runtime.mcp, callTool },
        peers: runtime.peers,
        openBridge: runtime.openBridge,
        actions: active === own ? siteActions : [],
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
    setPlan(null);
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
  const card = plan && (
    <PlanCard
      key={plan.key}
      plan={plan}
      practiceMinutes={practiceMinutes(plan.role)}
      busy={running}
      onChange={(chosen) => setPlan({ ...plan, chosen })}
      onPractice={() => practice(plan.role)}
      onCreate={(name, roomIds) => perform(createGameAction({ roles: roleIds }), { name, role: plan.role, roomIds })}
    />
  );
  return (
    <div className="gd">
      <Announcer text={!last ? "" : last.state === "running" ? turnSteps(last, lang).pop() ?? "" : last.state === "done" ? t.ready : last.state === "stopped" ? t.stopped : t.failed} />
      <section className="gd-chat" aria-label={t.chat}>
        {turns.length > 0 && (
          <ol className="gd-turns">
            {turns.map((turn) => (
              <li key={turn.id} ref={turn === last ? lastTurn : undefined}>
                <TurnView turn={turn}>{plan?.turn === turn.id && card}</TurnView>
              </li>
            ))}
          </ol>
        )}
        {badLink && <p className="co-alert co-alert-err" role="alert">{t.plan.badLink}</p>}
        {plan?.turn === null && <div ref={planBox}>{card}</div>}
        {(turns.length > 0 || plan) && <button type="button" className="co-btn gd-new" aria-disabled={running} onClick={restart}>{t.newChat}</button>}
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
        {active === own && roles.length > 0 && <PlanForm roles={roles} busy={running || connecting} onPlan={planByHand} />}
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
      {asks.map((a) => (a === waiting || a.closing) && <AskDialog key={a.id} ask={a} roleTitle={roleTitle} practiceMinutes={practiceMinutes} />)}
    </div>
  );
}

/** Che cosa è andato ad altri siti con questa risposta */
function Outgoing({ events }: { events: TraceEvent[] }) {
  const t = TEXT[useContext(LangContext)];
  const sent = events.filter((e) => e.type === "sent");
  if (sent.length)
    return (
      <div className="gd-sent">
        <p>{t.sentTitle}</p>
        <ul>{sent.map((e, i) => <li key={i}>{e.origin}: «{e.text}»</li>)}</ul>
      </div>
    );
  const origins = [...new Set(events.flatMap((e) => (e.type === "origin" && e.origin !== location.origin ? [e.origin] : [])))];
  return <p className="gd-sent">{origins.length ? t.sentNothing(origins) : t.noSite}</p>;
}

const turnSteps = (turn: Turn, lang: Lang) => [
  ...liveSteps(turn.events, lang),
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

/** children: la scheda del piano, sopra il testo perché non si sposti mentre la risposta si scrive */
function TurnView({ turn, children }: { turn: Turn; children: ReactNode }) {
  const lang = useContext(LangContext);
  const t = TEXT[lang];
  const running = turn.state === "running";
  const long = turn.question.length > SHORT_QUESTION * 1.5;
  // L'errore che ha fermato la risposta sta già nel suo avviso
  const errors = turn.events.filter((e) => e.type === "error");
  const fatalAt = errors.map((e) => e.code as string).lastIndexOf(turn.problem?.code ?? "");
  const steps = running ? turnSteps(turn, lang) : [];
  return (
    <article className="gd-turn">
      <h2 className={`gd-question${turn.question.length > 120 ? " is-long" : ""}`}>
        <span className="co-sr">{t.question}</span>{long ? `${turn.question.slice(0, SHORT_QUESTION).trimEnd()}…` : turn.question}
      </h2>
      {long && <details><summary>{t.wholeText}</summary><p className="gd-whole">{turn.question}</p></details>}
      {(turn.removed.emails > 0 || turn.removed.phones > 0) && <p className="gd-who">{t.removed(turn.removed.emails, turn.removed.phones)}</p>}
      {turn.network && <p className="gd-who">{t.answering} <b>{turn.network}</b></p>}
      {children}
      <div className="gd-answer" aria-busy={running}>
        {turn.answer && <Markdown text={turn.answer} streaming={running} />}
        {turn.state === "stopped" && <p className="gd-wait">{t.stopped}</p>}
        {turn.state === "failed" && <p className="gd-wait">{t.failed}</p>}
      </div>
      {turn.problem && <ProblemBox problem={turn.problem} />}
      {!running && <Outgoing events={turn.events} />}
      {turn.events.map((e, i) => e.type === "receipt" && <Receipt key={i} event={e} link={e.action === "start_practice" ? turn.practice : undefined} />)}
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
