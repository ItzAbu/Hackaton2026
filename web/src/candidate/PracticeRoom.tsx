import { useEffect, useRef, useState } from "react";
import { lockPointer, RoomScene } from "../game/engine";
import { useTouchMode } from "../game/input/device";
import { PuzzlePanel } from "../game/puzzles";
import type { Puzzle, Room } from "../types/api";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { TouchControls } from "./TouchControls";

// Tutto finto e solo in memoria: niente server, telemetria, tempo o salvataggi.
const PUZZLE: Puzzle = {
  id: "practice", level: 0, skill: "prova", title: "Pannello di esempio",
  prompt: "Questo non è un enigma e non conta per la valutazione. Scegli una risposta se vuoi provare, poi chiudi.",
  hintsAvailable: 0, hintsUsed: 0, solved: false, attempts: 0,
  type: "choice", data: { options: [{ id: "a", text: "Ho capito come si usa" }, { id: "b", text: "Voglio riprovare" }] },
};
const ROOM: Room = {
  id: "practice", title: "Stanza di prova", level: 0, timeLimitSec: 0, remainingSec: 0, paused: false, pauseLeftSec: 0,
  scene: { layout: "reception", props: [{ id: "practice-terminal", type: "terminal", position: [0, 0, -0.5], puzzleId: PUZZLE.id }] },
  puzzles: [PUZZLE],
};

const noop = () => {};

export default function PracticeRoom({ onExit }: { onExit: () => void }) {
  const touch = useTouchMode();
  const [open, setOpen] = useState(false);
  const exitBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => exitBtn.current?.focus(), []);
  // Esc con il pannello aperto chiude solo il pannello (ci pensa PuzzlePanel)
  useEffect(() => {
    if (open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onExit(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onExit]);

  return (
    <div className="gm-game gm-practice">
      <SceneErrorBoundary>
        <RoomScene room={ROOM} doorState="locked" paused={open} onPropClick={() => setOpen(true)} />
      </SceneErrorBoundary>
      {touch && !open && <TouchControls onPause={noop} />}
      <div className="gm-hud gm-practice-bar">
        <h1>Prova dei comandi</h1>
        <p>Il tempo non parte.</p>
        <button ref={exitBtn} type="button" className="gm-btn" onClick={onExit}>Esci dalla prova</button>
      </div>
      {!open && (
        <p className="gm-plate gm-say gm-practice-tip" role="status">
          {touch
            ? "Cammina col joystick, trascina per guardare, poi tocca il computer."
            : "Clicca sulla scena, cammina con WASD e clicca sul computer. Esc libera il mouse."}
        </p>
      )}
      {open && (
        <PuzzlePanel
          puzzle={PUZZLE}
          submit={async () => ({ correct: true, attempts: 1, puzzleSolved: true, solvedCount: 1, totalPuzzles: 1, roomSolved: false, nextRoomId: null })}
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
