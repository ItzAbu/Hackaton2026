import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "../../candidate/game.css";
import type { Answer, Room } from "../../types/api";
import { Loader } from "../Loader";
import "./room-preview.css";

// three.js si scarica solo quando l'anteprima si apre: questo file si può importare senza peso
const PreviewStage = lazy(() => import("./PreviewStage"));

export interface RoomPreviewProps {
  /** stanza pubblica, come la riceve il candidato: senza soluzioni */
  room: Room;
  checkAnswer: (puzzleId: string, answer: Answer) => Promise<{ correct: boolean }>;
  /** aiuti di un'attività, dalla bozza già in pagina */
  hintsOf: (puzzleId: string) => string[];
  onClose: () => void;
}

/** Come SceneErrorBoundary del candidato, ma senza invito a ricaricare: la bozza non salvata andrebbe persa. */
class PreviewErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="gm-plate gm-say rp-center">
        L'anteprima non si è caricata. Controlla la connessione, poi chiudila e riaprila: la bozza resta com'è.
      </div>
    );
  }
}

/** Anteprima 3D giocabile di una bozza: tutto resta in memoria e sparisce alla chiusura. */
export function RoomPreview({ room, checkAnswer, hintsOf, onClose }: RoomPreviewProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const exitBtn = useRef<HTMLButtonElement>(null);
  const [run, setRun] = useState(0); // "Ricomincia" rimonta la scena da zero

  // finestra modale: il resto della pagina non riceve focus né clic, alla chiusura il focus torna dov'era
  useLayoutEffect(() => {
    const d = dialog.current;
    d?.showModal();
    exitBtn.current?.focus();
    return () => d?.close();
  }, []);

  // In cattura, prima di PuzzlePanel: con un'attività aperta Esc chiude solo quella
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // il browser non deve chiudere la finestra da solo
      if (!document.pointerLockElement && !dialog.current?.querySelector(".pz-root")) onClose();
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [onClose]);

  return createPortal(
    <dialog
      ref={dialog}
      className="gm-game rp-preview"
      aria-labelledby="rp-title"
      aria-describedby="rp-note"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header className="gm-hud rp-bar">
        <div>
          <h1 id="rp-title">Anteprima: {room.title || "stanza senza titolo"}</h1>
          <p id="rp-note">Nulla viene salvato. Il tempo ({Math.round(room.timeLimitSec / 60)} min) non parte.</p>
        </div>
        <div className="rp-actions">
          <button type="button" className="gm-btn" onClick={() => setRun((n) => n + 1)}>Ricomincia</button>
          <button ref={exitBtn} type="button" className="gm-btn gm-primary" onClick={onClose}>Esci dall'anteprima</button>
        </div>
      </header>
      <PreviewErrorBoundary key={run}>
        <Suspense fallback={<div className="rp-center"><Loader label="Caricamento dell'anteprima" /></div>}>
          <PreviewStage room={room} checkAnswer={checkAnswer} hintsOf={hintsOf} />
        </Suspense>
      </PreviewErrorBoundary>
    </dialog>,
    document.body,
  );
}
