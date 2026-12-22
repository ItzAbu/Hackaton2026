import "./game.css";
import { useEffect, useState } from "react";
import { loadApi, type GameApi } from "../services";
import { ApiError, type FinishResult, type LanguageId, type PlayInfo, type RoomSummary } from "../types/api";
import { Loader } from "../company/Loader";
import { ConsentScreen } from "./ConsentScreen";
import { IntroScreen } from "./IntroScreen";
import { GameScreen } from "./GameScreen";
import { RoomResultScreen, type RoomOutcome } from "./RoomResultScreen";
import { EndScreen } from "./EndScreen";
import { Steps } from "./Steps";
import { MusicToggle } from "./MusicControls";
import { fullscreenSupported } from "./fullscreen";
import { RotateHint } from "./RotateHint";
import { isTouch } from "../game/input/device";

type State =
  | { name: "loading" }
  | { name: "error"; title: string; text: string; retry?: boolean }
  | { name: "consent" }
  | { name: "intro" }
  | { name: "room"; roomId: string }
  | { name: "roomResult"; outcome: RoomOutcome }
  | { name: "end"; result: FinishResult; fullscreenClosed?: boolean };

function errorState(e: unknown): State {
  if (e instanceof ApiError) {
    if (e.status === 404) return { name: "error", title: "Link non valido", text: "Questo link non esiste. Controlla di averlo copiato per intero." };
    if (e.status === 410 && e.code === "invite_expired")
      return { name: "error", title: "Invito scaduto", text: "Questo invito non è più valido. Contatta l'azienda per riceverne uno nuovo." };
    if (e.status === 410) return { name: "error", title: "Partita già conclusa", text: "La partita per questo invito è già terminata." };
    return { name: "error", title: "Errore", text: e.message, retry: true };
  }
  return { name: "error", title: "Errore", text: "Qualcosa è andato storto. Riprova tra poco.", retry: true };
}

interface Session {
  sessionId: string;
  /** ora di avvio della partita (ms); in ripresa è il primo valore noto, cioè il caricamento. */
  startMs: number;
  language?: LanguageId;
}

const stepOf: Record<string, 1 | 2 | 3 | 4> = { consent: 1, intro: 2, room: 3, roomResult: 3, end: 4 };

export function CandidateFlow({ token }: { token: string }) {
  const [api, setApi] = useState<GameApi | null>(null);
  const [info, setInfo] = useState<PlayInfo | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<State>({ name: "loading" });
  // regola dello schermo intero: attiva solo se all'avvio è stato concesso (o in ripresa, se il browser lo supporta)
  const [fsRule, setFsRule] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const a = await loadApi();
        const i = await a.getPlay(token);
        if (!alive) return;
        setApi(a);
        setInfo(i);
        setRooms(i.rooms);
        if (i.status === "finished" || i.status === "expired") {
          // a partita chiusa finish non cambia nulla: ridà il riepilogo
          const result = await a.finish(token).catch(() => null);
          if (!alive) return;
          setState(result
            ? { name: "end", result }
            : { name: "error", title: "Partita già conclusa", text: "La partita per questo invito è già terminata. Grazie per aver partecipato." });
        } else if (i.status === "playing" && i.session) {
          setSession({ sessionId: i.session.sessionId, startMs: Date.now(), language: i.session.language });
          // telefoni senza schermo intero (iPhone): la regola vale lo stesso (uscita dall'app)
          setFsRule(fullscreenSupported() || isTouch());
          setState({ name: "room", roomId: i.session.currentRoomId });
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
    };
  }, [token]);

  if (state.name === "error") return (
    <div className="gm-alert">
      <h1>{state.title}</h1>
      <p>{state.text}</p>
      {state.retry && <button className="gm-btn gm-primary" onClick={() => window.location.reload()}>Riprova</button>}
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
          onStarted={(s, language, fullscreen) => {
            setFsRule(fullscreen || (!fullscreenSupported() && isTouch()));
            const t = Date.parse(s.startedAt);
            setSession({ sessionId: s.sessionId, startMs: Number.isNaN(t) ? Date.now() : t, language });
            setState({ name: "room", roomId: s.currentRoomId });
          }}
        />
      );
      break;
    case "room":
      if (!session) return <Loader variant="screen" />;
      return (
        <GameScreen
          key={state.roomId}
          api={api}
          token={token}
          sessionId={session.sessionId}
          sessionStartMs={session.startMs}
          roomId={state.roomId}
          languageName={langName}
          rooms={rooms}
          fullscreenRule={fsRule}
          onRoomDone={(outcome) => setState({ name: "roomResult", outcome })}
          onFinished={(result, fullscreenClosed) => setState({ name: "end", result, fullscreenClosed })}
        />
      );
    case "roomResult":
      screen = (
        <RoomResultScreen
          api={api}
          token={token}
          role={info.role?.id}
          outcome={state.outcome}
          fullscreenRule={fsRule}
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
      <RotateHint />
      <Steps current={stepOf[state.name]} />
      <MusicToggle />
      {screen}
    </div>
  );
}
