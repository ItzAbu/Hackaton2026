import { useEffect, useMemo, useRef, useState } from "react";
import { TouchControls } from "../../candidate/TouchControls";
import { lockPointer, RoomScene } from "../../game/engine";
import { useTouchMode } from "../../game/input/device";
import { PuzzlePanel } from "../../game/puzzles";
import { ApiError, type Answer, type AnswerResult, type Room } from "../../types/api";
import type { RoomPreviewProps } from "./RoomPreview";

const noop = () => {};
const BUBBLE_MS = 3000;

/** Scena e attività dell'anteprima. Tentativi ed enigmi risolti vivono solo qui: rimontando si riparte da zero. */
export default function PreviewStage({ room: source, checkAnswer }: Omit<RoomPreviewProps, "onClose">) {
  const touch = useTouchMode();
  const root = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState<Record<string, { attempts: number; solved: boolean }>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [done, setDone] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);

  useEffect(() => {
    if (!bubble) return;
    const t = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    return () => window.clearTimeout(t);
  }, [bubble]);

  const room = useMemo<Room>(
    () => ({ ...source, puzzles: source.puzzles.map((p) => ({ ...p, ...(progress[p.id] ?? { attempts: 0, solved: false }) })) }),
    [source, progress],
  );
  const solvedCount = room.puzzles.filter((p) => p.solved).length;
  const allSolved = solvedCount === room.puzzles.length;
  const open = room.puzzles.find((p) => p.id === openId);

  function onPropClick(propId: string) {
    const prop = room.scene.props.find((p) => p.id === propId);
    if (!prop) return;
    if (prop.type === "door") setBubble(allSolved ? "Attraversa il portale per finire la stanza" : "Risolvi tutti gli enigmi per aprirla");
    else if (prop.puzzleId && room.puzzles.some((p) => p.id === prop.puzzleId)) setOpenId(prop.puzzleId);
    else setBubble(prop.label ?? "Niente di utile qui.");
  }

  async function submit(id: string, answer: Answer): Promise<AnswerResult> {
    const { correct } = await checkAnswer(id, answer);
    const attempts = (progress[id]?.attempts ?? 0) + 1;
    const next = { ...progress, [id]: { attempts, solved: correct || !!progress[id]?.solved } };
    setProgress((old) => ({ ...old, [id]: next[id] }));
    const count = room.puzzles.filter((p) => next[p.id]?.solved).length;
    return {
      correct, attempts, puzzleSolved: next[id].solved, solvedCount: count, totalPuzzles: room.puzzles.length,
      roomSolved: count === room.puzzles.length, nextRoomId: null,
    };
  }

  function closePanel() {
    root.current?.focus(); // il pannello sparisce: il focus resta nella scena
    lockPointer(); // nel gesto, come in gioco (su touch non fa nulla)
    setOpenId(null);
  }

  const playing = !open && !done;
  return (
    <div ref={root} tabIndex={-1} className="rp-stage">
      <RoomScene
        room={room}
        doorState={allSolved ? "open" : "locked"}
        paused={!playing}
        onPropClick={onPropClick}
        onPortalEnter={() => setDone(true)}
        onLockChange={setLocked}
      />
      {touch && playing && <TouchControls onPause={noop} />}

      <div className="gm-layer">
        <ul className="gm-todo" aria-label={`Enigmi risolti ${solvedCount} di ${room.puzzles.length}`}>
          {room.puzzles.map((p) => {
            const state = p.solved ? "is-done" : p.id === openId ? "is-now" : "";
            return (
              <li key={p.id} className={state}>
                <span className={`gm-node ${state}`} aria-hidden />
                <span>{p.title}{p.solved ? " (risolto)" : <span className="gm-sr"> (da risolvere)</span>}</span>
              </li>
            );
          })}
        </ul>
        {playing && allSolved && (
          <div className="gm-plate gm-say at-door" role="status">
            <span className="gm-node is-now" aria-hidden />
            Porta aperta: attraversa il portale
          </div>
        )}
        {playing && bubble && <div className="gm-plate gm-say at-bubble" role="status">{bubble}</div>}
        {playing && (
          <div className={`gm-plate gm-help${touch ? " is-touch" : ""}`}>
            {touch
              ? "Joystick: cammina. Trascina: guarda. Usa: interagisci."
              : locked
                ? "WASD: cammina. Mouse: guarda. Clic: interagisci. Esc: libera il mouse."
                : "Clicca sulla scena per guardarti intorno, cammina con WASD o le frecce."}
          </div>
        )}
        {done && (
          <div className="gm-plate gm-say rp-center" role="status">
            Stanza completata: qui il candidato passa alla stanza successiva. Puoi ricominciare o uscire.
          </div>
        )}
      </div>

      {open && (
        <PuzzlePanel
          key={open.id}
          puzzle={open}
          submit={(a) => submit(open.id, a)}
          requestHint={async () => {
            throw new ApiError(0, "validation_error", "Nell'anteprima il testo degli aiuti non è disponibile.");
          }}
          track={noop}
          onClose={closePanel}
        />
      )}
    </div>
  );
}
