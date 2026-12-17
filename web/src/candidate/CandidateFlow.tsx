import { useEffect, useState } from "react";
import { loadApi, type GameApi } from "../services";
import { ApiError, type FinishResult, type PlayInfo } from "../types/api";
import { MessagePage } from "../pages/MessagePage";
import { ConsentScreen } from "./ConsentScreen";
import { IntroScreen } from "./IntroScreen";
import { GameScreen } from "./GameScreen";
import { EndScreen } from "./EndScreen";

type State =
  | { name: "loading" }
  | { name: "error"; title: string; text: string }
  | { name: "consent" }
  | { name: "intro" }
  | { name: "game"; sessionId: string; remainingSec: number }
  | { name: "end"; result: FinishResult };

function errorState(e: unknown): State {
  if (e instanceof ApiError) {
    if (e.status === 404) return { name: "error", title: "Link non valido", text: "Questo link non esiste. Controlla di averlo copiato per intero." };
    if (e.status === 410 && e.code === "invite_expired")
      return { name: "error", title: "Invito scaduto", text: "Questo invito non è più valido. Contatta l'azienda per riceverne uno nuovo." };
    if (e.status === 410) return { name: "error", title: "Partita già conclusa", text: "La partita per questo invito è già terminata." };
    return { name: "error", title: "Errore", text: e.message };
  }
  return { name: "error", title: "Errore", text: "Qualcosa è andato storto. Riprova tra poco." };
}

export function CandidateFlow({ token }: { token: string }) {
  const [api, setApi] = useState<GameApi | null>(null);
  const [info, setInfo] = useState<PlayInfo | null>(null);
  const [state, setState] = useState<State>({ name: "loading" });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const a = await loadApi();
        const i = await a.getPlay(token);
        if (!alive) return;
        setApi(a);
        setInfo(i);
        if (i.status === "finished" || i.status === "expired") {
          setState({ name: "error", title: "Partita già conclusa", text: "La partita per questo invito è già terminata. Grazie per aver partecipato." });
        } else if (i.status === "playing" && i.session) {
          setState({ name: "game", sessionId: i.session.sessionId, remainingSec: i.session.remainingSec });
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

  if (state.name === "error") return <MessagePage title={state.title}>{state.text}</MessagePage>;
  if (state.name === "loading" || !api || !info) return <MessagePage title="Caricamento..." />;

  switch (state.name) {
    case "consent":
      return <ConsentScreen api={api} token={token} info={info} onAccepted={() => setState({ name: "intro" })} />;
    case "intro":
      return (
        <IntroScreen
          api={api}
          token={token}
          info={info}
          onStarted={(s) => setState({ name: "game", sessionId: s.sessionId, remainingSec: s.remainingSec })}
        />
      );
    case "game":
      return (
        <GameScreen
          api={api}
          token={token}
          sessionId={state.sessionId}
          roomId={info.room.id}
          remainingSec={state.remainingSec}
          onFinished={(result) => setState({ name: "end", result })}
        />
      );
    case "end":
      return <EndScreen result={state.result} />;
  }
}
