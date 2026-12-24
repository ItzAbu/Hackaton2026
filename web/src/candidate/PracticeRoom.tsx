import { useEffect, useRef, useState } from "react";
import { lockPointer, RoomScene } from "../game/engine";
import { useTouchMode } from "../game/input/device";
import { PuzzlePanel } from "../game/puzzles";
import type { Puzzle, Room } from "../types/api";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { TouchControls } from "./TouchControls";
import { tr } from "../game/text";

// Tutto finto e solo in memoria: niente server, telemetria, tempo o salvataggi.
const makePuzzle = (): Puzzle => ({
  id: "practice", level: 0, skill: "prova", title: tr("Pannello di esempio"),
  prompt: tr("Questo non è un enigma e non conta per la valutazione. Scegli una risposta e invia: la porta si sblocca."),
  hintsAvailable: 0, hintsUsed: 0, solved: false, attempts: 0,
  type: "choice", data: { options: [{ id: "a", text: tr("Ho capito come si usa") }, { id: "b", text: tr("Voglio andare avanti") }] },
});
const makeRoom = (puzzle: Puzzle): Room => ({
  id: "practice", title: tr("Stanza di prova"), level: 0, timeLimitSec: 0, remainingSec: 0, paused: false, pauseLeftSec: 0,
  scene: { layout: "reception", props: [
    // di lato, così la strada per la porta resta libera; a destra perché a sinistra lo coprono gli appunti in mano
    { id: "practice-terminal", type: "terminal", position: [1.75, 0, -1], rotationY: -Math.PI / 4, puzzleId: puzzle.id },
    { id: "porta", type: "door", position: [0, 0, -3.9], locked: true, label: tr("Porta") },
  ] },
  puzzles: [puzzle],
});

const noop = () => {};

/** done = true solo se il giro è completo: la porta è stata attraversata. */
export default function PracticeRoom({ onExit }: { onExit: (done: boolean) => void }) {
  const touch = useTouchMode();
  const [room] = useState(() => makeRoom(makePuzzle()));
  const [open, setOpen] = useState(false);
  const [solved, setSolved] = useState(false);
  const [doorOpened, setDoorOpened] = useState(false);
  const exitBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => exitBtn.current?.focus(), []);
  // Esc con il pannello aperto chiude solo il pannello (ci pensa PuzzlePanel)
  useEffect(() => {
    if (open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onExit(false); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onExit]);

  return (
    <div className="gm-game gm-practice">
      <SceneErrorBoundary>
        <RoomScene
          room={room}
          doorState={doorOpened ? "open" : solved ? "unlocked" : "locked"}
          paused={open}
          onPropClick={(id) => {
            if (id !== "porta") setOpen(true);
            else if (solved) setDoorOpened(true);
          }}
          onPortalEnter={() => onExit(true)}
        />
      </SceneErrorBoundary>
      {touch && !open && <TouchControls onPause={noop} />}
      <div className="gm-hud gm-practice-bar">
        <h1>{tr("Prova dei comandi")}</h1>
        <p>{tr("Il tempo non parte.")}</p>
        <button ref={exitBtn} type="button" className="gm-btn" onClick={() => onExit(false)}>{tr("Esci dalla prova")}</button>
      </div>
      {!open && solved && (
        <div className="gm-plate gm-say gm-practice-tip">
          <span role="status">{doorOpened ? tr("Attraversa la porta.") : tr("Porta sbloccata: raggiungila e usala per aprirla.")}</span>
          {/* senza mouse la porta non si può cliccare */}
          <button type="button" className="gm-btn gm-small" onClick={() => (doorOpened ? onExit(true) : setDoorOpened(true))}>
            {doorOpened ? tr("Vai avanti") : tr("Apri la porta")}
          </button>
        </div>
      )}
      {!open && !solved && (
        <p className="gm-plate gm-say gm-practice-tip" role="status">
          {touch
            ? tr("Cammina col joystick, trascina per guardare, poi tocca il computer.")
            : tr("Clicca sulla scena, cammina con WASD e clicca sul computer. Solo tastiera: cammina e gira con le frecce, usa con E. Esc libera il mouse.")}
        </p>
      )}
      {open && (
        <PuzzlePanel
          puzzle={room.puzzles[0]}
          submit={async () => {
            setSolved(true);
            return { correct: true, attempts: 1, puzzleSolved: true, solvedCount: 1, totalPuzzles: 1, roomSolved: false, nextRoomId: null };
          }}
          requestHint={async () => ({ hint: "", hintNumber: 0, hintsLeft: 0 })}
          track={noop}
          onClose={() => {
            if (!touch) lockPointer(); // nel gesto, come in gioco
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
