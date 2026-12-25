import "./game.css";
import { useEffect, useState } from "react";
import { loadApi, type GameApi } from "../services";
import { englishApi, englishPlay } from "../services/englishApi";
import { detectLang, useLang } from "../lang";
import { ApiError, type FinishResult, type LanguageId, type PlayInfo, type RoomSummary } from "../types/api";
import { Loader } from "../company/Loader";
import { ConsentScreen } from "./ConsentScreen";
import { IntroScreen } from "./IntroScreen";
import { GameScreen } from "./GameScreen";
import { RoomResultScreen, type RoomOutcome } from "./RoomResultScreen";
import { EndScreen, Requests, isDemo } from "./EndScreen";
import { Steps } from "./Steps";
import { MusicToggle } from "./MusicControls";
import { ExpiredAlert, fullscreenSupported, releaseEsc, requestFullscreenNow, useFullscreenGuard } from "./fullscreen";
import { RotateHint } from "./RotateHint";
import { isTouch } from "../game/input/device";
import { OfficeShell } from "./OfficeShell";
import { startMusic } from "../game/audio";
import { hasWebGL, NO_WEBGL_TEXT } from "./webgl";
import { setEnglish, tr } from "../game/text";

type State =
  | { name: "loading" }
  | { name: "error"; title: string; text: string; retry?: boolean; deletion?: boolean }
  | { name: "consent" }
  | { name: "intro" }
  | { name: "resume"; roomId: string }
  | { name: "room"; roomId: string }
  | { name: "roomResult"; outcome: RoomOutcome }
  | { name: "end"; result: FinishResult; fullscreenClosed?: boolean };

function errorState(e: unknown): State {
  if (e instanceof ApiError) {
    if (e.status === 404) return { name: "error", title: tr("Link non valido"), text: tr("Questo link non esiste. Controlla di averlo copiato per intero.") };
    if (e.status === 410 && e.code === "invite_expired")
      return { name: "error", title: tr("Invito scaduto"), text: tr("Questo invito non è più valido. Contatta l'azienda per riceverne uno nuovo."), deletion: true };
    if (e.status === 410) return { name: "error", title: tr("Partita già conclusa"), text: tr("La partita per questo invito è già terminata.") };
    if (e.code === "company_closed") return { name: "error", title: tr("Prova non più disponibile"), text: e.message, deletion: true };
    return { name: "error", title: tr("Errore"), text: e.message, retry: true };
  }
  return { name: "error", title: tr("Errore"), text: tr("Qualcosa è andato storto. Riprova tra poco."), retry: true };
}

interface Session {
  sessionId: string;
  /** ora di avvio della partita (ms); in ripresa è il primo valore noto, cioè il caricamento. */
  startMs: number;
  language?: LanguageId;
}

/* Segna la scheda in cui si gioca: lo stesso link aperto altrove non deve far scadere la partita in corso.
   shortcut: chi chiude la scheda e riapre il link rientra senza conto, serve la scadenza sul server se qualcuno ne abusa */
const playKey = (sessionId: string) => `playing:${sessionId}`;
function markPlaying(sessionId: string): void {
  try { sessionStorage.setItem(playKey(sessionId), "1"); } catch { /* storage negato: in ripresa niente conto */ }
}
function playedHere(sessionId: string | undefined): boolean {
  try { return !!sessionId && sessionStorage.getItem(playKey(sessionId)) !== null; } catch { return false; }
}

const stepOf: Record<string, 1 | 2 | 3 | 4> = { consent: 1, intro: 2, resume: 3, room: 3, roomResult: 3, end: 4 };

export function CandidateFlow({ token }: { token: string }) {
  const [api, setApi] = useState<GameApi | null>(null);
  const [info, setInfo] = useState<PlayInfo | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<State>({ name: "loading" });
  // regola dello schermo intero: attiva solo se all'avvio è stato concesso (o in ripresa, se il browser lo supporta)
  const [fsRule, setFsRule] = useState(false);
  // scelta "senza 3D": solo in memoria, mai inviata né salvata (potrebbe far capire una disabilità)
  const [flat, setFlat] = useState(false);
  // Fissa all'apertura: un'altra scheda che cambia lingua non deve ricaricare una partita in corso
  const [lang, setLang] = useState(detectLang);
  const [, saveLang] = useLang();

  useEffect(() => { if (state.name === "end") releaseEsc(); }, [state.name]);

  useEffect(() => {
    let alive = true;
    const { title } = document;
    (async () => {
      try {
        const server = await loadApi();
        if (alive) setApi(server);
        const sent = await server.getPlay(token);
        if (!alive) return;
        // l'inglese c'è solo se il server lo manda (demo, o gioco intero tradotto) e la pagina è in inglese
        const english = !!sent.en && lang === "en";
        setEnglish(english);
        if (english) document.title = isDemo(sent) ? "SkillEscape: demo" : "SkillEscape"; // il titolo di index.html è in italiano
        const a = english ? englishApi(server) : server;
        const i = english ? englishPlay(sent) : sent;
        setApi(a);
        setInfo(i);
        setRooms(i.rooms);
        if (i.status === "finished" || i.status === "expired") {
          // a partita chiusa finish non cambia nulla: ridà il riepilogo
          const result = await a.finish(token).catch(() => null);
          if (!alive) return;
          setState(result
            ? { name: "end", result }
            : { name: "error", title: tr("Partita già conclusa"), text: tr("La partita per questo invito è già terminata. Grazie per aver partecipato.") });
        } else if (i.status === "playing" && i.session) {
          setSession({ sessionId: i.session.sessionId, startMs: Date.now(), language: i.session.language });
          // telefoni senza schermo intero (iPhone): la regola vale lo stesso (uscita dall'app)
          setFsRule(fullscreenSupported() || isTouch());
          // la stanza si monta dopo un clic, che può chiedere lo schermo intero
          setState({ name: "resume", roomId: i.session.currentRoomId });
        } else if (i.status === "consented" || i.status === "playing") {
          setState({ name: "intro" });
        } else {
          setState({ name: "consent" });
        }
      } catch (e) {
        if (alive) setState(errorState(e));
      }
    })();
    return () => {
      alive = false;
      setEnglish(false);
      document.title = title;
    };
  }, [token, lang]);

  // nella demo si può uscire dallo schermo intero o cambiare scheda: niente conto dei 30 secondi
  const demo = !!info && isDemo(info);
  const rule = fsRule && !demo;

  if (state.name === "error") return (
    <div className="gm-alert">
      <h1>{state.title}</h1>
      <p>{state.text}</p>
      {state.retry && <button className="gm-btn gm-primary" onClick={() => window.location.reload()}>{tr("Riprova")}</button>}
      {/* chi ha dato il consenso può far cancellare i suoi dati anche se non gioca più */}
      {state.deletion && api && <Requests api={api} token={token} company="SkillEscape" kinds={["deletion"]} />}
    </div>
  );
  if (state.name === "loading" || !api || !info) return <Loader variant="screen" />;

  const langName = session ? info.languages.find((l) => l.id === session.language)?.name ?? session.language : undefined;

  let screen;
  switch (state.name) {
    case "consent":
      screen = <ConsentScreen api={api} token={token} info={info} onAccepted={() => setState({ name: "intro" })} />;
      break;
    case "intro":
      screen = (
        <IntroScreen
          api={api}
          token={token}
          info={info}
          onStarted={(s, language, fullscreen, no3d) => {
            setFlat(no3d);
            setFsRule(fullscreen || (!fullscreenSupported() && isTouch()));
            markPlaying(s.sessionId);
            const t = Date.parse(s.startedAt);
            setSession({ sessionId: s.sessionId, startMs: Number.isNaN(t) ? Date.now() : t, language });
            setState({ name: "room", roomId: s.currentRoomId });
          }}
        />
      );
      break;
    case "resume":
      screen = (
        <ResumeScreen
          api={api}
          token={token}
          onFinished={(result) => setState({ name: "end", result, fullscreenClosed: true })}
          role={info.role?.id}
          roomTitle={rooms.find((r) => r.id === state.roomId)?.title}
          fullscreenRule={rule && playedHere(session?.sessionId)}
          onResume={(fullscreen, no3d) => {
            setFlat(no3d);
            if (session) markPlaying(session.sessionId);
            // come all'avvio: se il browser rifiuta lo schermo intero la regola non vale, o il conto partirebbe senza rimedio
            setFsRule(fullscreen || (!fullscreenSupported() && isTouch()));
            setState({ name: "room", roomId: state.roomId });
          }}
        />
      );
      break;
    case "room":
      if (!session) return <Loader variant="screen" />;
      return (
        <>
          <GameScreen
            key={state.roomId}
            api={api}
            token={token}
            sessionId={session.sessionId}
            sessionStartMs={session.startMs}
            roomId={state.roomId}
            languageName={langName}
            rooms={rooms}
            demo={demo}
            flat={flat}
            fullscreenRule={rule}
            onRoomDone={(outcome) => setState({ name: "roomResult", outcome })}
            onFinished={(result, fullscreenClosed) => setState({ name: "end", result, fullscreenClosed })}
          />
          {/* dopo la stanza: il CSS lo nasconde quando c'è il conto alla rovescia */}
          {!flat && <RotateHint />}
        </>
      );
    case "roomResult":
      screen = (
        <RoomResultScreen
          api={api}
          token={token}
          role={info.role?.id}
          outcome={state.outcome}
          flat={flat}
          fullscreenRule={rule}
          onEnter={(roomId, r) => {
            setRooms(r);
            setState({ name: "room", roomId });
          }}
          onFinished={(result, fullscreenClosed) => setState({ name: "end", result, fullscreenClosed })}
        />
      );
      break;
    case "end":
      screen = <EndScreen api={api} token={token} info={info} result={state.result} languageName={langName} fullscreenClosed={state.fullscreenClosed} />;
      break;
  }

  return (
    <div className="gm-page">
      <Steps current={stepOf[state.name]} />
      {/* mai a stanza aperta: cambiare lingua rilegge la partita dal server */}
      {info.en && (state.name === "consent" || state.name === "intro" || state.name === "resume") && (
        <button type="button" className="gm-btn gm-langbtn" lang={lang === "en" ? "it" : "en"} onClick={() => { const other = lang === "en" ? "it" : "en"; saveLang(other); setLang(other); }}>
          {lang === "en" ? "Italiano" : "English"}
        </button>
      )}
      <MusicToggle />
      {screen}
    </div>
  );
}

/** Ripresa dopo ricarica o chiusura: il clic chiede lo schermo intero prima di montare la stanza. */
function ResumeScreen({ api, token, role, roomTitle, fullscreenRule, onResume, onFinished }: {
  api: GameApi; token: string; onFinished: (result: FinishResult) => void;
  role?: string; roomTitle?: string; fullscreenRule: boolean; onResume: (fullscreen: boolean, flat: boolean) => void;
}) {
  const [webgl] = useState(hasWebGL);
  const [resuming, setResuming] = useState(false);
  const [expiry, setExpiry] = useState<"sending" | "failed" | null>(null);
  const expire = () => {
    setExpiry("sending");
    api.finish(token).then(onFinished).catch(() => setExpiry("failed"));
  };
  // Ricaricare non deve aggirare i 30 secondi.
  // shortcut: ogni ricarica riparte da 30 s, salvare la scadenza se qualcuno ne abusa
  const fs = useFullscreenGuard(fullscreenRule && !resuming, expire);
  async function resume(flat: boolean) {
    setResuming(true);
    startMusic();
    onResume(await requestFullscreenNow(), flat); // la richiesta parte SINCRONA nel gesto
  }
  return (
    <OfficeShell title={tr("Riprendi la prova")} role={role}>
      <p className="gm-lead">{tr("La partita è già iniziata: il tempo ha continuato a scorrere anche con la pagina chiusa.")}</p>
      {roomTitle && <p>{tr("Riprendi dalla stanza")} <strong>{roomTitle}</strong>.</p>}
      {fullscreenRule && (
        <p role="note" className="gm-warn">
          {fullscreenSupported()
            ? tr("Si gioca a schermo intero. Hai 30 secondi per rientrare, poi la prova termina.")
            : tr("Se esci dall'app o cambi scheda hai 30 secondi per tornare, poi la prova termina.")}
        </p>
      )}
      {fs.outside && !expiry && (
        <div role="timer" aria-label={tr("Secondi rimasti: {0}", fs.secondsLeft)} className={`gm-count${fs.secondsLeft <= 10 ? " is-low" : ""}`}>{fs.secondsLeft}</div>
      )}
      {expiry && <ExpiredAlert failed={expiry === "failed"} onRetry={expire} />}
      {!webgl && <p role="note" className="gm-warn">{tr(NO_WEBGL_TEXT)}</p>}
      <div className="gm-actions">
        {webgl && <button className="gm-btn gm-primary" onClick={() => void resume(false)} disabled={resuming || !!expiry}>{tr("Riprendi la prova")}</button>}
        <button className={`gm-btn${webgl ? "" : " gm-primary"}`} onClick={() => void resume(true)} disabled={resuming || !!expiry}>{tr("Riprendi senza 3D")}</button>
      </div>
    </OfficeShell>
  );
}
